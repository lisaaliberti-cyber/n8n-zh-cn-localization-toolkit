param([int]$Port = 5680)

$root = Split-Path $PSScriptRoot -Parent
$pidFile = Join-Path $root 'run\n8n.pid'
$pidValue = $null
$running = $false
if (Test-Path -LiteralPath $pidFile) {
	$pidValue = [int](Get-Content -LiteralPath $pidFile -Raw)
	$running = $null -ne (Get-Process -Id $pidValue -ErrorAction SilentlyContinue)
}

$healthy = $false
try {
	$response = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/healthz" -UseBasicParsing -TimeoutSec 2
	$healthy = $response.StatusCode -eq 200
} catch {}

[pscustomobject]@{ Port = $Port; PID = $pidValue; Running = $running; Healthy = $healthy; URL = "http://127.0.0.1:$Port/" }
