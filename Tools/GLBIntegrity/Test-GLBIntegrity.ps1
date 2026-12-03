$ErrorActionPreference = 'Stop'
$tool = Join-Path $PSScriptRoot 'GLBIntegrity.ps1'
$fixture = Join-Path ([IO.Path]::GetTempPath()) ('GLBIntegrityTest-' + [guid]::NewGuid().ToString('N'))
$assets = Join-Path $fixture 'GLB'
[IO.Directory]::CreateDirectory((Join-Path $assets 'nested space')) | Out-Null
$unicodeName = ([string][char]0x6A21) + [char]0x578B + '.glb'
[IO.File]::WriteAllText((Join-Path $assets $unicodeName), 'first')
[IO.File]::WriteAllText((Join-Path $assets 'nested space/b.glb'), 'second')
[IO.File]::WriteAllText((Join-Path $assets 'ignored.txt'), 'not a GLB asset')
function Run([string]$Action, [int]$Expected) {
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $tool -Action $Action -RepositoryRoot $fixture -ReportPath (Join-Path $fixture 'report.txt')
    if ($LASTEXITCODE -ne $Expected) { throw "Expected exit $Expected for $Action, got $LASTEXITCODE" }
}
Run Generate 0
$baseline = [IO.File]::ReadAllText((Join-Path $fixture 'GLB.manifest.json'))
if ($baseline.Contains($unicodeName) -or $baseline.Contains('nested space') -or $baseline.Contains('b.glb') -or $baseline.Contains('"path"') -or $baseline.Contains('localPath')) { throw 'Manifest leaks plaintext paths' }
Run Generate 0
if ($baseline -cne [IO.File]::ReadAllText((Join-Path $fixture 'GLB.manifest.json'))) { throw 'Manifest is not deterministic' }
Run Check 0
[IO.File]::WriteAllText((Join-Path $assets $unicodeName), 'changed')
Remove-Item -LiteralPath (Join-Path $assets 'nested space/b.glb')
[IO.File]::WriteAllText((Join-Path $assets 'extra.glb'), 'new')
Run Check 1
$report = [IO.File]::ReadAllText((Join-Path $fixture 'report.txt'))
foreach ($label in @('CHANGED:', 'MISSING:', 'EXTRA:')) { if (!$report.Contains($label)) { throw "Missing report label: $label" } }
if ($baseline -cne [IO.File]::ReadAllText((Join-Path $fixture 'GLB.manifest.json'))) { throw 'Check changed the baseline' }
Run Generate 0
Run Check 0
[IO.File]::WriteAllText((Join-Path $fixture 'GLB.manifest.json'), '{broken')
Run Check 2
$invalid = $baseline | ConvertFrom-Json
$invalid.files[0].id = '../bad.glb'
[IO.File]::WriteAllText((Join-Path $fixture 'GLB.manifest.json'), ($invalid | ConvertTo-Json -Depth 6))
Run Check 2
$invalid = $baseline | ConvertFrom-Json
$invalid.files[1].id = $invalid.files[0].id
[IO.File]::WriteAllText((Join-Path $fixture 'GLB.manifest.json'), ($invalid | ConvertTo-Json -Depth 6))
Run Check 2
Remove-Item -LiteralPath (Join-Path $fixture 'GLB.manifest.json')
Run Check 2
Rename-Item -LiteralPath $assets -NewName 'GLB-away'
Run Generate 2
Run Check 2
Write-Output 'PASS: deterministic baseline, Unicode/spaces, match, changed/missing/extra, regeneration, corrupt/unsafe/missing manifest, missing resource folder.'
# Leave fixtures in the system temp folder for inspection; never touch real assets.
