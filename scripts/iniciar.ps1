param([switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
$nexoRoot = [IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
$nexoData = Join-Path $nexoRoot '.data'
New-Item -ItemType Directory -Path $nexoData -Force | Out-Null
$nexoPort = 4317
$nexoEnvironment = Join-Path $nexoRoot '.env'
if (Test-Path -LiteralPath $nexoEnvironment) {
  foreach ($nexoLine in Get-Content -LiteralPath $nexoEnvironment) {
    if ($nexoLine -match '^\s*NEXO_PORT\s*=\s*"?(\d+)"?\s*(?:#.*)?$') { $nexoPort = [int]$Matches[1] }
  }
}
if ($nexoPort -lt 1024 -or $nexoPort -gt 65535) { throw 'Porta local invalida.' }
$nexoHash = [Security.Cryptography.SHA256]::Create()
try { $nexoIdentity = ([BitConverter]::ToString($nexoHash.ComputeHash([Text.Encoding]::UTF8.GetBytes($nexoRoot.ToLowerInvariant())))).Replace('-','').ToLowerInvariant().Substring(0,20) } finally { $nexoHash.Dispose() }
$nexoAddress = 'http://localhost:' + $nexoPort
$nexoHealthAddress = 'http://127.0.0.1:' + $nexoPort
$nexoReady = $false
$nexoHealth = $null
try { $nexoHealth = Invoke-RestMethod -Uri ($nexoHealthAddress + '/api/health') -TimeoutSec 3 } catch { $nexoHealth = $null }
if ($null -ne $nexoHealth) {
  if ($nexoHealth.status -eq 'ok' -and $nexoHealth.version -eq '0.2.0' -and $nexoHealth.installation -eq $nexoIdentity) { $nexoReady = $true }
  else { throw 'A porta pertence a outra instalacao ou versao. Configure NEXO_PORT nesta pasta ou encerre somente a instalacao anterior correta.' }
}
if (-not $nexoReady) {
  $nexoNode = (Get-Command node.exe -ErrorAction Stop).Source
  $nexoServer = Join-Path $nexoRoot 'server\server.ts'
  $nexoProcess = Start-Process -FilePath $nexoNode -ArgumentList @('--env-file-if-exists=.env',('"' + $nexoServer + '"')) -WorkingDirectory $nexoRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $nexoData 'server.log') -RedirectStandardError (Join-Path $nexoData 'server-error.log') -PassThru
  $nexoProcess.Id | Set-Content -LiteralPath (Join-Path $nexoData 'server.pid') -Encoding ASCII
  for ($nexoAttempt = 0; $nexoAttempt -lt 60; $nexoAttempt++) {
    Start-Sleep -Milliseconds 500
    try { $nexoHealth = Invoke-RestMethod -Uri ($nexoHealthAddress + '/api/health') -TimeoutSec 2; if ($nexoHealth.status -eq 'ok' -and $nexoHealth.version -eq '0.2.0' -and $nexoHealth.installation -eq $nexoIdentity) { $nexoReady = $true; break } } catch { }
    if ($nexoProcess.HasExited) { break }
  }
}
if (-not $nexoReady) { throw 'Nao foi possivel iniciar esta instalacao. Consulte .data\server-error.log nesta pasta.' }
if (-not $NoBrowser) { Start-Process $nexoAddress }
Write-Output ('NexoCRM disponivel em ' + $nexoAddress)
