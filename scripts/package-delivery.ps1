$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$nexoRoot = [IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
$nexoReport = Get-Content -LiteralPath (Join-Path $nexoRoot 'artifacts\verificacao-final.json') -Raw -Encoding UTF8 | ConvertFrom-Json
if ($nexoReport.status -ne 'passed' -or $nexoReport.checks.Count -ne 13) { throw 'Execute a verificação completa antes de empacotar.' }
$nexoFiles = [Collections.Generic.List[string]]::new()
foreach ($nexoDirectory in @('server','public','db','tests','scripts','deploy','dist\public')) {
  foreach ($nexoFile in [IO.Directory]::EnumerateFiles((Join-Path $nexoRoot $nexoDirectory),'*',[IO.SearchOption]::AllDirectories)) { $nexoFiles.Add($nexoFile.Substring($nexoRoot.Length+1).Replace('\','/')) }
}
foreach ($nexoRelative in @('package.json','package-lock.json','tsconfig.json','.gitignore','.env.example','AGENTS.md','README.md','PLANO-EXECUCAO.md','MATRIZ-ACEITE.md','STATUS-IMPLEMENTACAO.md','INICIAR-NEXOCRM.cmd','PARAR-NEXOCRM.cmd','VER-ACESSOS.cmd','CRIAR-BACKUP.cmd','downloads/nexo-crm-connector.zip')) { $nexoFiles.Add($nexoRelative) }
foreach ($nexoFile in [IO.Directory]::EnumerateFiles((Join-Path $nexoRoot 'wordpress\nexo-crm-connector'),'*',[IO.SearchOption]::AllDirectories)) { $nexoFiles.Add($nexoFile.Substring($nexoRoot.Length+1).Replace('\','/')) }
foreach ($nexoDoc in @('ARQUITETURA.md','OPERACAO.md','INTEGRACOES.md','HOMOLOGACAO.md','CONTRATOS-PROVEDORES.md','VERIFICACAO.md','CRM-ORIGINAL.md','EVOLUCAO-LOCAL.md','MODELOS-DE-LOJA.md','DIAGNOSTICO-LOGIN-ONLINE.md')) { $nexoFiles.Add('docs/'+$nexoDoc) }
foreach ($nexoEvidence in @('artifacts/verificacao-final.json','artifacts/instalacao-local.json','artifacts/browser-report.json','artifacts/wordpress/report.json','artifacts/evolution/report.json','artifacts/inventario-origem.json','artifacts/layouts/report.json','artifacts/login/report.json')) { $nexoFiles.Add($nexoEvidence) }
foreach ($nexoFolder in @('artifacts','artifacts/wordpress','artifacts/evolution','artifacts/layouts','artifacts/login')) { foreach ($nexoFile in [IO.Directory]::EnumerateFiles((Join-Path $nexoRoot $nexoFolder),'*.png',[IO.SearchOption]::TopDirectoryOnly)) { if ([IO.Path]::GetFileName($nexoFile) -notmatch 'falha') { $nexoFiles.Add($nexoFile.Substring($nexoRoot.Length+1).Replace('\','/')) } } }
$nexoManifestFiles = @()
foreach ($nexoRelative in ($nexoFiles | Sort-Object -Unique)) {
 if ($nexoRelative -match '(^|/)(\.data|node_modules|\.git|\.env|runtime|backups)(/|$)' -or $nexoRelative -match '\.(sqlite|nexobak|key|log)$' -or $nexoRelative -match 'ACESSOS?-') { throw ('Arquivo privado recusado: '+$nexoRelative) }
 $nexoPath = [IO.Path]::GetFullPath((Join-Path $nexoRoot $nexoRelative))
 if (-not $nexoPath.StartsWith($nexoRoot+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)) { throw 'Arquivo fora do projeto.' }
 $nexoInfo = Get-Item -LiteralPath $nexoPath
 if ($nexoInfo.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Link simbólico recusado no pacote.' }
 $nexoManifestFiles += [pscustomobject]@{path=$nexoRelative;bytes=$nexoInfo.Length;sha256=(Get-FileHash -LiteralPath $nexoPath -Algorithm SHA256).Hash.ToLowerInvariant()}
}
$nexoOutput = Join-Path $nexoRoot 'downloads'
$nexoTarget = Join-Path $nexoOutput 'NexoCRM-0.2.0-entrega.zip'
$nexoTemporary = $nexoTarget+'.'+[guid]::NewGuid().ToString('N')+'.building'
$nexoManifest = [ordered]@{version='0.2.0';created_at=[DateTime]::UtcNow.ToString('o');scope='Codigo ativo, plugin, guias e evidencias locais. Sem dados privados ou credenciais. Deskcomm original preservado fora deste pacote.';files=$nexoManifestFiles}
$nexoManifestText = $nexoManifest | ConvertTo-Json -Depth 6
[IO.File]::WriteAllText((Join-Path $nexoOutput 'manifesto-entrega.json'),$nexoManifestText,[Text.UTF8Encoding]::new($false))
$nexoStream = [IO.File]::Open($nexoTemporary,[IO.FileMode]::CreateNew)
$nexoArchive = [IO.Compression.ZipArchive]::new($nexoStream,[IO.Compression.ZipArchiveMode]::Create,$true)
try {
 foreach ($nexoEntry in $nexoManifestFiles) { [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($nexoArchive,(Join-Path $nexoRoot $nexoEntry.path),('NexoCRM/'+$nexoEntry.path),[IO.Compression.CompressionLevel]::Optimal) }
 [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($nexoArchive,(Join-Path $nexoOutput 'manifesto-entrega.json'),'NexoCRM/MANIFESTO-ENTREGA.json',[IO.Compression.CompressionLevel]::Optimal)
} finally { $nexoArchive.Dispose();$nexoStream.Dispose() }
$nexoArchive = [IO.Compression.ZipFile]::OpenRead($nexoTemporary)
try {
 if ($nexoArchive.Entries.Count -ne $nexoManifestFiles.Count+1) { throw 'Quantidade de arquivos inválida.' }
 foreach ($nexoFile in $nexoManifestFiles) {
  $nexoEntry = $nexoArchive.GetEntry('NexoCRM/'+$nexoFile.path)
  if (-not $nexoEntry -or $nexoEntry.Length -ne $nexoFile.bytes) { throw 'Arquivo ausente ou incompleto.' }
  $nexoHash = [Security.Cryptography.SHA256]::Create();$nexoInput = $nexoEntry.Open()
  try { $nexoActual = ([BitConverter]::ToString($nexoHash.ComputeHash($nexoInput))).Replace('-','').ToLowerInvariant();if ($nexoActual -ne $nexoFile.sha256) { throw ('Hash divergente: '+$nexoFile.path) } } finally { $nexoInput.Dispose();$nexoHash.Dispose() }
 }
} finally { $nexoArchive.Dispose() }
if (-not ([IO.Path]::GetFullPath($nexoTarget)).StartsWith(([IO.Path]::GetFullPath($nexoOutput))+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)) { throw 'Destino inválido.' }
Move-Item -LiteralPath $nexoTemporary -Destination $nexoTarget -Force
$nexoPackageHash = (Get-FileHash -LiteralPath $nexoTarget -Algorithm SHA256).Hash.ToLowerInvariant()
[IO.File]::WriteAllText(($nexoTarget+'.sha256'),($nexoPackageHash+'  '+[IO.Path]::GetFileName($nexoTarget)),[Text.UTF8Encoding]::new($false))
Write-Output ('Pacote verificado: '+$nexoManifestFiles.Count+' arquivos, '+(Get-Item -LiteralPath $nexoTarget).Length+' bytes.')
