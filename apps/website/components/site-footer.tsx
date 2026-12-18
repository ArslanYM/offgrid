import { site } from "@/lib/site";
import { Mark } from "./mark";

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="shell flex flex-col gap-6 py-10 text-callout text-text-secondary sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Mark size={18} className="text-text-secondary" />
          <span>OFFGRID is open source under the Apache 2.0 licence.</span>
        </div>
        <nav aria-label="Project" className="flex gap-6">
          <a href={site.github} className="transition-colors hover:text-text-primary">Source</a>
          <a href={site.issues} className="transition-colors hover:text-text-primary">Issues</a>
          <a href={site.license} className="transition-colors hover:text-text-primary">Licence</a>
        </nav>
      </div>
    </footer>
  );
}
