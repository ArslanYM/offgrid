import Image, { type StaticImageData } from "next/image";
import answer from "@/assets/screens/answer.webp";
import models from "@/assets/screens/models.webp";
import start from "@/assets/screens/start.webp";

const screens: Array<{ image: StaticImageData; alt: string; caption: string; from: string; className: string }> = [
  {
    image: start,
    alt: "The OFFGRID chat screen with a model loaded and three suggested questions.",
    caption: "Pick up where the network ends",
    from: "32deg",
    className: "md:translate-y-10",
  },
  {
    image: answer,
    alt: "OFFGRID answering a programming question in airplane mode, with highlighted Python code.",
    caption: "Answers with code, in airplane mode",
    from: "0deg",
    className: "",
  },
  {
    image: models,
    alt: "The OFFGRID Models screen listing three Qwen3 models with sizes and licences.",
    caption: "Choose the model that fits your phone",
    from: "-32deg",
    className: "md:translate-y-10",
  },
];

/** Real screenshots of the Android build, framed as devices. */
export function AppScreens() {
  return (
    <ul className="mt-16 grid gap-x-8 gap-y-14 sm:grid-cols-3">
      {screens.map((screen) => (
        <li key={screen.caption} className={screen.className}>
          <figure className="swing mx-auto w-full max-w-[17rem]" style={{ "--from": screen.from } as React.CSSProperties}>
            <div className="rounded-[2.4rem] border border-border-strong bg-surface p-1.5 shadow-[0_30px_80px_-40px_rgb(114_230_154/0.25)]">
              <Image
                src={screen.image}
                alt={screen.alt}
                sizes="(min-width: 640px) 17rem, 80vw"
                className="h-auto w-full rounded-[2.05rem]"
              />
            </div>
            <figcaption className="mt-5 text-center text-callout text-text-secondary">{screen.caption}</figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}
