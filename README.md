# n8n 2.33.7 简体中文公开发布工具包

这是面向 GitHub 公开仓库准备的、经过脱敏和许可证边界收缩的 n8n 2.33.7 简体中文维护工具包。它提供语言注册补丁、设计系统中文词条、术语表、生成与校验脚本，以及隔离运行辅助脚本。

## 重要说明

本仓库**不是可直接运行的完整 n8n 二进制发行版**，也不包含完整主界面 `zh-CN.json` 成品。

原因如下：

- 不分发任何 n8n Enterprise (`.ee`) 资源；
- 不分发预构建 `editor-ui/dist`；
- 不包含数据库、凭据、加密密钥、日志、缓存或用户数据；
- 私有安装使用的完整主界面语言包曾参考一个未声明许可证的社区译文，因此未收入公开版；
- 使用者应在自己取得的官方 n8n 2.33.7 源码中创建或维护主界面中文语言文件。

## 支持基线

- n8n tag：`n8n@2.33.7`
- 官方提交：`e21f9f128224321cdc85f4239c1a10be3e5532e0`
- 默认语言：`zh-CN`
- 回退语言：`en`

## 内容

- `patches/`：对官方源码的最小注册补丁；
- `toolkit/i18n/`：术语表、同步器、生成器和校验器；
- `toolkit/design-system/`：设计系统简体中文词条；
- `runtime-scripts/`：从合法取得的 editor-ui 资源生成隔离运行包所需脚本；
- `scripts/install-toolkit.mjs`：将公开工具包安装到官方 n8n 2.33.7 源码；
- `scripts/check-public-package.ps1`：阻止敏感文件、Enterprise 资源和本机路径进入仓库；
- `release-manifest.json`：公开包文件 SHA-256 清单。

## 使用方法

先取得官方 n8n 2.33.7 源码并切换到指定提交，然后执行：

```powershell
node .\scripts\install-toolkit.mjs --source C:\path\to\n8n
```

安装器会：

1. 验证官方源码提交；
2. 复制维护脚本、术语表和设计系统中文词条；
3. 从官方 `en.json` 初始化一个安全的英文回退版 `zh-CN.json`；
4. 应用语言注册与“新功能”徽标补丁。

之后在官方源码的 `packages/frontend/@n8n/i18n` 中翻译 `src/locales/zh-CN.json`，并执行：

```powershell
pnpm.cmd run i18n:validate:zh-CN
node .\scripts\validate-design-system-zh-cn.mjs
pnpm.cmd run typecheck
pnpm.cmd run build
pnpm.cmd run test
```

详见 [构建说明](docs/BUILDING.md) 与 [发布检查清单](docs/PUBLISHING.md)。

## 许可证

n8n 衍生内容按 n8n Sustainable Use License 提供，仅允许许可证规定的内部业务、个人或非商业用途；免费非商业分发时必须保留许可证和修改声明。不要将本工具包用于收费托管、白标销售或主要价值来自 n8n 的收费产品，除非已取得 n8n 的商业授权。

本项目与 n8n GmbH 无隶属、授权或官方背书关系。n8n 名称及商标归其权利人所有。
