---
title: Installing models
description: Getting a model file onto your phone.
section: Models
order: 3
---

OFFGRID does not include a model. You choose one and put it on the device once; after that it works offline.

## Today: copy the file over USB

Downloading models inside the app is not built yet. For now, download a model on a computer and copy it to the phone.

1. Pick a model from the [model library](/models/) and download its `.gguf` file from the linked source.
2. Check the file. On macOS or Linux:

```sh
shasum -a 256 Qwen3-0.6B-Q8_0.gguf
```

   The result should match the SHA-256 shown in the model library.

3. With the phone connected and USB debugging on, copy the file into the app's models folder:

```sh
adb push Qwen3-0.6B-Q8_0.gguf /sdcard/Android/data/ai.offgrid.app/files/models/
```

4. In OFFGRID, open **Chat** and tap **Check again**. The model appears in the list; tap it to load it.

You can also copy the file with a file manager or by mounting the phone as a drive. The folder is `Android/data/ai.offgrid.app/files/models`; some phones hide `Android/data` from their built-in file manager.

## Planned: download in the app

The Models tab will download a model you select, show progress, and verify the file's checksum before using it. This is the only network request OFFGRID will ever make, and only when you ask for it.

## Removing a model

Delete the file from the models folder. Uninstalling OFFGRID also removes every model stored there.
