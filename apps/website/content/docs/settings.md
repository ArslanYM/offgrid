---
title: Settings
description: Answer style, reply length, your own instructions and how much conversation the model remembers.
section: Start
order: 7
---

Everything here is stored on the device and applies to every conversation.

## Style

How freely the model picks its words.

| Choice | What it does | Good for |
| --- | --- | --- |
| Precise | Sticks to the most likely wording | Facts, code, step-by-step instructions |
| Balanced | The default | Most questions |
| Creative | More varied wording | Stories and ideas; less reliable for facts |

## Length

An upper limit on one reply: **Short** (about 200 words), **Medium** (about 600), **Long** (about 1,500) or **No limit**, which lets the model decide when it is finished. A reply that reaches the limit ends with "Stopped at the length limit." On a slow phone, a shorter limit is the simplest way to stop waiting for long answers.

## Think before answering

Some models can reason step by step before they answer. It takes longer and can help on hard questions. Off by default.

## Your instructions

Text that is sent to the model at the start of every conversation, up to 1,000 characters. Use it to say how you want to be answered: the language, the level of detail, who you are.

Small models follow short, direct instructions best, and they do not always follow them, especially when a reply is also drawing on your library. "Answer in French." works better than a paragraph of preferences.

## Conversation memory

How many tokens of conversation the model keeps in view (a token is about three quarters of a word). When a conversation outgrows it, the oldest messages are left out.

- **Automatic** uses 4,096 tokens, or 8,192 on devices with 6 GB of memory or more.
- A larger size lets conversations run longer and leaves more room for library passages, and uses more memory.
- A smaller size helps if a model fails to load or the phone becomes slow.

Changing it reloads the model, which takes a few seconds.

## Speed

**Measure speed** generates a fixed passage with the loaded model and reports tokens per second. Include the figure and your phone model when you report a problem.
