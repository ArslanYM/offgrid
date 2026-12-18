import Link from "next/link";
import { allDocs, SECTIONS } from "@/lib/docs";

export default function DocsLayout({ children }: LayoutProps<"/docs">) {
  const docs = allDocs();
  return (
    <div className="shell grid gap-12 py-14 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-16">
      <nav aria-label="Documentation" className="text-callout lg:sticky lg:top-24 lg:self-start">
        <Link href="/docs/" className="font-medium text-text-primary">
          Documentation
        </Link>
        <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4 lg:grid-cols-1">
          {SECTIONS.map((section) => (
            <div key={section}>
              <p className="text-text-tertiary">{section}</p>
              <ul className="mt-2 space-y-1.5">
                {docs
                  .filter((doc) => doc.section === section)
                  .map((doc) => (
                    <li key={doc.slug}>
                      <Link href={`/docs/${doc.slug}/`} className="text-text-secondary transition-colors hover:text-text-primary">
                        {doc.title}
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </nav>
      <div className="min-w-0 max-w-[44rem]">{children}</div>
    </div>
  );
}
