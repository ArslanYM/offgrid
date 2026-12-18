const QUESTION = "The power is out and the tap water looks cloudy. How do I make it safe to drink?";
const ANSWER = [
  "Let it settle, then pour the clear water through a clean cloth into a pot.",
  "Bring it to a rolling boil for one minute — three minutes if you are above 2,000 metres.",
  "Let it cool with the lid on and store it in a clean, covered container.",
];

const WORD_MS = 55;
const START_MS = 500;

/**
 * An illustration of the OFFGRID chat screen, drawn in HTML. The reply is
 * written by the project, not generated: it shows the interface, not a model.
 * It types on once when the page loads (CSS only) and then stays still.
 */
export function PhoneIllustration() {
  let index = 0;
  const paragraphs = ANSWER.map((paragraph) =>
    paragraph.split(" ").map((word) => ({ word, delay: START_MS + WORD_MS * index++ })),
  );
  const totalMs = START_MS + WORD_MS * index;

  return (
    <figure className="mx-auto w-full max-w-[20.5rem]">
      <div
        role="img"
        aria-label="The OFFGRID chat screen on a phone in airplane mode, answering a question about making water safe to drink."
        className="rounded-[2.75rem] border border-border-strong bg-surface p-2 shadow-[0_40px_120px_-30px_rgb(114_230_154/0.18)]"
      >
        <div aria-hidden="true" className="flex h-[39rem] flex-col overflow-hidden rounded-[2.25rem] bg-background">
          {/* Status bar: airplane mode, no signal. */}
          <div className="flex items-center justify-between px-7 pt-4 font-mono text-[0.6875rem] text-text-secondary">
            <span>9:41</span>
            <span className="flex items-center gap-2">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" />
              </svg>
              <svg width="22" height="11" viewBox="0 0 22 11" fill="none">
                <rect x="0.5" y="0.5" width="18" height="10" rx="2.5" stroke="currentColor" />
                <rect x="2" y="2" width="12" height="7" rx="1.2" fill="currentColor" />
                <rect x="20" y="3.5" width="1.5" height="4" rx="0.75" fill="currentColor" />
              </svg>
            </span>
          </div>

          <div className="flex items-center justify-between border-b border-border px-5 pt-5 pb-3">
            <span className="text-[1.0625rem] font-semibold tracking-tight">Chat</span>
            <span className="flex items-center gap-1.5 font-mono text-[0.625rem] tracking-wide text-text-secondary">
              <span
                className="activity size-1.5 rounded-full bg-accent"
                style={{ animationIterationCount: Math.ceil(totalMs / 1400) }}
              />
              on device
            </span>
          </div>

          <div className="flex flex-1 flex-col gap-4 px-5 pt-5 text-[0.8125rem] leading-[1.55]">
            <p className="ml-auto max-w-[85%] rounded-xl rounded-br-sm bg-surface-elevated px-3.5 py-2.5">
              {QUESTION}
            </p>
            <div className="max-w-[94%] space-y-2.5 text-text-primary">
              {paragraphs.map((words, i) => (
                <p key={i}>
                  {words.map(({ word, delay }) => (
                    <span key={delay} className="type-on" style={{ animationDelay: `${delay}ms` }}>
                      {word}{" "}
                    </span>
                  ))}
                </p>
              ))}
            </div>
          </div>

          <div className="px-4 pb-5">
            <div className="flex h-11 items-center justify-between rounded-full border border-border bg-surface px-4 text-[0.8125rem] text-text-tertiary">
              Ask anything
              <span className="font-mono text-[0.625rem] tracking-wide">qwen3-1.7b</span>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-center text-caption text-text-tertiary">
        Illustration of the app, which is in development.
      </figcaption>
    </figure>
  );
}
