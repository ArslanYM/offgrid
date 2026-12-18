import Link from "next/link";
import { site } from "@/lib/site";
import { Mark } from "./mark";

const links = [
  { href: "/models/", label: "Models", wide: false },
  { href: "/docs/", label: "Docs", wide: false },
  { href: "/download/", label: "Download", wide: false },
  { href: "/privacy/", label: "Privacy", wide: true },
  { href: "/community/", label: "Community", wide: true },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="shell flex h-14 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2 text-callout font-semibold tracking-[0.08em]">
          <Mark size={22} />
          OFFGRID
        </Link>
        <nav aria-label="Main" className="flex items-center gap-5 text-callout text-text-secondary sm:gap-7">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className={`transition-colors hover:text-text-primary ${link.wide ? "hidden md:block" : ""}`}>
              {link.label}
            </Link>
          ))}
          <a href={site.github} className="hidden transition-colors hover:text-text-primary sm:block">
            GitHub
          </a>
        </nav>
      </div>
    </header>
  );
}
