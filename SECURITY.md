# Security policy

Never commit an n8n user-data directory or runtime backup to this repository.

At minimum, exclude:

- `data/`, `.n8n/`, `database.sqlite*`;
- `encryption.key` and n8n configuration files;
- `.env*`, credentials, tokens and API keys;
- logs, event logs, caches, PID files and backups;
- generated `editor-ui/dist` and `.upstream` files.

Before every push, run:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\check-public-package.ps1
node .\scripts\generate-manifest.mjs --check
```

If a secret has ever been committed, deleting it in a later commit is insufficient. Remove it from Git history and rotate the affected credential or encryption key immediately.
