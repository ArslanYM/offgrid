---
title: Model compatibility
description: Which models fit which devices, and what affects speed.
section: Models
order: 6
---

Whether a model runs well depends mostly on memory, then on the processor. The memory figures below are maintainer estimates. Measured speeds are listed further down, with the device they were measured on.

## Memory

The whole model file is held in memory while in use, plus working memory that grows with the length of the conversation.

| Model | File size | Suggested device RAM |
| --- | --- | --- |
| Qwen3 0.6B (Q8_0) | 639 MB | 4 GB or more |
| Qwen3 1.7B compact (Q4_K_M) | 1.11 GB | 4 GB or more |
| Qwen3 1.7B (Q8_0) | 1.83 GB | 6 GB or more |
| Qwen3 4B (Q4_K_M) | 2.50 GB | 8 GB or more |

If a model is too large, one of two things happens. Android may close OFFGRID while the model is loading or partway through a reply. Or the model loads and then answers extremely slowly, because the system keeps moving parts of it between memory and storage. On a phone with 4 GB of memory, the 1.83 GB Qwen3 1.7B file loaded and then did not finish one answer in five minutes. Neither is a crash in the model. Choose a smaller one; the app warns before loading a model that is too large for the device.

## Speed

Measured so far, on one phone (Snapdragon 4 Gen 2, 4 GB of memory, Android 15), processor only:

| Model | Speed | How it was measured |
| --- | --- | --- |
| Qwen3 0.6B (Q8_0) | 15.4 tokens/s | Engine alone, average of three runs |
| Qwen3 1.7B compact (Q4_K_M) | 7.4 tokens/s | Engine alone, two runs |

The app is somewhat slower than the engine alone because it also draws the screen. Settings has a **Measure speed** button that reports the figure for your device; please include it in bug reports.

Speed is reported under each reply in tokens per second; a token is roughly three-quarters of a word. Things that affect it:

- **Model size.** A model with half the parameters is roughly twice as fast.
- **The phone's fast cores.** OFFGRID uses about half of the available cores, which on most phones selects the fast ones. Using every core is usually slower.
- **Heat.** Phones slow their processors when hot. Long sessions get slower.
- **Conversation length.** The first reply after opening a long conversation takes longer, because the whole conversation is read again. Follow-up replies only process what is new.

OFFGRID currently runs on the CPU only. GPU acceleration is being evaluated.

## Context length

OFFGRID gives a model a working memory of 4,096 tokens, about 3,000 words. When a conversation grows past that, the oldest messages are left out and a note says so under the reply. Start a new conversation when the subject changes.

## Thinking models

Qwen3 can reason before it answers. OFFGRID shows that reasoning separately, collapsed, and does not feed it back into later turns. Add `/no_think` to a message to ask Qwen3 for a direct answer.
