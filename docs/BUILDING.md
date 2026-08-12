# 从官方源码构建

## 1. 获取精确版本

```powershell
git clone https://github.com/n8n-io/n8n.git
cd n8n
git checkout e21f9f128224321cdc85f4239c1a10be3e5532e0
```

不要使用含来源不明改动的源码目录，也不要把 `.ee` 文件复制到本工具包。

## 2. 安装维护工具

从本工具包根目录执行：

```powershell
node .\scripts\install-toolkit.mjs --source C:\path\to\n8n
```

安装器从官方 `en.json` 创建 `zh-CN.json`。初始值与英文一致，用于保证键结构和英文回退安全；它不是完成的中文翻译。

## 3. 维护翻译

在官方源码的 `packages/frontend/@n8n/i18n` 目录中：

```powershell
pnpm.cmd run i18n:sync:zh-CN
```

翻译 `localization/missing-zh-CN.json` 或初始化后的 `src/locales/zh-CN.json`。必须保留：

- `{name}`、`{{ expression }}` 等插值；
- HTML 标签及属性结构；
- URL、文档链接和快捷键；
- n8n、API、OAuth、JSON、Webhook、OpenTelemetry 等产品名和技术标识符。

## 4. 校验和构建

```powershell
pnpm.cmd run i18n:validate:zh-CN
node .\scripts\generate-design-system-zh-cn.mjs
node .\scripts\validate-design-system-zh-cn.mjs
pnpm.cmd run typecheck
pnpm.cmd run build
pnpm.cmd run test
```

还应在标准 n8n 构建环境中运行相关设计系统和 editor-ui 构建、测试，并在隔离端口执行真实浏览器冒烟测试。

## 5. 运行包

本仓库不提供预构建 editor-ui。只能使用你根据许可证合法取得或自行从官方源码构建的资源。将合法资源放入隔离部署目录后，使用 `runtime-scripts/inject-zh-cn-dist.mjs` 注入你自行维护的语言包，并用 `verify-runtime.mjs` 校验。
