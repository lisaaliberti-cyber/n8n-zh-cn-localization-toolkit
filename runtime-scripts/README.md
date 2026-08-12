# Isolated runtime scripts

These scripts support an isolated local runtime after you have legally obtained or built the matching n8n editor UI and created your own `zh-CN.json`.

Expected layout:

```text
repository-root/
  editor-ui/
    dist/                    # generated locally; ignored by Git
  localization/
    design-system.zh-CN.json
  runtime-scripts/
  data/                      # generated locally; ignored by Git
  logs/                      # generated locally; ignored by Git
  run/                       # generated locally; ignored by Git
```

The repository intentionally does not include `editor-ui/dist`, runtime data, or an encryption key. `start.ps1` resolves the globally installed n8n entry point through `npm root --global`; alternatively pass `-N8nBin` explicitly.

Before injecting or starting, review the scripts for compatibility with the target n8n version. The included logic is pinned to n8n 2.33.7 and should not be assumed compatible with later releases.
