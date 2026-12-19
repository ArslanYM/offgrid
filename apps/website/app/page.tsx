import Link from "next/link";
import { AppScreens } from "@/components/app-screens";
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

const features: Array<{ title: string; body: string; state?: "Planned" }> = [
  {
    title: "Works with no connection",
    body: "On a plane, in a tunnel, during an outage, or anywhere the network never reached. Once a model is on the device, the app needs nothing else.",
  },
  {
    title: "The model runs on your processor",
    body: "A llama.cpp engine is compiled into the app. Your phone does the computing, and replies stream as they are produced.",
  },
  {
    title: "Your choice of model",
    body: "Use the models the project tests with, or bring any chat model in GGUF format. Switch when a better one comes along.",
  },
  {
    title: "Private because of how it is built",
    body: "No accounts, no telemetry, no server. Conversations are stored on your device and can be deleted from it.",
  },
  {
    title: "A library that travels with you",
    body: "Save notes and reference text, search them on the device, and get answers that list the documents they came from.",
  },
  {
    title: "Tools that ask first",
    body: "A calculator, document search and other local tools the model can use, each only with your permission.",
    state: "Planned",
  },
  {
    title: "One engine, every platform",
    body: "Android first. The same engine now runs the iOS app in the simulator and a command-line tool on desktop; desktop apps follow.",
  },
];

const status: Array<{ state: "Built" | "In progress" | "Planned"; items: string[] }> = [
  {
    state: "Built",
    items: ["Inference engine, tested with real models", "Design system and verified model catalog", "This website and its documentation"],
  },
  {
    state: "In progress",
    items: [
      "Android app: chat, model downloads and the document library work; running on one real phone so far, more devices to test",
      "iOS app: builds from source and runs in the simulator; not yet run on a real iPhone",
    ],
  },
  {
    state: "Planned",
    items: ["PDF and search by meaning in the library", "Local tools with permissions", "macOS and Windows"],
  },
];

export default function Home() {
  return (
    <>
      <section className="relative isolate overflow-x-clip">
        <div className="hero-grid" aria-hidden="true" />
        <div className="shell grid items-center gap-20 pt-16 pb-24 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:pt-24 lg:pb-32">
        <div>
          <h1 style={{ "--i": 0 } as React.CSSProperties} className="rise max-w-[11ch] text-[clamp(2.75rem,7.5vw,5.25rem)] leading-[1.02] font-semibold tracking-[-0.035em] text-balance">
            {site.tagline}
          </h1>
          <p style={{ "--i": 1 } as React.CSSProperties} className="rise mt-7 max-w-[34rem] text-[1.1875rem] leading-[1.6] text-text-secondary">{site.description}</p>
          <div style={{ "--i": 2 } as React.CSSProperties} className="rise mt-10 flex flex-wrap items-center gap-3">
            <a href={site.github} className="button button-primary">
              Explore on GitHub
            </a>
            <Link href="/docs/getting-started/" className="button button-secondary">
              Read the docs
            </Link>
          </div>
          <p style={{ "--i": 3 } as React.CSSProperties} className="rise mt-6 font-mono text-meta text-text-tertiary">
            An early Android alpha is out. <Link href="/download/" className="underline decoration-border-strong underline-offset-4 hover:text-text-secondary">Download it</Link>.
          </p>
        </div>
        <PhoneIllustration />
        </div>
      </section>

      <section id="app" className="scroll-mt-14 overflow-x-clip border-t border-border">
        <div className="shell py-24">
          <div className="grid items-end gap-8 lg:grid-cols-[1.4fr_1fr]">
            <h2 className="reveal max-w-[18ch] text-title1 text-balance">It already runs on a phone, with the radios off.</h2>
            <dl className="reveal grid grid-cols-2 gap-6 border-t border-border pt-5 font-mono text-meta text-text-tertiary">
              <div>
                <dt>Measured speed</dt>
                <dd className="mt-2 font-sans text-title2 text-text-primary">8.6 tokens/s</dd>
              </div>
              <div>
                <dt>Network requests while answering</dt>
                <dd className="mt-2 font-sans text-title2 text-accent">0</dd>
              </div>
            </dl>
          </div>
          <p className="reveal mt-5 max-w-[40rem] text-text-secondary">
            Screenshots from the Android build. The speed was read in the app, in airplane mode, with Qwen3 0.6B on a Snapdragon 4 Gen 2 phone with 4 GB of
            memory, a budget device from 2023; larger models are slower and newer phones are faster.
          </p>
          <AppScreens />
        </div>
      </section>

      <section id="features" className="scroll-mt-14 border-t border-border">
        <div className="shell py-24">
          <h2 className="reveal max-w-[22ch] text-title1 text-balance">An assistant that belongs to the person holding it.</h2>
          <dl className="mt-14 grid gap-x-16 md:grid-cols-2">
            {features.map((feature) => (
              <div key={feature.title} className="border-t border-border py-7">
                <dt className="flex items-baseline justify-between gap-4 text-title3">
                  {feature.title}
                  {feature.state ? <span className="shrink-0 font-mono text-meta text-text-tertiary">{feature.state}</span> : null}
                </dt>
                <dd className="mt-2 max-w-[32rem] text-text-secondary">{feature.body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-14 border-t border-border">
        <div className="shell py-24">
          <h2 className="reveal max-w-[20ch] text-title1 text-balance">Everything happens on the device in your hand.</h2>
          <p className="mt-4 max-w-[38rem] text-text-secondary">
            There is no OFFGRID server. The only time the app needs a connection is when you choose to download a
            model, and you can copy one over by cable instead.
          </p>
          <ol className="mt-14 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, i) => (
              <li key={step.title} className="relative border-t border-border pt-5">
                <span aria-hidden="true" className="draw absolute -top-px left-0 h-px w-full bg-accent" style={{ animationRange: `entry ${10 + i * 10}% cover ${32 + i * 10}%` }} />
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
            <h2 className="reveal text-title1 text-balance">What works today</h2>
            <p className="mt-4 max-w-[26rem] text-text-secondary">
              OFFGRID is early and built in the open. This list is kept honest: a feature moves up only when it
              runs on a real device. The full plan is on the{" "}
              <Link href="/community/" className="link">
                community page
              </Link>
              .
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
