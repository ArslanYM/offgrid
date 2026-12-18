import { highlight, inlineText, parseMarkdown, type Block, type Inline } from "@offgrid/conversation-engine";
import Link from "next/link";
import type { ReactNode } from "react";

/** Turns a heading into a URL fragment: "Building from source" → "building-from-source". */
export const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");

function renderInline(nodes: Inline[]): ReactNode[] {
  return nodes.map((node, i) => {
    switch (node.type) {
      case "text":
        return node.text;
      case "code":
        return (
          <code key={i} className="rounded-sm bg-surface-elevated px-1.5 py-0.5 font-mono text-[0.875em]">
            {node.text}
          </code>
        );
      case "strong":
        return (
          <strong key={i} className="font-semibold text-text-primary">
            {renderInline(node.children)}
          </strong>
        );
      case "em":
        return <em key={i}>{renderInline(node.children)}</em>;
      case "strike":
        return <s key={i}>{renderInline(node.children)}</s>;
      case "link":
        return node.href.startsWith("/") ? (
          <Link key={i} href={node.href} className="link">
            {renderInline(node.children)}
          </Link>
        ) : (
          <a key={i} href={node.href} className="link">
            {renderInline(node.children)}
          </a>
        );
    }
  });
}

const tokenClass = {
  plain: "",
  comment: "text-syntax-comment",
  keyword: "text-syntax-keyword",
  string: "text-syntax-string",
  number: "text-syntax-number",
} as const;

function renderBlock(block: Block, key: number): ReactNode {
  switch (block.type) {
    case "paragraph":
      return <p key={key}>{renderInline(block.children)}</p>;
    case "heading": {
      const id = slugify(inlineText(block.children));
      if (block.level <= 2) {
        return (
          <h2 key={key} id={id} className="mt-12 scroll-mt-20 text-title2 text-text-primary first:mt-0">
            {renderInline(block.children)}
          </h2>
        );
      }
      return (
        <h3 key={key} id={id} className="mt-8 scroll-mt-20 text-title3 text-text-primary">
          {renderInline(block.children)}
        </h3>
      );
    }
    case "code":
      return (
        <pre key={key} className="overflow-x-auto rounded-md border border-border bg-surface p-4 font-mono text-[0.8125rem] leading-[1.7] text-text-primary">
          <code>
            {highlight(block.text, block.language).map((token, i) => (
              <span key={i} className={tokenClass[token.kind]}>
                {token.text}
              </span>
            ))}
          </code>
        </pre>
      );
    case "rule":
      return <hr key={key} className="border-border" />;
    case "quote":
      return (
        <blockquote key={key} className="space-y-3 border-l-2 border-accent-muted pl-5 text-text-primary">
          {block.children.map(renderBlock)}
        </blockquote>
      );
    case "list": {
      const items = block.items.map((item, i) => (
        <li key={i} className="space-y-3 pl-1 marker:text-text-tertiary">
          {/* A list item holding one paragraph reads better without the paragraph wrapper. */}
          {item.children.length === 1 && item.children[0]?.type === "paragraph"
            ? renderInline(item.children[0].children)
            : item.children.map(renderBlock)}
        </li>
      ));
      return block.ordered ? (
        <ol key={key} start={block.start} className="list-decimal space-y-2 pl-6">
          {items}
        </ol>
      ) : (
        <ul key={key} className="list-disc space-y-2 pl-6">
          {items}
        </ul>
      );
    }
    case "table":
      return (
        <div key={key} className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-callout">
            <thead>
              <tr className="border-b border-border-strong">
                {block.header.map((cell, i) => (
                  <th key={i} scope="col" className="py-2 pr-6 font-medium text-text-primary">
                    {renderInline(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r} className="border-b border-border">
                  {row.map((cell, c) => (
                    <td key={c} className="py-2.5 pr-6 align-top">
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

/** Renders Markdown with the same parser the app uses for model replies. */
export function Markdown({ source }: { source: string }) {
  return <div className="space-y-5 leading-[1.7] text-text-secondary">{parseMarkdown(source).map(renderBlock)}</div>;
}
