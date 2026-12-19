# Third-party licences

Direct dependencies that ship inside OFFGRID builds. Development-only tooling is not listed. Update this file whenever a shipped dependency is added or removed.

## Native

| Component | Licence | Used for |
| --- | --- | --- |
| [llama.cpp](https://github.com/ggml-org/llama.cpp) | MIT | Local inference engine (git submodule at `native/inference-engine/vendor/llama.cpp`) |

## Mobile application

| Component | Licence | Used for |
| --- | --- | --- |
| [React Native](https://github.com/facebook/react-native) | MIT | Application framework |
| [React](https://github.com/facebook/react) | MIT | UI library |
| [Expo](https://github.com/expo/expo) and Expo modules | MIT | Native project generation, routing, SQLite, file system |
| [Zustand](https://github.com/pmndrs/zustand) | MIT | State management |
| [PdfBox-Android](https://github.com/TomRoush/PdfBox-Android) | Apache-2.0 | Reading the text of PDF files added to the library (Android). On iOS the system's PDFKit is used |
| [Inter](https://github.com/rsms/inter) | SIL OFL 1.1 | Interface typeface |
| [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) | SIL OFL 1.1 | Monospaced typeface |

## Website

| Component | Licence | Used for |
| --- | --- | --- |
| [Next.js](https://github.com/vercel/next.js) | MIT | Static site generation |
| [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss) | MIT | Styling |
| Inter, JetBrains Mono | SIL OFL 1.1 | Typefaces, self-hosted at build time |

## Models

Model weights are not part of OFFGRID and are not redistributed by it. Each model's licence and source are recorded in [`models/model-catalog.json`](../../models/model-catalog.json).
