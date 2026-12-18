# Contributing to OFFGRID

Thanks for helping. OFFGRID is built in the open and every part of it is meant to be inspectable.

## Ground rules

- **Nothing fake.** No mock AI responses, placeholder downloads or controls that do nothing. If a feature isn't finished, mark it as planned.
- **Nothing phones home.** No telemetry, analytics or crash reporting. A change that adds a network request must document it in `apps/website/content/docs/security-and-privacy.mdx`.
- **No bundled weights.** Models are listed in `models/model-catalog.json` with their licence, source and checksum. Never commit `.gguf` files.
- **Licences matter.** New dependencies must be compatible with Apache-2.0 and added to `docs/development/third-party-licenses.md`.

## Getting set up

See [docs/development/setup.md](docs/development/setup.md) for the toolchain. In short:

```sh
git clone --recurse-submodules https://github.com/ArslanYM/offgrid.git
cd offgrid
pnpm install
pnpm typecheck && pnpm test
```

## Making a change

1. Open an issue first for anything larger than a small fix, so the approach can be agreed before you write code.
2. Create a branch from `main`.
3. Keep the change focused. One concern per pull request.
4. Run `pnpm typecheck`, `pnpm lint` and `pnpm test` before pushing.
5. For changes to inference or storage, say what device you tested on and what you observed.

## Adding a model to the catalog

A catalog entry needs a licence that allows end users to download and run the model, a public source repository, the exact file size in bytes and its SHA-256. Pin download URLs to a commit, not a branch. Set `status` to `experimental` until a maintainer has run it on a device.

## Design changes

Read [docs/product/design-system.md](docs/product/design-system.md) first. Colours, type, spacing and radii come from `packages/design-tokens`; don't hard-code values in the apps.

## Conduct

This project follows the [Code of Conduct](CODE_OF_CONDUCT.md).
