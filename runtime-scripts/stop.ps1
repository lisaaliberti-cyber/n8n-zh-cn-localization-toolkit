param([int]$Port = 5680)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$pidFile = Join-Path $root 'run\n8n.pid'

if (!(Test-Path -LiteralPath $pidFile)) {
	Write-Output 'The isolated n8n process is not running.'
	exit 0
}

$processId = [int](Get-Content -LiteralPath $pidFile -Raw)
$process = Get-CimInstance Win32_Process -Filter "ProcessId = $processId" -ErrorAction SilentlyContinue
if (!$process) {
	Remove-Item -LiteralPath $pidFile
	Write-Output 'Removed a stale PID file.'
	exit 0
}

if ($process.CommandLine -notlike '*node_modules\n8n\bin\n8n*') {
	throw "PID $processId does not belong to the isolated localized n8n process"
}
$listener = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue |
	Where-Object { $_.OwningProcess -eq $processId }
if (!$listener) { throw "PID $processId does not own the isolated n8n port $Port" }

Stop-Process -Id $processId
Wait-Process -Id $processId -Timeout 30 -ErrorAction SilentlyContinue
Remove-Item -LiteralPath $pidFile -ErrorAction SilentlyContinue
Write-Output "Stopped isolated localized n8n process PID $processId."
