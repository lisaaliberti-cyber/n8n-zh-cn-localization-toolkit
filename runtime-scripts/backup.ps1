param([string]$Destination)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$pidFile = Join-Path $root 'run\n8n.pid'
if (Test-Path -LiteralPath $pidFile) {
	$processId = [int](Get-Content -LiteralPath $pidFile -Raw)
	if (Get-Process -Id $processId -ErrorAction SilentlyContinue) {
		throw 'Stop the isolated n8n process before creating a filesystem backup.'
	}
}

if (!$Destination) {
	$backupDir = Join-Path $root 'backups'
	New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
	$Destination = Join-Path $backupDir ("n8n-zh-cn-2.33.7-{0}.zip" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
}

$items = @()
foreach ($relative in @('data', 'editor-ui\localization-manifest.json')) {
	$item = Join-Path $root $relative
	if (Test-Path -LiteralPath $item) { $items += $item }
}
if (!$items.Count) { throw 'There is no runtime data to back up.' }

Compress-Archive -LiteralPath $items -DestinationPath $Destination -CompressionLevel Optimal
Get-FileHash -Algorithm SHA256 -LiteralPath $Destination
