import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Download",
  description: "Where to get OFFGRID. An early alpha for Android is available, with its checksum. Other platforms are planned.",
};

type Availability = "Available" | "Alpha" | "Planned";

const platforms: Array<{ name: string; state: Availability; detail: string; action?: { label: string; href: string } }> = [
  {
    name: "Android",
    state: "Alpha",
    detail: `Version ${site.androidAlpha.version}, a signed APK of ${site.androidAlpha.size} for phones with a 64-bit ARM processor. It is an early test build, tried on one real phone so far. You install it by opening the file; there are no automatic updates.`,
    action: { label: "Download the APK", href: site.androidAlpha.apk },
  },
  {
    name: "Source code",
    state: "Available",
    detail: "The complete project, under the Apache 2.0 licence. You can build the same app yourself.",
    action: { label: "Build from source", href: "/docs/building-from-source/" },
  },
  {
    name: "iOS",
    state: "Planned",
    detail: "No build to download yet. The app can be built from source and runs in the iOS Simulator; it has not been tested on a real iPhone.",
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
        One early build is available: an alpha for Android. This page lists every platform and its true state. Nothing
        here is a placeholder button.
      </PageHeader>

      <section className="shell pb-24">
        <ul className="border-t border-border">
          {platforms.map((platform) => (
            <li key={platform.name} className="grid gap-x-10 gap-y-3 border-b border-border py-8 md:grid-cols-[12rem_1fr_auto] md:items-baseline">
              <div>
                <h2 className="text-title3">{platform.name}</h2>
                <p className={`mt-1 font-mono text-meta ${platform.state === "Planned" ? "text-text-tertiary" : "text-accent"}`}>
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
                  <a href={platform.action.href} className="button button-primary justify-self-start">
                    {platform.action.label}
                  </a>
                )
              ) : null}
            </li>
          ))}
        </ul>

        <div className="mt-10 max-w-[44rem]">
          <h2 className="text-title3">Check the file</h2>
          <p className="mt-3 text-callout text-text-secondary">
            SHA-256 of the Android APK. Compare it with the output of <code className="font-mono text-meta">shasum -a 256</code>{" "}
            on the downloaded file. The <a href={site.androidAlpha.page} className="link">release notes</a> list what
            works, what does not, and the signing certificate.
          </p>
          <pre className="mt-4 overflow-x-auto rounded-lg border border-border bg-surface p-4 font-mono text-meta text-text-primary">
            {site.androidAlpha.sha256}
          </pre>
        </div>

        <p className="mt-10 max-w-[40rem] text-callout text-text-secondary">
          OFFGRID is distributed only through this site and the project’s GitHub repository. An “OFFGRID” app offered
          anywhere else did not come from this project.
        </p>
      </section>
    </>
  );
}
