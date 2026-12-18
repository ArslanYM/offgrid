/**
 * Some models (Qwen3 among them) write their reasoning inside
 * `<think>…</think>` before the answer. The interface shows the two
 * differently, so the stream has to be split as it arrives — including when a
 * tag is cut in half between two pieces.
 */

const OPEN = '<think>';
const CLOSE = '</think>';

export interface ReasoningDelta {
  reasoning: string;
  answer: string;
}

/** Length of the longest suffix of `text` that is a proper prefix of `tag`. */
function partialTagLength(text: string, tag: string): number {
  const max = Math.min(text.length, tag.length - 1);
  for (let len = max; len > 0; len--) {
    if (text.endsWith(tag.slice(0, len))) return len;
  }
  return 0;
}

export class ReasoningSplitter {
  private inside = false;
  private held = '';
  private sawAnswer = false;

  /** Feeds one streamed piece; returns the text it adds to each part. */
  push(chunk: string): ReasoningDelta {
    const delta: ReasoningDelta = { reasoning: '', answer: '' };
    let text = this.held + chunk;
    this.held = '';

    while (text.length > 0) {
      const tag = this.inside ? CLOSE : OPEN;
      const at = text.indexOf(tag);
      if (at === -1) {
        // Keep back anything that might be the start of a tag.
        const hold = partialTagLength(text, tag);
        this.emit(delta, text.slice(0, text.length - hold));
        this.held = text.slice(text.length - hold);
        break;
      }
      this.emit(delta, text.slice(0, at));
      this.inside = !this.inside;
      text = text.slice(at + tag.length);
    }
    return delta;
  }

  /** Call when the stream ends; returns any text that was being held back. */
  flush(): ReasoningDelta {
    const delta: ReasoningDelta = { reasoning: '', answer: '' };
    this.emit(delta, this.held);
    this.held = '';
    return delta;
  }

  private emit(delta: ReasoningDelta, text: string) {
    if (!text) return;
    if (this.inside) {
      delta.reasoning += text;
      return;
    }
    // Models put blank lines between the reasoning and the answer; drop them.
    const out = this.sawAnswer ? text : text.replace(/^\s+/, '');
    if (out) this.sawAnswer = true;
    delta.answer += out;
  }
}

/** Splits a complete reply into its reasoning and its answer. */
export function splitReasoning(text: string): ReasoningDelta {
  const splitter = new ReasoningSplitter();
  const a = splitter.push(text);
  const b = splitter.flush();
  return { reasoning: (a.reasoning + b.reasoning).trim(), answer: (a.answer + b.answer).trimEnd() };
}
