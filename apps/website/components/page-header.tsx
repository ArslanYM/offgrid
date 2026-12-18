import type { ReactNode } from "react";

/** The opening of every top-level page: a title and one paragraph. */
export function PageHeader({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header className="shell pt-16 pb-12 lg:pt-20">
      <h1 className="max-w-[18ch] text-[clamp(2.25rem,5vw,3.5rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-balance">
        {title}
      </h1>
      <p className="mt-5 max-w-[40rem] text-[1.0625rem] leading-[1.65] text-text-secondary">{children}</p>
    </header>
  );
}
