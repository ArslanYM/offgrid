---
title: Architecture
description: How the pieces fit together, from the screen down to the model file.
section: Reference
order: 8
---

OFFGRID is layered so that the interface never depends on a particular inference engine, and so the engine can be reused on other platforms.

```
React Native interface  (screens, state)
        |
packages/ai-core        InferenceEngine interface  (TypeScript)
        |
Expo native module      Kotlin + JNI on Android; Swift + Objective-C++ on iOS
        |
native/inference-engine C++ library with a small C API
        |
llama.cpp               pinned release, core library only
        |
GGUF model file         in the app's storage
```

## The engine

`native/inference-engine` is a C++ library with no platform code and no networking. It exposes a C API with a handful of functions: load, generate, cancel, unload. It is the only code that includes llama.cpp's headers, so when llama.cpp changes, one file changes.

What it handles so the app does not have to:

- **Streaming.** Text is delivered as it is produced, always as whole characters even when a token splits one.
- **Cancelling.** A stop request takes effect within one token.
- **Reuse.** The processed conversation stays in memory, so each turn computes only the new messages.
- **Fitting the context.** When a conversation is too long, the oldest turns are dropped and the caller is told how many.
- **Measurement.** Every generation reports token counts and timings.

The same library builds as a command-line program, which is how it is tested: the test suite loads a real model and checks real answers. There are no mocked responses anywhere in the project.

## The bridge

On Android, a Kotlin module calls the engine through JNI on a dedicated thread and forwards tokens to JavaScript as events. Text crosses the boundary as UTF-8 bytes rather than Java strings, because JNI's string encoding corrupts emoji and some CJK characters.

## The app

The interface is React Native with Expo development builds. State lives in a Zustand store. The app depends on the `InferenceEngine` interface from `packages/ai-core`, not on the native module directly.

## Storage

Conversations, messages and settings are stored in SQLite on the device, through `packages/local-storage`. The same storage code runs in tests against a real SQLite database. There is no sync and no server.

## Library

Documents in the library are split into passages of about 900 characters and every word is recorded in an index table in the same SQLite database. A question is matched against that index and passages are ranked with BM25, a standard keyword-relevance score. The splitting, word handling and ranking are plain TypeScript in `packages/knowledge`, tested without a device. The best three passages are placed in the system message for that reply. No embedding model is used yet, so matching is by word and not by meaning.

## Shared packages

| Package | Purpose |
| --- | --- |
| `design-tokens` | Colours, type and spacing for the app and this website |
| `ai-core` | Engine interface and reasoning splitter |
| `conversation-engine` | Markdown parser and code highlighter; this page is rendered by it |
| `local-storage` | SQLite schema, migrations and store |
| `model-manager` | Model catalog and device-fit helpers |
| `shared-types` | Types shared across the workspace |

## Planned

A retrieval layer for imported documents and an agent runtime with permissioned local tools. Neither exists yet; they will be added as packages when there is working code.
