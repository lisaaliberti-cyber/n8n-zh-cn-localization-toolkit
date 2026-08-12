# GitHub 发布检查清单

## 发布前

1. 确认仓库免费提供且用途符合 n8n Sustainable Use License。
2. 保留 `LICENSE.md` 和 `NOTICE-MODIFIED.md`。
3. 不将仓库描述为 n8n 官方中文版本。
4. 不包含 `.ee` 文件、Enterprise 构建资源或完整预构建 n8n 发行版。
5. 不包含社区仓库的预构建资源或未经明确许可的成品翻译。
6. 不包含数据库、加密密钥、凭据、日志、缓存、备份或本机绝对路径。

运行：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\check-public-package.ps1
node .\scripts\generate-manifest.mjs
node .\scripts\generate-manifest.mjs --check
git status --short
```

## 初始化本地仓库

```powershell
git init -b main
git add .
git status
git commit -m "Add n8n 2.33.7 zh-CN maintenance toolkit"
```

确认暂存列表中没有 `data`、`.n8n`、`dist`、数据库、日志、密钥或压缩包后，才能添加 GitHub 远程并推送。

## 公开仓库描述建议

> Community-maintained Simplified Chinese localization toolkit for n8n 2.33.7. Source patches and validators only; no prebuilt n8n distribution, Enterprise assets, credentials, or user data. Not affiliated with n8n GmbH.

## 商业用途

收费托管、白标销售或主要价值来自 n8n 的收费产品不属于普通免费再分发场景。请先联系 n8n 获取相应商业授权。
