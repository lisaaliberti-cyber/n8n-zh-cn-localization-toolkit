param(
	[int]$Port = 5680,
	[int]$BrokerPort = 0,
	[string]$N8nBin
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$runDir = Join-Path $root 'run'
$logDir = Join-Path $root 'logs'
$dataDir = Join-Path $root 'data'
$pidFile = Join-Path $runDir 'n8n.pid'
$keyFile = Join-Path $dataDir 'encryption.key'

New-Item -ItemType Directory -Force -Path $runDir, $logDir, $dataDir | Out-Null

if (!$N8nBin) {
	$npmCommand = Get-Command npm.cmd -ErrorAction SilentlyContinue
	if (!$npmCommand) { $npmCommand = Get-Command npm -ErrorAction SilentlyContinue }
	if (!$npmCommand) { throw 'npm was not found. Pass the n8n entry point with -N8nBin.' }
	$globalNodeModules = (& $npmCommand.Source root --global).Trim()
	if (!$globalNodeModules) { throw 'Unable to resolve the global npm node_modules directory.' }
	$N8nBin = Join-Path $globalNodeModules 'n8n\bin\n8n'
}

if (Test-Path -LiteralPath $pidFile) {
	$existingPid = [int](Get-Content -LiteralPath $pidFile -Raw)
	if (Get-Process -Id $existingPid -ErrorAction SilentlyContinue) {
		throw "The isolated n8n process is already running with PID $existingPid"
	}
	Remove-Item -LiteralPath $pidFile
}

if ($BrokerPort -eq 0) { $BrokerPort = $Port + 1 }
foreach ($candidatePort in @($Port, $BrokerPort)) {
	$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $candidatePort)
	try { $listener.Start() } catch { throw "Port $candidatePort is already in use" } finally { $listener.Stop() }
}

if (!(Test-Path -LiteralPath $N8nBin)) { throw "n8n entry point was not found: $N8nBin" }
if (!(Test-Path -LiteralPath (Join-Path $root 'editor-ui\dist\index.html'))) { throw 'Localized editor UI is not installed' }

if (!(Test-Path -LiteralPath $keyFile)) {
	$bytes = [byte[]]::new(32)
	$generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
	try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
	[Convert]::ToBase64String($bytes) | Set-Content -LiteralPath $keyFile -NoNewline
}

$env:N8N_PORT = "$Port"
$env:N8N_LISTEN_ADDRESS = '127.0.0.1'
$env:N8N_HOST = '127.0.0.1'
$env:N8N_PROTOCOL = 'http'
$env:N8N_SECURE_COOKIE = 'false'
$env:N8N_USER_FOLDER = $dataDir
$env:N8N_DEFAULT_LOCALE = 'zh-CN'
$env:N8N_RUNNERS_BROKER_PORT = "$BrokerPort"
$env:N8N_ENCRYPTION_KEY = (Get-Content -LiteralPath $keyFile -Raw).Trim()
$env:N8N_EDITOR_BASE_URL = "http://127.0.0.1:$Port/"
$env:N8N_WEBHOOK_URL = "http://127.0.0.1:$Port/"
$env:N8N_DIAGNOSTICS_ENABLED = 'false'
$env:N8N_VERSION_NOTIFICATIONS_ENABLED = 'false'
$env:N8N_PERSONALIZATION_ENABLED = 'false'
$env:N8N_ZH_EDITOR_UI_ROOT = Join-Path $root 'editor-ui'
$preload = (Join-Path $PSScriptRoot 'redirect-editor-ui.cjs').Replace('\\', '/')
$env:NODE_OPTIONS = "--require=$preload"

$node = (Get-Command node.exe).Source
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$stdout = Join-Path $logDir "n8n-$stamp.out.log"
$stderr = Join-Path $logDir "n8n-$stamp.err.log"
$process = Start-Process -FilePath $node -ArgumentList @($N8nBin, 'start') -PassThru -WindowStyle Hidden -RedirectStandardOutput $stdout -RedirectStandardError $stderr
$process.Id | Set-Content -LiteralPath $pidFile -NoNewline

$health = "http://127.0.0.1:$Port/healthz"
for ($attempt = 0; $attempt -lt 90; $attempt++) {
	if ($process.HasExited) {
		Remove-Item -LiteralPath $pidFile -ErrorAction SilentlyContinue
		throw "n8n exited early. See $stderr"
	}
	try {
		$response = Invoke-WebRequest -Uri $health -UseBasicParsing -TimeoutSec 2
		if ($response.StatusCode -eq 200) {
			Write-Output "Localized n8n is running at http://127.0.0.1:$Port/ (PID $($process.Id))"
			Write-Output "stdout: $stdout"
			Write-Output "stderr: $stderr"
			exit 0
		}
	} catch {}
	Start-Sleep -Seconds 1
}

throw "n8n did not become healthy within 90 seconds. See $stderr"
