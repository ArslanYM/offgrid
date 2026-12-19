import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Community",
  description: "Where OFFGRID is built, how to contribute, and what is planned.",
};

const places = [
  { name: "Repository", detail: "All source code, history and releases.", href: site.github },
  { name: "Issue tracker", detail: "Report a problem or propose a change.", href: site.issues },
  { name: "Contribution guide", detail: "The rules every change has to meet.", href: `${site.github}/blob/main/CONTRIBUTING.md` },
  { name: "Security policy", detail: "How to report a vulnerability privately.", href: `${site.github}/blob/main/SECURITY.md` },
  { name: "Licence", detail: "Apache 2.0 for the application code.", href: site.license },
];

const roadmap: Array<{ stage: string; state: "Done" | "Now" | "Next" | "Later"; items: string }> = [
  { stage: "Foundation", state: "Done", items: "Repository, design system, model catalog, app and website shells." },
  { stage: "Local inference on Android", state: "Now", items: "llama.cpp engine, streaming chat, saved conversations. Being tested on real devices." },
  { stage: "Model management", state: "Done", items: "Download with checksum verification, import, switch, delete, device-fit guidance." },
  { stage: "iOS", state: "Now", items: "Native bridge to the shared engine. Runs in the iOS Simulator; testing on real iPhones comes next." },
  { stage: "Offline knowledge", state: "Now", items: "Documents, including PDFs, saved and searched by keyword on the device, with sources listed under answers. Search by meaning comes next." },
  { stage: "Local tools", state: "Later", items: "Calculator, document search and other tools, each behind an explicit permission." },
  { stage: "Public beta", state: "Later", items: "Signed Android and iOS releases, performance and security review." },
  { stage: "Desktop", state: "Later", items: "macOS and Windows, reusing the engine." },
];

export default function CommunityPage() {
  return (
    <>
      <PageHeader title="Built in the open">
        OFFGRID is an open-source project developed in public on GitHub. It is new: there are no user numbers to show
        and no community to oversell. If the idea matters to you, this is a good time to shape it.
      </PageHeader>

      <section className="shell grid gap-16 pb-24 lg:grid-cols-[1fr_1.3fr]">
        <div>
          <h2 className="text-title2">Where things are</h2>
          <ul className="mt-6 divide-y divide-border border-y border-border">
            {places.map((place) => (
              <li key={place.name}>
                <a href={place.href} className="group block py-4">
                  <span className="font-medium transition-colors group-hover:text-accent">{place.name}</span>
                  <span className="mt-0.5 block text-callout text-text-secondary">{place.detail}</span>
                </a>
              </li>
            ))}
          </ul>

          <h2 className="mt-14 text-title2">How to help</h2>
          <p className="mt-4 text-text-secondary">
            The most useful thing right now is testing on real phones and reporting speed and memory use. The{" "}
            <Link href="/docs/contributing/" className="link">
              contributing page
            </Link>{" "}
            explains how, and what every change must respect: nothing fake, nothing that phones home, no bundled model
            weights.
          </p>
        </div>

        <div>
          <h2 className="text-title2">Roadmap</h2>
          <p className="mt-4 text-text-secondary">In order. No dates: a stage is finished when it works on real devices.</p>
          <ol className="mt-6 border-t border-border">
            {roadmap.map((step) => (
              <li key={step.stage} className="grid gap-x-6 gap-y-1 border-b border-border py-5 sm:grid-cols-[4rem_1fr]">
                <span className={`font-mono text-meta ${step.state === "Done" || step.state === "Now" ? "text-accent" : "text-text-tertiary"}`}>
                  {step.state}
                </span>
                <div>
                  <h3 className={step.state === "Later" ? "text-text-secondary" : undefined}>{step.stage}</h3>
                  <p className="mt-1 text-callout text-text-secondary">{step.items}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
