$ErrorActionPreference = 'Stop'
$nexoRoot = Split-Path -Parent $PSScriptRoot
$nexoPidFile = Join-Path $nexoRoot '.data\server.pid'
if (-not (Test-Path -LiteralPath $nexoPidFile)) { Write-Output 'Nenhum servidor iniciado pelo atalho foi encontrado.'; exit 0 }
$nexoProcessId = [int](Get-Content -LiteralPath $nexoPidFile -Raw)
$nexoProcessInfo = Get-CimInstance Win32_Process -Filter ('ProcessId = ' + $nexoProcessId) -ErrorAction SilentlyContinue
$nexoServer = Join-Path $nexoRoot 'server\server.ts'
if ($nexoProcessInfo -and $nexoProcessInfo.Name -eq 'node.exe' -and $nexoProcessInfo.CommandLine.Contains($nexoServer)) {
  Stop-Process -Id $nexoProcessId -ErrorAction Stop
  Remove-Item -LiteralPath $nexoPidFile
  Write-Output 'NexoCRM encerrado. Seus dados continuam salvos.'
} else { Write-Output 'O processo salvo ja terminou ou pertence a outro programa. Nenhum processo foi encerrado.' }
