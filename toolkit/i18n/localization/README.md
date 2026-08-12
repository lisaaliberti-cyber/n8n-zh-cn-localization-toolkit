# zh-CN maintenance data

This directory is designed to be copied into `packages/frontend/@n8n/i18n/localization` in the official n8n 2.33.7 source tree.

- `glossary.zh-CN.json` defines terminology and preserved identifiers.
- `design-system.zh-CN.json` contains the static design-system translation mapping.
- The complete private-installation `zh-CN.json` and its machine overlay are intentionally not distributed here.

Initialize `src/locales/zh-CN.json` from official `en.json`, translate it from the official English source, then run the validators. Do not import an unlicensed community language file into a public release.
