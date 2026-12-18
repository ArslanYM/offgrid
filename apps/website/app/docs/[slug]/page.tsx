import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/markdown";
import { allDocs, getDoc } from "@/lib/docs";
import { site } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return allDocs().map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata({ params }: PageProps<"/docs/[slug]">): Promise<Metadata> {
  const doc = getDoc((await params).slug);
  return doc ? { title: doc.title, description: doc.description } : {};
}

export default async function DocPage({ params }: PageProps<"/docs/[slug]">) {
  const { slug } = await params;
  const doc = getDoc(slug);
  if (!doc) notFound();

  const docs = allDocs();
  const index = docs.findIndex((d) => d.slug === slug);
  const previous = docs[index - 1];
  const next = docs[index + 1];

  return (
    <article>
      <h1 className="text-title1 text-balance">{doc.title}</h1>
      <p className="mt-4 mb-10 text-[1.0625rem] text-text-secondary">{doc.description}</p>
      <Markdown source={doc.body} />

      <footer className="mt-16 border-t border-border pt-6 text-callout">
        <div className="flex justify-between gap-6">
          {previous ? (
            <Link href={`/docs/${previous.slug}/`} className="text-text-secondary transition-colors hover:text-text-primary">
              <span className="block text-text-tertiary">Previous</span>
              {previous.title}
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={`/docs/${next.slug}/`} className="text-right text-text-secondary transition-colors hover:text-text-primary">
              <span className="block text-text-tertiary">Next</span>
              {next.title}
            </Link>
          ) : null}
        </div>
        <p className="mt-8 text-text-tertiary">
          Found a mistake?{" "}
          <a className="link" href={`${site.github}/edit/main/apps/website/content/docs/${doc.slug}.md`}>
            Edit this page on GitHub
          </a>
          .
        </p>
      </footer>
    </article>
  );
}
