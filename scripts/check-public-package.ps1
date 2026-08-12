param([string]$Root)

$ErrorActionPreference = 'Stop'
if (!$Root) { $Root = Split-Path $PSScriptRoot -Parent }
$resolvedRoot = [IO.Path]::GetFullPath($Root)
if (!(Test-Path -LiteralPath $resolvedRoot -PathType Container)) { throw "Package root not found: $resolvedRoot" }

$violations = [System.Collections.Generic.List[string]]::new()
$files = Get-ChildItem -LiteralPath $resolvedRoot -Recurse -Force -File |
	Where-Object { $_.FullName -notmatch '[\\/]\.git[\\/]' }

foreach ($file in $files) {
	$relative = $file.FullName.Substring($resolvedRoot.Length).TrimStart('\', '/').Replace('\', '/')
	if ($relative -match '(^|/)(data|logs|run|backups|\.cache|\.n8n)(/|$)') {
		$violations.Add("Forbidden runtime directory: $relative")
	}
	if ($relative -match '(^|/)editor-ui/dist(/|$)') {
		$violations.Add("Prebuilt editor-ui is forbidden: $relative")
	}
	if ($file.Name -match '\.ee(?:\.|-)' -or $relative -match '(^|/)\.ee(/|$)') {
		$violations.Add("Enterprise-marked file is forbidden: $relative")
	}
	if ($file.Name -match '(^encryption\.key$|\.sqlite(?:-|$)|\.db$|\.log$|^\.env(?:\.|$)|\.upstream$|\.(zip|tgz|tar|gz)$)') {
		$violations.Add("Sensitive or generated file is forbidden: $relative")
	}
	if ($relative -eq 'toolkit/i18n/src/locales/zh-CN.json') {
		$violations.Add("The private complete main locale must not be published: $relative")
	}
}

$textExtensions = @('.md', '.mjs', '.js', '.ts', '.json', '.ps1', '.yml', '.yaml', '.txt', '.patch', '.gitignore')
foreach ($file in $files | Where-Object { $textExtensions -contains $_.Extension -or $_.Name -eq '.gitignore' }) {
	if ($file.Name -eq 'check-public-package.ps1') { continue }
	$content = Get-Content -LiteralPath $file.FullName -Raw
	$relative = $file.FullName.Substring($resolvedRoot.Length).TrimStart('\', '/').Replace('\', '/')
	if ($content -match '[A-Za-z]:\\Users\\[^\\\s]+') {
		$violations.Add("Local Windows user path found: $relative")
	}
	if ($content -match '-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----') {
		$violations.Add("Private key material found: $relative")
	}
	if ($content -match '(?i)(github_pat_|ghp_[A-Za-z0-9]{20,}|xox[baprs]-|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})') {
		$violations.Add("Likely credential token found: $relative")
	}
}

foreach ($required in @('LICENSE.md', 'NOTICE-MODIFIED.md', 'SECURITY.md', '.gitignore')) {
	if (!(Test-Path -LiteralPath (Join-Path $resolvedRoot $required) -PathType Leaf)) {
		$violations.Add("Required publication file missing: $required")
	}
}

if ($violations.Count) {
	$violations | Sort-Object -Unique | ForEach-Object { Write-Error $_ }
	throw "Public package validation failed with $($violations.Count) issue(s)."
}

Write-Output "Public package safety check passed: $($files.Count) files inspected."
