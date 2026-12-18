import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Download",
  description: "Where to get OFFGRID. There is no release yet; you can build it from source today.",
};

type Availability = "Available" | "Not released yet" | "Planned";

const platforms: Array<{ name: string; state: Availability; detail: string; action?: { label: string; href: string } }> = [
  {
    name: "Source code",
    state: "Available",
    detail: "The complete project, under the Apache 2.0 licence. Building it yourself is the only way to run OFFGRID today.",
    action: { label: "Build from source", href: "/docs/building-from-source/" },
  },
  {
    name: "Android",
    state: "Not released yet",
    detail:
      "The app runs on Android when built from source. A signed APK will be published on GitHub Releases, and linked here, once it has been tested on real devices.",
    action: { label: "GitHub Releases", href: site.releases },
  },
  {
    name: "iOS",
    state: "Planned",
    detail: "Next platform after Android. It will use the same inference engine.",
  },
  {
    name: "macOS",
    state: "Planned",
    detail: "A later phase. The engine already builds and runs on macOS as a command-line tool.",
  },
  {
    name: "Windows",
    state: "Planned",
    detail: "A later phase, alongside macOS.",
  },
];

export default function DownloadPage() {
  return (
    <>
      <PageHeader title="Download">
        There is no release to download yet. This page lists every platform and its true state, and will carry the
        download links and checksums when builds are published. Nothing here is a placeholder button.
      </PageHeader>

      <section className="shell pb-24">
        <ul className="border-t border-border">
          {platforms.map((platform) => (
            <li key={platform.name} className="grid gap-x-10 gap-y-3 border-b border-border py-8 md:grid-cols-[12rem_1fr_auto] md:items-baseline">
              <div>
                <h2 className="text-title3">{platform.name}</h2>
                <p className={`mt-1 font-mono text-meta ${platform.state === "Available" ? "text-accent" : "text-text-tertiary"}`}>
                  {platform.state}
                </p>
              </div>
              <p className="max-w-[36rem] text-text-secondary">{platform.detail}</p>
              {platform.action ? (
                platform.action.href.startsWith("/") ? (
                  <Link href={platform.action.href} className="button button-secondary justify-self-start">
                    {platform.action.label}
                  </Link>
                ) : (
                  <a href={platform.action.href} className="link justify-self-start text-callout">
                    {platform.action.label}
                  </a>
                )
              ) : null}
            </li>
          ))}
        </ul>

        <p className="mt-10 max-w-[40rem] text-callout text-text-secondary">
          OFFGRID is distributed only through this site and the project’s GitHub repository. An “OFFGRID” app offered
          anywhere else before a release appears here did not come from this project.
        </p>
      </section>
    </>
  );
}
