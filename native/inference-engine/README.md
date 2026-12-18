# OFFGRID inference engine

A small C++ library that runs GGUF language models through [llama.cpp](https://github.com/ggml-org/llama.cpp) and exposes a stable C API ([`include/offgrid/engine.h`](include/offgrid/engine.h)). The Android app links it through JNI; iOS and desktop will link the same code.

It contains no platform code and no networking. llama.cpp is a git submodule in `vendor/llama.cpp`, pinned to a release tag; only its core library is built.

## What it does

- Loads and unloads a model, reporting progress.
- Generates a reply to a conversation, streaming complete UTF-8 characters to a callback.
- Cancels from any thread, within one token.
- Reuses the already-processed part of a conversation, so each turn only computes what is new.
- Drops the oldest turns when a conversation outgrows the context window, and reports that it did.
- Reports timings and token counts for every generation.

## Build and test on a computer

```sh
git submodule update --init --recursive
cmake -S native/inference-engine -B native/inference-engine/build -G Ninja
cmake --build native/inference-engine/build

# Unit test (no model needed)
native/inference-engine/build/utf8_test

# End-to-end test: real inference, no mocks. Any chat GGUF works; the checks were written against Qwen3 0.6B.
OFFGRID_TEST_MODEL=/path/to/Qwen3-0.6B-Q8_0.gguf native/inference-engine/build/engine_test

# Chat from a terminal
native/inference-engine/build/offgrid-cli -m /path/to/model.gguf
```

## Updating llama.cpp

```sh
cd native/inference-engine/vendor/llama.cpp
git fetch --depth 1 origin tag <new-tag> && git checkout <new-tag>
```

Then rebuild and run `engine_test`. llama.cpp's API changes between releases; any adjustment belongs in `src/engine.cpp`, which is the only file that includes `llama.h`.
