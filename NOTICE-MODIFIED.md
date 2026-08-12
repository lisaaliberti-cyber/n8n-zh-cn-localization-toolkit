# Modification notice

This repository contains modifications and maintenance tooling for n8n 2.33.7.

- Upstream project: https://github.com/n8n-io/n8n
- Upstream tag: `n8n@2.33.7`
- Upstream commit: `e21f9f128224321cdc85f4239c1a10be3e5532e0`
- Modification purpose: add and maintain a Simplified Chinese (`zh-CN`) editor locale with English fallback.

The changes register `zh-CN`, add design-system translations, replace one hard-coded menu badge with an existing locale key, and add translation validation and isolated-runtime tooling.

This public package intentionally excludes:

- n8n Enterprise (`.ee`) source and bundled assets;
- prebuilt n8n editor or server distributions;
- the private installation's complete main UI language file, because its historical baseline incorporated translations from a community repository that did not advertise a license;
- databases, credentials, encryption keys, logs, caches, backups, process files, and user data.

This project is independently maintained and is not affiliated with, endorsed by, or sponsored by n8n GmbH.
