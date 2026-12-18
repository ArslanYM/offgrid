---
title: Installing models
description: Getting a model file onto your phone.
section: Models
order: 3
---

OFFGRID does not include a model. You choose one and put it on the device once; after that it works offline.

## Download in the app

1. Open the **Models** tab. Each model shows its size, its licence and whether it is likely to fit in your phone's memory.
2. Tap **Download** and confirm. The file comes directly from its publisher's repository; OFFGRID does not host model weights.
3. When the download finishes, the app checks the file against its published SHA-256. A file that does not match is deleted and never loaded.
4. Open **Chat** and tap the model to load it.

**Pause** stops a download and keeps what has arrived; **Resume** continues from there, including after the app has been closed. Models are large, so Wi-Fi is the sensible choice.

Downloading a model is the only time OFFGRID uses the network, and it happens only when you tap Download. See [security and privacy](/docs/security-and-privacy/) for exactly what that request reveals.

## Copy a file over USB

If you would rather not let the app use the network at all, download the model on a computer and copy it across.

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

## Removing a model

Tap **Delete** next to the model in the Models tab. Uninstalling OFFGRID also removes every model stored there.
