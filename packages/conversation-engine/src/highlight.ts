/**
 * A deliberately small syntax highlighter for code in replies. It recognises
 * comments, strings, numbers and keywords for common languages — enough to
 * make code readable without shipping a grammar per language.
 */

export type TokenKind = 'plain' | 'comment' | 'string' | 'number' | 'keyword';

export interface Token {
  kind: TokenKind;
  text: string;
}

interface Language {
  keywords: Set<string>;
  lineComment?: string[];
  blockComment?: [string, string];
  strings: string[];
  /** Strings that may span lines, e.g. Python's triple quotes or JS templates. */
  multilineStrings?: string[];
  /** False where digits are usually part of names and paths, e.g. shell commands. */
  numbers?: boolean;
}

const words = (list: string) => new Set(list.split(' '));

const C_LIKE = { lineComment: ['//'], blockComment: ['/*', '*/'] as [string, string], strings: ['"', "'"] };

const JS: Language = {
  ...C_LIKE,
  multilineStrings: ['`'],
  keywords: words(
    'async await break case catch class const continue default delete do else enum export extends false finally for from function if implements import in instanceof interface let new null of private protected public readonly return static super switch this throw true try type typeof undefined var void while yield',
  ),
};
const PYTHON: Language = {
  lineComment: ['#'],
  strings: ['"', "'"],
  multilineStrings: ['"""', "'''"],
  keywords: words(
    'False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield',
  ),
};
const C: Language = {
  ...C_LIKE,
  keywords: words(
    'auto bool break case catch char class const constexpr continue default delete do double else enum explicit extern false float for if inline int long namespace new nullptr operator private protected public return short signed sizeof static struct switch template this throw true try typedef typename union unsigned using virtual void volatile while',
  ),
};
const JVM: Language = {
  ...C_LIKE,
  multilineStrings: ['"""'],
  keywords: words(
    'abstract as boolean break by case catch class companion const continue data default do else enum extends false final finally for fun if implements import in instanceof interface internal is lateinit new null object open override package private protected public return static super suspend switch this throw true try val var void when while',
  ),
};
const SWIFT: Language = {
  ...C_LIKE,
  multilineStrings: ['"""'],
  keywords: words(
    'as async await break case catch class continue default defer do else enum extension false for func guard if import in init is let nil private protocol public return self static struct super switch throw throws true try var where while',
  ),
};
const RUST: Language = {
  ...C_LIKE,
  strings: ['"'],
  keywords: words(
    'as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while',
  ),
};
const GO: Language = {
  ...C_LIKE,
  multilineStrings: ['`'],
  keywords: words(
    'break case chan const continue default defer else fallthrough false for func go goto if import interface map nil package range return select struct switch true type var',
  ),
};
const SHELL: Language = {
  numbers: false,
  lineComment: ['#'],
  strings: ['"', "'"],
  keywords: words('case do done elif else esac export fi for function if in local return then until while'),
};
const SQL: Language = {
  lineComment: ['--'],
  blockComment: ['/*', '*/'],
  strings: ["'"],
  keywords: words(
    'ADD ALTER AND AS ASC BY CREATE DELETE DESC DISTINCT DROP FROM GROUP HAVING IN INDEX INNER INSERT INTO IS JOIN KEY LEFT LIKE LIMIT NOT NULL ON OR ORDER OUTER PRIMARY REFERENCES RIGHT SELECT SET TABLE UNION UPDATE VALUES WHERE',
  ),
};
const DATA: Language = { lineComment: ['#'], strings: ['"', "'"], keywords: words('true false null yes no') };

const LANGUAGES: Record<string, Language> = {
  js: JS, jsx: JS, ts: JS, tsx: JS, javascript: JS, typescript: JS,
  py: PYTHON, python: PYTHON,
  c: C, h: C, cpp: C, 'c++': C, cc: C, hpp: C, objc: C, cs: C, csharp: C,
  java: JVM, kotlin: JVM, kt: JVM, scala: JVM, dart: JVM,
  swift: SWIFT,
  rust: RUST, rs: RUST,
  go: GO, golang: GO,
  sh: SHELL, bash: SHELL, zsh: SHELL, shell: SHELL,
  sql: SQL,
  json: { strings: ['"'], keywords: words('true false null') },
  yaml: DATA, yml: DATA, toml: DATA,
};

export const isHighlightable = (language: string): boolean => language.toLowerCase() in LANGUAGES;

export function highlight(code: string, language: string): Token[] {
  const lang = LANGUAGES[language.toLowerCase()];
  if (!lang) return [{ kind: 'plain', text: code }];
  const caseInsensitive = lang === SQL;

  const tokens: Token[] = [];
  const push = (kind: TokenKind, text: string) => {
    if (!text) return;
    const last = tokens[tokens.length - 1];
    if (last && last.kind === kind) last.text += text;
    else tokens.push({ kind, text });
  };

  let i = 0;
  while (i < code.length) {
    const rest = code.slice(i);

    const line = lang.lineComment?.find((marker) => rest.startsWith(marker));
    if (line) {
      const end = code.indexOf('\n', i);
      const stop = end === -1 ? code.length : end;
      push('comment', code.slice(i, stop));
      i = stop;
      continue;
    }

    if (lang.blockComment && rest.startsWith(lang.blockComment[0])) {
      const end = code.indexOf(lang.blockComment[1], i + lang.blockComment[0].length);
      const stop = end === -1 ? code.length : end + lang.blockComment[1].length;
      push('comment', code.slice(i, stop));
      i = stop;
      continue;
    }

    const multi = lang.multilineStrings?.find((quote) => rest.startsWith(quote));
    const quote = multi ?? lang.strings.find((q) => rest.startsWith(q));
    if (quote) {
      let j = i + quote.length;
      while (j < code.length) {
        if (code[j] === '\\') j += 2;
        else if (code.startsWith(quote, j)) break;
        else if (!multi && code[j] === '\n') break;
        else j++;
      }
      const stop = Math.min(code.length, code.startsWith(quote, j) ? j + quote.length : j);
      push('string', code.slice(i, stop));
      i = stop;
      continue;
    }

    const number = /^(0[xX][0-9a-fA-F_]+|\d[\d_]*(\.\d+)?([eE][+-]?\d+)?)\b/.exec(rest);
    if (number && lang.numbers !== false && !/[A-Za-z_$]/.test(code[i - 1] ?? '')) {
      push('number', number[0]);
      i += number[0].length;
      continue;
    }

    const word = /^[A-Za-z_$][\w$]*/.exec(rest);
    if (word) {
      const known = lang.keywords.has(caseInsensitive ? word[0].toUpperCase() : word[0]);
      push(known ? 'keyword' : 'plain', word[0]);
      i += word[0].length;
      continue;
    }

    push('plain', code[i]!);
    i++;
  }
  return tokens;
}
