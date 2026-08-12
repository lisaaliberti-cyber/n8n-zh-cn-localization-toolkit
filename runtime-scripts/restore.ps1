param(
	[Parameter(Mandatory = $true)]
	[string]$BackupPath,
	[switch]$ConfirmRestore
)

$ErrorActionPreference = 'Stop'
if (!$ConfirmRestore) { throw 'Pass -ConfirmRestore to confirm restoration of the isolated instance data.' }

$root = Split-Path $PSScriptRoot -Parent
$resolvedRoot = [IO.Path]::GetFullPath($root)
$resolvedBackup = [IO.Path]::GetFullPath($BackupPath)
if (!(Test-Path -LiteralPath $resolvedBackup -PathType Leaf)) { throw "Backup file was not found: $resolvedBackup" }
if ([IO.Path]::GetExtension($resolvedBackup) -ne '.zip') { throw 'BackupPath must be a ZIP file.' }

$pidFile = Join-Path $resolvedRoot 'run\n8n.pid'
if (Test-Path -LiteralPath $pidFile) {
	$processId = [int](Get-Content -LiteralPath $pidFile -Raw)
	if (Get-Process -Id $processId -ErrorAction SilentlyContinue) {
		throw 'Stop the isolated n8n process before restoring a backup.'
	}
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$staging = Join-Path $resolvedRoot "run\restore-$stamp"
$dataPath = Join-Path $resolvedRoot 'data'
$rollbackPath = Join-Path $resolvedRoot "data.rollback.$stamp"
if (Test-Path -LiteralPath $staging) { throw "Restore staging path already exists: $staging" }
if (Test-Path -LiteralPath $rollbackPath) { throw "Rollback path already exists: $rollbackPath" }

New-Item -ItemType Directory -Path $staging | Out-Null
Expand-Archive -LiteralPath $resolvedBackup -DestinationPath $staging
$restoredData = Join-Path $staging 'data'
if (!(Test-Path -LiteralPath $restoredData -PathType Container)) {
	throw 'The backup does not contain a data directory. Existing data was not changed.'
}
if (!(Test-Path -LiteralPath (Join-Path $restoredData 'encryption.key') -PathType Leaf)) {
	throw 'The backup does not contain data/encryption.key. Existing data was not changed.'
}

$movedCurrentData = $false
try {
	if (Test-Path -LiteralPath $dataPath) {
		Move-Item -LiteralPath $dataPath -Destination $rollbackPath
		$movedCurrentData = $true
	}
	Move-Item -LiteralPath $restoredData -Destination $dataPath
} catch {
	if ($movedCurrentData -and !(Test-Path -LiteralPath $dataPath) -and (Test-Path -LiteralPath $rollbackPath)) {
		Move-Item -LiteralPath $rollbackPath -Destination $dataPath
	}
	throw
}

Write-Output "Restored isolated data from $resolvedBackup"
if ($movedCurrentData) { Write-Output "Previous data remains recoverable at $rollbackPath" }
Write-Output "Restore staging artifacts remain at $staging"
