param([string]$ArchivePath = 'C:\Users\daina\Downloads\DeskcommCRM-main (2).zip')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$nexoRoot = Split-Path -Parent $PSScriptRoot
$nexoOriginal = [IO.Path]::GetFullPath((Join-Path $nexoRoot 'DeskcommCRM-main'))
$nexoArchive = [IO.Compression.ZipFile]::OpenRead($ArchivePath)
$nexoSha = [Security.Cryptography.SHA256]::Create()
$nexoCount = 0
$nexoBytes = [long]0
$nexoErrors = [Collections.Generic.List[string]]::new()
try {
  foreach ($nexoEntry in $nexoArchive.Entries) {
    if ($nexoEntry.FullName.EndsWith('/')) { continue }
    if (-not $nexoEntry.FullName.StartsWith('DeskcommCRM-main/')) { throw 'Entrada fora da raiz esperada.' }
    $nexoRelative = $nexoEntry.FullName.Substring('DeskcommCRM-main/'.Length)
    $nexoFile = [IO.Path]::GetFullPath((Join-Path $nexoOriginal $nexoRelative))
    if (-not $nexoFile.StartsWith($nexoOriginal + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Caminho de arquivo invalido no ZIP.' }
    $nexoCount++
    $nexoBytes += $nexoEntry.Length
    if (-not [IO.File]::Exists($nexoFile)) { $nexoErrors.Add($nexoRelative + ': ausente'); continue }
    $nexoZipStream = $nexoEntry.Open()
    $nexoFileStream = [IO.File]::OpenRead($nexoFile)
    try {
      $nexoExpected = [BitConverter]::ToString($nexoSha.ComputeHash($nexoZipStream))
      $nexoActual = [BitConverter]::ToString($nexoSha.ComputeHash($nexoFileStream))
      if ($nexoExpected -ne $nexoActual) { $nexoErrors.Add($nexoRelative + ': hash diferente') }
    } finally { $nexoZipStream.Dispose(); $nexoFileStream.Dispose() }
  }
} finally { $nexoArchive.Dispose(); $nexoSha.Dispose() }
$nexoArchiveHash = (Get-FileHash -LiteralPath $ArchivePath -Algorithm SHA256).Hash
$nexoReport = [ordered]@{ source = 'DeskcommCRM-main (2).zip'; archive_sha256 = $nexoArchiveHash; files_checked = $nexoCount; uncompressed_bytes = $nexoBytes; mismatches = @($nexoErrors.ToArray()); status = $(if ($nexoErrors.Count -eq 0) { 'identical' } else { 'different' }) }
$nexoReport | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $nexoRoot 'docs\origem-verificada.json') -Encoding UTF8
$nexoReport | ConvertTo-Json -Depth 4
if ($nexoErrors.Count -gt 0) { throw 'A copia original possui diferencas. Consulte docs\origem-verificada.json.' }
