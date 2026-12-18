import Link from "next/link";
import { site } from "@/lib/site";
import { Mark } from "./mark";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="shell flex h-14 items-center justify-between">
        <Link href="/" className="flex items-center gap-2 text-callout font-semibold tracking-[0.08em]">
          <Mark size={22} />
          OFFGRID
        </Link>
        <nav aria-label="Main" className="flex items-center gap-6 text-callout text-text-secondary">
          <Link href="/#how-it-works" className="hidden transition-colors hover:text-text-primary sm:block">
            How it works
          </Link>
          <Link href="/#status" className="hidden transition-colors hover:text-text-primary sm:block">
            Status
          </Link>
          <a href={site.github} className="transition-colors hover:text-text-primary">
            GitHub
          </a>
        </nav>
      </div>
    </header>
  );
}
