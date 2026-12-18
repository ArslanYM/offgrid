---
title: Importing GGUF files
description: Using a model that is not in OFFGRID's catalog.
section: Models
order: 4
---

OFFGRID runs models in the GGUF format through llama.cpp, so most chat models published as GGUF will load, not only the ones in the [model library](/models/).

## How to import

If the file is already on the phone, open the Models tab, scroll to **Use a file you already have** and choose it. OFFGRID copies it into its own folder, so you need free storage for a second copy until you delete the original. Files that are not GGUF are refused.

From a computer, copy the `.gguf` file into the app's models folder, as described in [installing models](/docs/installing-models/). Any file ending in `.gguf` in that folder is listed in the Chat tab.

## Choosing a file that will work

- **Chat or instruct models only.** The model needs a chat template in its metadata. Base (completion-only) models will load but answer poorly.
- **Mind the size.** The file has to fit in memory alongside Android itself. As a rule, keep the file under about a third of the phone's RAM.
- **Prefer 4-bit to 8-bit quantization on phones.** Names such as `Q4_K_M` are smaller and faster than `Q8_0`, with a small loss in quality.
- **One file.** Models split into several parts are not supported yet.
- **Text only.** Vision and audio models are not supported.

## Licences

Models have their own licences, separate from OFFGRID's. Some forbid commercial use or have other conditions. Read the licence on the model's source page before you use it.

## If it does not load

See [troubleshooting](/docs/troubleshooting/). The most common causes are a file that did not finish copying and a model too large for the device.
