<p align="center"><img src="brand/readme-banner.png" alt="OFFGRID — Intelligence without connectivity." width="640"></p>

OFFGRID is an open-source AI assistant that runs language models directly on your phone. Once a model is on the device, it needs no internet connection, no account and no API key. Nothing you type leaves the device.

> **Status: early development.** An [alpha APK for Android](https://github.com/ArslanYM/offgrid/releases/tag/v0.3.0-alpha.1) is available. This README says what is built, what is in progress and what is planned, and is updated as that changes.

## What exists today

| Area | State |
| --- | --- |
| Monorepo, design tokens, brand assets | Built |
| Model catalog with verified sizes, checksums and licences | Built |
| Mobile app shell (four tabs, themed) | Built |
| Website shell (static export) | Built |
| On-device inference on Android (llama.cpp) | Built; verified on an arm64 emulator in airplane mode and on one real phone (Snapdragon 4 Gen 2, 4 GB: 8.6 tokens/s in the app with Qwen3 0.6B, airplane mode on; in-app download works). More devices needed |
| Chat with streaming, saved conversations, Markdown and code | Built; same testing state |
| Model download in the app (resumable, checksum-verified), delete | Built; same testing state |
| Importing a GGUF with the system file picker | Built; tested on the emulator |
| Offline library: save documents (PDF, text, Markdown, HTML, CSV, JSON), keyword search on the device, answers that list their sources | Built; tested on the Android emulator and the iOS Simulator. Scanned PDFs cannot be read; search matches words, not meaning |
| Generation settings: answer style, reply length, your own standing instructions, conversation memory size | Built; tested on the Android emulator and the iOS Simulator |
| iOS app (same engine, Swift bridge) | Experimental: builds from source and runs in the iOS Simulator, where chat, downloads and the library were tested. Importing a file with the picker is untested there. Not yet run on a real iPhone; CPU only; no release |
| Semantic search in the library, scanned PDFs, local tools | Planned |

## Repository layout

```
apps/
  mobile/     React Native (Expo development builds) — Android and iOS
  website/    Next.js static site
packages/
  design-tokens/   Colours, type, spacing — one source for app and website
  model-manager/   Model catalog access and device-fit helpers
  knowledge/       Library search: passages, word index, ranking
  local-storage/   SQLite storage for conversations and the library
  shared-types/    Types shared across the workspace
models/
  model-catalog.json   Models OFFGRID is tested with: source, licence, size, SHA-256
brand/        Logo source and generated artwork
docs/         Architecture, development and product documentation
```

## Develop

Requires Node 22.13+ and pnpm 10. Android builds also need a JDK, the Android SDK and NDK, and CMake; see [docs/development/setup.md](docs/development/setup.md).

```sh
pnpm install
pnpm typecheck
pnpm test

pnpm web          # website at http://localhost:3000
pnpm web:build    # static export to apps/website/out
pnpm android      # build and run the app on a connected Android device or emulator
```

## Principles

- **Local by construction.** Inference runs on the device. There is no OFFGRID server to send anything to.
- **No telemetry.** No analytics, no crash reporting, no accounts.
- **Nothing fake.** No mock responses or placeholder downloads. Unfinished features are labelled as such.
- **Your choice of model.** Models are separate downloads under their own licences and are never bundled.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Security issues: [SECURITY.md](SECURITY.md).

## Licence

Application code is licensed under [Apache 2.0](LICENSE). Third-party components are listed in [docs/development/third-party-licenses.md](docs/development/third-party-licenses.md). Model weights are not part of this repository; each model's licence is recorded in [models/model-catalog.json](models/model-catalog.json).
