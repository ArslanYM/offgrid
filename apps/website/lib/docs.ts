import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface Doc {
  slug: string;
  title: string;
  description: string;
  section: string;
  order: number;
  body: string;
}

const DOCS_DIR = join(process.cwd(), "content", "docs");
export const SECTIONS = ["Start", "Models", "Reference", "Project"] as const;

/** Reads `key: value` front matter between `---` lines. */
function parse(slug: string, raw: string): Doc {
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(raw);
  if (!match) throw new Error(`content/docs/${slug}.md has no front matter`);
  const meta: Record<string, string> = {};
  for (const line of match[1]!.split("\n")) {
    const at = line.indexOf(":");
    if (at > 0) meta[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  for (const key of ["title", "description", "section", "order"]) {
    if (!meta[key]) throw new Error(`content/docs/${slug}.md is missing "${key}"`);
  }
  if (!(SECTIONS as readonly string[]).includes(meta.section!)) {
    throw new Error(`content/docs/${slug}.md has unknown section "${meta.section}"`);
  }
  return {
    slug,
    title: meta.title!,
    description: meta.description!,
    section: meta.section!,
    order: Number(meta.order),
    body: match[2]!.trim(),
  };
}

let cache: Doc[] | null = null;

export function allDocs(): Doc[] {
  cache ??= readdirSync(DOCS_DIR)
    .filter((file) => file.endsWith(".md"))
    .map((file) => parse(file.replace(/\.md$/, ""), readFileSync(join(DOCS_DIR, file), "utf8")))
    .sort((a, b) => a.order - b.order);
  return cache;
}

export const getDoc = (slug: string): Doc | undefined => allDocs().find((doc) => doc.slug === slug);
