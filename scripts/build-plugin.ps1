$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$nexoRoot = Split-Path -Parent $PSScriptRoot
$nexoSource = Join-Path $nexoRoot 'wordpress'
$nexoDownloads = Join-Path $nexoRoot 'downloads'
[IO.Directory]::CreateDirectory($nexoDownloads) | Out-Null
$nexoTarget = Join-Path $nexoDownloads 'nexo-crm-connector.zip'
$nexoTemporary = $nexoTarget + '.' + [guid]::NewGuid().ToString('N') + '.building'
$nexoStream = [IO.File]::Open($nexoTemporary,[IO.FileMode]::CreateNew)
$nexoZip = [IO.Compression.ZipArchive]::new($nexoStream,[IO.Compression.ZipArchiveMode]::Create,$true)
try {
 foreach ($nexoFile in [IO.Directory]::EnumerateFiles((Join-Path $nexoSource 'nexo-crm-connector'),'*',[IO.SearchOption]::AllDirectories)) {
  $nexoName = $nexoFile.Substring($nexoSource.Length + 1).Replace('\','/')
  [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($nexoZip,$nexoFile,$nexoName,[IO.Compression.CompressionLevel]::Optimal)
 }
} finally { $nexoZip.Dispose();$nexoStream.Dispose() }
$nexoZip = [IO.Compression.ZipFile]::OpenRead($nexoTemporary)
try { if (-not $nexoZip.GetEntry('nexo-crm-connector/nexo-crm-connector.php') -or -not $nexoZip.GetEntry('nexo-crm-connector/readme.txt')) { throw 'Estrutura do plugin inválida.' } } finally { $nexoZip.Dispose() }
if (-not ([IO.Path]::GetFullPath($nexoTarget)).StartsWith(([IO.Path]::GetFullPath($nexoDownloads)) + [IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)) { throw 'Destino fora da pasta de pacotes.' }
Move-Item -LiteralPath $nexoTemporary -Destination $nexoTarget -Force
Write-Output 'Plugin instalável gerado em downloads/nexo-crm-connector.zip.'
