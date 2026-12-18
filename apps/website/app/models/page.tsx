import { catalog, formatBytes } from "@offgrid/model-manager";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = {
  title: "Models",
  description: "The language models OFFGRID is tested with: size, quantization, memory needs, licence and source.",
};

export default function ModelsPage() {
  return (
    <>
      <PageHeader title="Models you can run">
        OFFGRID does not ship a model. You choose one, put it on your device once, and it is yours to run offline.
        These are the models the project tests with. Any chat model in GGUF format can be{" "}
        <Link href="/docs/importing-gguf/" className="link">
          imported
        </Link>
        .
      </PageHeader>

      <section className="shell pb-24">
        <ul className="border-t border-border">
          {catalog.models.map((model) => (
            <li key={model.id} className="grid gap-x-12 gap-y-6 border-b border-border py-10 lg:grid-cols-[1fr_1.4fr]">
              <div>
                <h2 className="text-title2">{model.name}</h2>
                <p className="mt-1 text-callout text-text-tertiary">{model.developer}</p>
                <p className="mt-4 max-w-[30rem] text-text-secondary">{model.summary}</p>
              </div>
              <div className="space-y-6">
                {model.files.map((file) => (
                  <div key={file.filename}>
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 font-mono text-[0.8125rem] sm:grid-cols-4">
                      {[
                        ["Parameters", model.parameters],
                        ["Quantization", file.quantization],
                        ["Download", formatBytes(file.sizeBytes)],
                        ["Device RAM", `${model.minDeviceRamGb} GB+`],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <dt className="font-sans text-caption text-text-tertiary">{label}</dt>
                          <dd className="mt-1 text-text-primary">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <dl className="mt-5 space-y-2 text-callout">
                      <div className="flex flex-wrap gap-x-3">
                        <dt className="w-20 text-text-tertiary">Licence</dt>
                        <dd>
                          <a href={model.license.url} className="link">
                            {model.license.spdx}
                          </a>
                        </dd>
                      </div>
                      <div className="flex flex-wrap gap-x-3">
                        <dt className="w-20 text-text-tertiary">Source</dt>
                        <dd>
                          <a href={model.source.url} className="link">
                            {model.source.name}
                          </a>
                        </dd>
                      </div>
                      <div className="flex flex-wrap gap-x-3">
                        <dt className="w-20 text-text-tertiary">File</dt>
                        <dd>
                          <a href={file.url} className="link break-all">
                            {file.filename}
                          </a>
                        </dd>
                      </div>
                      <div className="flex flex-wrap gap-x-3">
                        <dt className="w-20 text-text-tertiary">SHA-256</dt>
                        <dd className="min-w-0 font-mono text-[0.75rem] leading-[1.6] break-all text-text-secondary">{file.sha256}</dd>
                      </div>
                    </dl>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-10 grid gap-8 text-callout text-text-secondary md:grid-cols-2">
          <p>
            Sizes, checksums and licences were read from each model’s source repository on {catalog.updated}. File links
            point to a fixed revision, so the checksum shown is the checksum of the file you get.
          </p>
          <p>
            Memory figures are the project’s estimates and have not yet been measured across devices. All three models
            are marked experimental until they have been tested on real phones. See{" "}
            <Link href="/docs/model-compatibility/" className="link">
              model compatibility
            </Link>
            .
          </p>
        </div>
      </section>
    </>
  );
}
