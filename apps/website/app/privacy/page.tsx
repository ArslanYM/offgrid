import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy and open source",
  description: "What OFFGRID runs locally, what it stores, what it sends, and how to check.",
};

const answers = [
  {
    question: "What runs on my device?",
    answer:
      "Everything. The language model, the engine that runs it and the storage for your conversations are all inside the app. There is no OFFGRID server.",
  },
  {
    question: "What is stored?",
    answer:
      "Your conversations, your settings and the model files you add. They are kept in the app’s own storage on your device and nowhere else. Deleting a conversation removes it; uninstalling the app removes everything.",
  },
  {
    question: "What network requests does it make?",
    answer:
      "One kind, and only when you ask: downloading a model file you chose in the Models tab. There is no telemetry, analytics, crash reporting, update check or account. If you copy models over by cable instead, the app never connects to anything.",
  },
  {
    question: "How do models get onto the device?",
    answer:
      "You download one from the Models tab, or copy a file over by cable. Either way the file comes directly from its publisher and is checked against a published checksum; OFFGRID does not host or redistribute model weights.",
  },
  {
    question: "Does this website track me?",
    answer:
      "No. It is static files with no cookies, no analytics and nothing loaded from third parties. The fonts are served from the site itself.",
  },
];

export default function PrivacyPage() {
  return (
    <>
      <PageHeader title="Nothing leaves your device">
        OFFGRID’s privacy is not a promise in a policy. The app has no server to talk to, and you can read the code
        that proves it.
      </PageHeader>

      <section className="shell grid gap-16 pb-24 lg:grid-cols-[1.4fr_1fr]">
        <dl className="border-t border-border">
          {answers.map((item) => (
            <div key={item.question} className="border-b border-border py-7">
              <dt className="text-title3">{item.question}</dt>
              <dd className="mt-2 max-w-[38rem] text-text-secondary">{item.answer}</dd>
            </div>
          ))}
        </dl>

        <aside>
          <h2 className="text-title2">Check it yourself</h2>
          <ol className="mt-6 space-y-6 text-text-secondary">
            <li>
              <h3 className="text-text-primary">Read the source</h3>
              <p className="mt-1 text-callout">
                The whole project is{" "}
                <a href={site.github} className="link">
                  on GitHub
                </a>{" "}
                under Apache 2.0. The inference engine contains no networking code.
              </p>
            </li>
            <li>
              <h3 className="text-text-primary">Build it yourself</h3>
              <p className="mt-1 text-callout">
                <Link href="/docs/building-from-source/" className="link">
                  Build the app from source
                </Link>{" "}
                so you know what is on your phone matches what you read.
              </p>
            </li>
            <li>
              <h3 className="text-text-primary">Turn the network off</h3>
              <p className="mt-1 text-callout">Use OFFGRID in airplane mode. It behaves exactly the same.</p>
            </li>
          </ol>
          <p className="mt-10 text-callout text-text-secondary">
            The details, including what is and is not encrypted, are on the{" "}
            <Link href="/docs/security-and-privacy/" className="link">
              security and privacy
            </Link>{" "}
            page.
          </p>
        </aside>
      </section>
    </>
  );
}
