import type { Metadata } from "next";
import Link from "next/link";
import { allDocs, SECTIONS } from "@/lib/docs";

export const metadata: Metadata = {
  title: "Documentation",
  description: "How to install, use and build OFFGRID.",
};

export default function DocsIndex() {
  const docs = allDocs();
  return (
    <>
      <h1 className="text-title1">Documentation</h1>
      <p className="mt-4 text-text-secondary">
        OFFGRID is in early development. These pages describe what exists today and say so where something is
        still planned.
      </p>
      {SECTIONS.map((section) => (
        <section key={section} className="mt-12">
          <h2 className="text-callout text-text-tertiary">{section}</h2>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {docs
              .filter((doc) => doc.section === section)
              .map((doc) => (
                <li key={doc.slug}>
                  <Link href={`/docs/${doc.slug}/`} className="group block py-4">
                    <span className="font-medium transition-colors group-hover:text-accent">{doc.title}</span>
                    <span className="mt-1 block text-callout text-text-secondary">{doc.description}</span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </>
  );
}
