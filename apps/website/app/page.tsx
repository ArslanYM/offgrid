import { PhoneIllustration } from "@/components/phone-illustration";
import { site } from "@/lib/site";

const steps = [
  {
    title: "You ask",
    body: "Your question is typed on your phone and stays in the app's own storage.",
    detail: "device",
  },
  {
    title: "The engine runs",
    body: "llama.cpp, compiled into the app, loads the model into your phone's memory.",
    detail: "llama.cpp",
  },
  {
    title: "The model computes",
    body: "A model file you downloaded once does the work on your own processor.",
    detail: "GGUF file",
  },
  {
    title: "You get an answer",
    body: "Words appear as they are generated. Nothing was sent anywhere to make them.",
    detail: "0 requests",
  },
];

const status: Array<{ state: "Built" | "In progress" | "Planned"; items: string[] }> = [
  { state: "Built", items: ["Project foundation and design system", "Verified model catalog", "App and website shells"] },
  { state: "In progress", items: ["On-device inference on Android", "Chat with streaming replies"] },
  {
    state: "Planned",
    items: ["Model downloads and GGUF import", "iOS", "Offline knowledge library", "Local tools with permissions", "macOS and Windows"],
  },
];

export default function Home() {
  return (
    <>
      <section className="shell grid items-center gap-16 pt-16 pb-24 lg:grid-cols-[1.15fr_1fr] lg:pt-24 lg:pb-32">
        <div>
          <h1 className="max-w-[11ch] text-[clamp(2.75rem,7.5vw,5.25rem)] leading-[1.02] font-semibold tracking-[-0.035em] text-balance">
            {site.tagline}
          </h1>
          <p className="mt-7 max-w-[34rem] text-[1.1875rem] leading-[1.6] text-text-secondary">{site.description}</p>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <a href={site.github} className="button button-primary">
              Explore on GitHub
            </a>
            <a href="#status" className="button button-secondary">
              See what works today
            </a>
          </div>
          <p className="mt-6 font-mono text-meta text-text-tertiary">
            No release yet. Downloads will appear here when the first Android build ships.
          </p>
        </div>
        <PhoneIllustration />
      </section>

      <section id="how-it-works" className="scroll-mt-14 border-t border-border">
        <div className="shell py-24">
          <h2 className="max-w-[20ch] text-title1 text-balance">Everything happens on the device in your hand.</h2>
          <p className="mt-4 max-w-[38rem] text-text-secondary">
            There is no OFFGRID server. The only time the app needs a connection is when you choose to download a
            model, and you can copy one over by cable instead.
          </p>
          <ol className="mt-14 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, i) => (
              <li key={step.title} className="border-t border-border-strong pt-5">
                <div className="flex items-baseline justify-between font-mono text-meta">
                  <span className="text-accent">{i + 1}</span>
                  <span className="text-text-tertiary">{step.detail}</span>
                </div>
                <h3 className="mt-6 text-title3">{step.title}</h3>
                <p className="mt-2 text-callout leading-[1.6] text-text-secondary">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="status" className="scroll-mt-14 border-t border-border">
        <div className="shell grid gap-12 py-24 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <h2 className="text-title1 text-balance">What works today</h2>
            <p className="mt-4 max-w-[26rem] text-text-secondary">
              OFFGRID is early and built in the open. This list is kept honest: a feature moves up only when it
              runs on a real device.
            </p>
          </div>
          <dl className="divide-y divide-border border-y border-border">
            {status.map((group) => (
              <div key={group.state} className="grid gap-2 py-6 sm:grid-cols-[9rem_1fr]">
                <dt className={`font-mono text-meta ${group.state === "Built" ? "text-accent" : "text-text-secondary"}`}>
                  {group.state}
                </dt>
                <dd>
                  <ul className="space-y-1.5">
                    {group.items.map((item) => (
                      <li key={item} className={group.state === "Planned" ? "text-text-secondary" : undefined}>
                        {item}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}
