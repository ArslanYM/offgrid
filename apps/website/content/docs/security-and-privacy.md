---
title: Security and privacy
description: Exactly what OFFGRID stores, what it sends, and how to verify both.
section: Project
order: 11
---

OFFGRID's privacy does not rest on a policy. There is no server to send anything to.

## What runs on your device

All of it. The model, the engine that runs it, and the storage for your conversations are inside the app.

## What is stored

| Data | Where | How to remove it |
| --- | --- | --- |
| Conversations and messages | A SQLite database in the app's private storage | Delete a conversation in the app, or clear the app's data |
| Settings, including which model you used last | The same database | Clear the app's data |
| Model files | The app's models folder | Delete the file, or uninstall the app |

Nothing is stored anywhere else. Uninstalling OFFGRID removes all of it.

Conversations are not encrypted by the app itself; they are protected by Android's app sandbox and by your device's storage encryption. Anyone who can unlock your phone and open OFFGRID can read them.

## What is sent over the network

**Nothing you type, and nothing about you.** There is no telemetry, no analytics, no crash reporting, no update check and no account.

The app makes exactly one kind of network request: downloading a model file, when you tap Download in the Models tab and confirm. The file is fetched over HTTPS from the address listed in the [model catalog](/models/), which is the publisher's repository on Hugging Face. That request reveals your IP address to the host of the file, as any download does. It carries no device identifier, no app version and no account; the only identifying header is the client name `offgrid`. The downloaded file is checked against a published SHA-256 before it can be loaded.

If you copy models over USB instead, the app never opens a network connection at all. On Android the app holds the internet permission for this one purpose; the download code is in a single file, `ModelFiles.kt`, and the inference engine contains no networking code.

Tapping a link in a reply opens your browser. OFFGRID does not fetch links itself.

## This website

It is static files. It sets no cookies, runs no analytics and loads nothing from third parties; the fonts are served from the site itself.

## Verify it

- **Read the source.** The whole app is in the [repository](https://github.com/ArslanYM/offgrid). The engine contains no networking code.
- **Build it yourself.** [Building from source](/docs/building-from-source/) gives you an app you know matches that source.
- **Watch the network.** Use the app in airplane mode, or behind a tool that logs connections.

## Model safety

A model file is data, but it is parsed by native code. Only load models from sources you trust, and check their checksums. A malformed file is treated as a security bug in OFFGRID; report it privately.

## Reporting a vulnerability

Use [GitHub's private reporting](https://github.com/ArslanYM/offgrid/security/advisories/new). Any path by which conversation content could leave the device is treated as the most serious kind of bug.
