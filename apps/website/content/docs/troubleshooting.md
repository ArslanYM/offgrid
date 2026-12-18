---
title: Troubleshooting
description: Common problems and what to do about them.
section: Reference
order: 7
---

## The model list is empty

- The file must end in `.gguf` and sit directly in `Android/data/ai.offgrid.app/files/models`, not in a subfolder.
- Tap **Check again** after copying.
- Open the app once before copying, so that the folder exists.

## "Could not load the model file"

- The copy may be incomplete. Compare the file's size and SHA-256 with the source, and copy it again.
- The file may not be a GGUF model, or may be a newer GGUF variant than the bundled llama.cpp understands.
- Split models (files ending in `-00001-of-00003.gguf`) are not supported.

## "Could not create an inference context"

The device does not have enough free memory. Close other apps and try again, or use a smaller model.

## The app closes while loading or answering

Android stopped it for using too much memory. Use a smaller model. See [model compatibility](/docs/model-compatibility/).

## Replies are very slow

- Let the phone cool down, and unplug it from fast charging.
- Try a smaller model or a 4-bit quantization.
- An emulator is far slower than a real phone and says nothing about real performance.

## Replies are nonsense or never stop

The model is probably a base model without a chat template, or its template is one llama.cpp does not recognise. Use an instruct or chat variant.

## "This reply was interrupted"

The app was closed while that reply was being written. Tap **regenerate** to produce it again.

## Something else

[Open an issue](https://github.com/ArslanYM/offgrid/issues) with your phone model, Android version, the model file you used and what happened. Do not paste private conversations.
