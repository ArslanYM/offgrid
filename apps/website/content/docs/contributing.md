---
title: Contributing
description: How to help, and the rules every change has to meet.
section: Project
order: 10
---

OFFGRID is built in the open under the Apache 2.0 licence. The full guide is [CONTRIBUTING.md](https://github.com/ArslanYM/offgrid/blob/main/CONTRIBUTING.md) in the repository; this page is the short version.

## Ground rules

- **Nothing fake.** No mocked AI responses, placeholder downloads or controls that do nothing. Unfinished features are labelled as planned.
- **Nothing phones home.** No telemetry, analytics or crash reporting. Any change that adds a network request must document it on the [security and privacy](/docs/security-and-privacy/) page.
- **No bundled weights.** Models are listed in the catalog with their licence, source and checksum, and are never committed.
- **Compatible licences.** New dependencies must be compatible with Apache 2.0 and recorded in the third-party licence inventory.

## Useful ways to help

- **Test on your phone.** Reports of speed and memory use on specific devices are the most valuable contribution right now. Include the phone model, the model file and the tokens per second shown under a reply.
- **Report problems.** Use the [issue tracker](https://github.com/ArslanYM/offgrid/issues).
- **Improve these docs.** Every page has an edit link at the bottom.
- **Propose a model for the catalog.** It needs a licence that allows end users to download and run it, a public source, an exact file size and a SHA-256.

## Making a change

1. For anything larger than a small fix, open an issue first so the approach can be agreed.
2. Keep each pull request to one concern.
3. Run `pnpm typecheck`, `pnpm lint` and `pnpm test` before pushing.
4. For changes to inference or storage, say which device you tested on.

## Security issues

Report them privately. See the [security policy](https://github.com/ArslanYM/offgrid/blob/main/SECURITY.md).
