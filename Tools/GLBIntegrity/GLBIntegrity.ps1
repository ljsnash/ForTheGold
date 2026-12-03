param(
    [Parameter(Mandatory=$true)][ValidateSet('Check','Generate')][string]$Action,
    [string]$RepositoryRoot,
    [string]$ReportPath
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$lines = New-Object 'System.Collections.Generic.List[string]'
$code = 2
function Say([string]$Text) { $lines.Add($Text); [Console]::WriteLine($Text) }
try {
    if (!$RepositoryRoot) { $RepositoryRoot = Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) '..\..' }
    $root = [IO.Path]::GetFullPath($RepositoryRoot)
    $assetRoot = Join-Path $root 'GLB'
    $manifestPath = Join-Path $root 'GLB.manifest.json'
    if (!(Test-Path -LiteralPath $assetRoot -PathType Container)) { throw "GLB folder is missing: $assetRoot" }
    # Do not follow junctions/symlinks into files outside the resource folder.
    function Find-Assets([string]$Folder) {
        foreach ($item in Get-ChildItem -LiteralPath $Folder -Force) {
            if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw "Links are not supported: $($item.FullName)" }
            if ($item.PSIsContainer) { Find-Assets $item.FullName }
            elseif ($item.Extension -ieq '.glb') { $item }
        }
    }
    $files = @(Find-Assets $assetRoot | Sort-Object FullName)
    if ($files.Count -eq 0) { throw 'No .glb files found. Refusing an empty baseline or check.' }
    $actual = @{}
    foreach ($file in $files) {
        $relative = $file.FullName.Substring($assetRoot.Length).TrimStart('\','/').Replace('\','/')
        # FileShare.Read prevents writers from changing a file while it is hashed.
        $stream = [IO.File]::Open($file.FullName, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read)
        $sha = [Security.Cryptography.SHA256]::Create()
        try {
            $size = $stream.Length
            $hash = [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-','').ToLowerInvariant()
        } finally { $sha.Dispose(); $stream.Dispose() }
        $pathSha = [Security.Cryptography.SHA256]::Create()
        try {
            $id = [BitConverter]::ToString($pathSha.ComputeHash([Text.Encoding]::UTF8.GetBytes($relative.ToLowerInvariant()))).Replace('-','').ToLowerInvariant()
        } finally { $pathSha.Dispose() }
        if ($actual.ContainsKey($id)) { throw "Duplicate normalized resource path: $relative" }
        $actual[$id] = [ordered]@{ localPath=$relative; id=$id; size=$size; sha256=$hash }
    }
    if ($Action -eq 'Generate') {
        $entries = @($actual.Keys | Sort-Object | ForEach-Object { [ordered]@{ id=$_; size=$actual[$_].size; sha256=$actual[$_].sha256 } })
        $manifest = [ordered]@{ version=2; algorithm='SHA256'; pathAlgorithm='SHA256-UTF8-lowercase-forward-slashes'; root='GLB'; files=$entries }
        $json = $manifest | ConvertTo-Json -Depth 6
        $temporary = $manifestPath + '.' + [guid]::NewGuid().ToString('N') + '.tmp'
        $backup = $temporary + '.bak'
        try {
            [IO.File]::WriteAllText($temporary, $json + "`n", [Text.UTF8Encoding]::new($false))
            if ([IO.File]::Exists($manifestPath)) { [IO.File]::Replace($temporary, $manifestPath, $backup) }
            else { [IO.File]::Move($temporary, $manifestPath) }
        } finally {
            if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary }
            if (Test-Path -LiteralPath $backup) { Remove-Item -LiteralPath $backup }
        }
        Say "GENERATED: $($files.Count) GLB files."
        Say "Manifest: $manifestPath"
        Say 'Commit the manifest to Git after reviewing the changes.'
        $code = 0
    } else {
        if (!(Test-Path -LiteralPath $manifestPath -PathType Leaf)) { throw 'GLB.manifest.json is missing. Obtain the committed manifest or generate a reviewed baseline.' }
        $manifest = [IO.File]::ReadAllText($manifestPath) | ConvertFrom-Json
        if ($manifest.version -ne 2 -or $manifest.algorithm -cne 'SHA256' -or $manifest.pathAlgorithm -cne 'SHA256-UTF8-lowercase-forward-slashes' -or $manifest.root -cne 'GLB' -or $null -eq $manifest.files -or @($manifest.files).Count -eq 0) { throw 'Invalid or unsupported manifest. Version 2 uses opaque path IDs; regenerate older baselines after review.' }
        $expected = @{}
        $differences = 0
        foreach ($entry in $manifest.files) {
            $name = [string]$entry.id
            if ($name -cnotmatch '^[a-f0-9]{64}$' -or $entry.sha256 -notmatch '^[a-fA-F0-9]{64}$' -or $entry.size -isnot [ValueType] -or $entry.size -lt 0 -or $expected.ContainsKey($name) -or $entry.PSObject.Properties.Name -contains 'path' -or $entry.PSObject.Properties.Name -contains 'localPath') { throw "Invalid or duplicate manifest entry: $name" }
            $expected[$name] = $true
            if (!$actual.ContainsKey($name)) { Say "MISSING: path ID $name (filename is not stored in the manifest)"; $differences++ }
            elseif ($actual[$name].sha256 -cne $entry.sha256.ToLowerInvariant() -or $actual[$name].size -ne $entry.size) { Say "CHANGED: GLB/$($actual[$name].localPath)"; $differences++ }
        }
        foreach ($name in ($actual.Keys | Sort-Object)) {
            if (!$expected.ContainsKey($name)) { Say "EXTRA: GLB/$($actual[$name].localPath)"; $differences++ }
        }
        if ($differences -eq 0) { Say "MATCH: all $($files.Count) GLB files match the manifest."; $code = 0 }
        else { Say "MISMATCH: $differences differences. Local GLB files and manifest were not modified."; $code = 1 }
    }
} catch { Say "ERROR: $($_.Exception.Message)"; $code = 2 }
if ($ReportPath) {
    try {
        $report = [IO.Path]::GetFullPath($ReportPath)
        [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($report)) | Out-Null
        [IO.File]::WriteAllText($report, (($lines -join "`r`n") + "`r`n"), [Text.UTF8Encoding]::new($false))
    } catch { [Console]::WriteLine("ERROR writing report: $($_.Exception.Message)"); $code = 2 }
}
exit $code
