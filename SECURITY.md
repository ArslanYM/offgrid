# Security Policy

## Reporting a vulnerability

Please do not open a public issue for security problems.

Report privately through GitHub: <https://github.com/ArslanYM/offgrid/security/advisories/new>

Include what you found, how to reproduce it, and the affected version or commit. You should get an acknowledgement within a week.

## What we care about most

OFFGRID's promise is that inference and user data stay on the device. The following are treated as security bugs:

- Any network request that sends conversation content, documents, prompts or device identifiers off the device.
- Any network request made while offline-only mode is on.
- A downloaded model file being used without its checksum being verified.
- Memory-safety bugs in the native inference bridge reachable from a crafted GGUF file or prompt.
- An agent tool running without the permission the user was asked for.

## Supported versions

OFFGRID is pre-release. Only the `main` branch receives fixes.
