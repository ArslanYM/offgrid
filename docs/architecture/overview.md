# Architecture overview

OFFGRID is layered so that the user interface never depends on a particular inference engine, and so the engine can be reused on desktop later.

```
apps/mobile (React Native UI, Zustand state)
        │  uses
        ▼
packages/ai-core            InferenceEngine interface, streaming types (TypeScript)
        │  implemented by
        ▼
apps/mobile/modules/offgrid-inference    Expo native module
        ├── android: Kotlin + JNI
        └── ios: Swift + Objective-C++           (experimental; simulator only so far)
        │  calls
        ▼
native/inference-engine     C++ wrapper with a small C API: load, generate, cancel, unload
        │  links
        ▼
llama.cpp (git submodule, pinned)   →   GGUF model file in app storage
```

## Why a wrapper around llama.cpp

llama.cpp's API changes often. `native/inference-engine` exposes a small, stable C API that the platform bridges call, so an upstream change is absorbed in one place. It contains no Android or iOS code, which is what makes it reusable for desktop.

## Data

All user data is stored on the device in SQLite: conversations, messages, settings and metadata about installed models and imported documents. Model files live in the app's private storage. There is no server component and no sync.

## Network

The app makes network requests only to download a model the user has chosen, from the URL recorded in `models/model-catalog.json`. Downloaded files are verified against the catalog's SHA-256 before use. Everything else works with the network off.

## Status

The engine, the Android bridge, streaming chat, SQLite storage and model downloads exist and run real models. The iOS bridge uses the same engine and runs in the iOS Simulator; it has not been run on a real iPhone yet. Retrieval and the agent runtime are planned; they will be added as packages when there is real code for them.
