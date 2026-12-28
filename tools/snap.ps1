param([string]$Action = "list", [string]$Name = "")
$root = Split-Path $PSScriptRoot -Parent
$dir  = Join-Path $root "snapshots"
New-Item -ItemType Directory -Force -Path $dir | Out-Null
function Stamp { Get-Date -Format "yyyyMMdd-HHmmss" }
switch ($Action) {
  "save" {
    $n = if ($Name) { $Name } else { Stamp }
    $t = Join-Path $dir ("index_" + $n + ".html")
    Copy-Item (Join-Path $root "index.html") $t -Force
    Copy-Item (Join-Path $root "README.md") (Join-Path $dir ("README_" + $n + ".md")) -Force -ErrorAction SilentlyContinue
    Write-Output ("saved  " + $t)
  }
  "restore" {
    $t = Join-Path $dir ("index_" + $Name + ".html")
    if (Test-Path $t) {
      Copy-Item (Join-Path $root "index.html") (Join-Path $dir ("index_before-restore_" + (Stamp) + ".html")) -Force -ErrorAction SilentlyContinue
      Copy-Item $t (Join-Path $root "index.html") -Force
      Write-Output ("restored  " + $t)
    } else { Write-Output ("not found: " + $t) }
  }
  default {
    Get-ChildItem $dir -Filter "index_*.html" | Sort-Object Name | Select-Object Name, @{n="KB";e={[int]($_.Length/1KB)}}, LastWriteTime | Format-Table -AutoSize | Out-String
  }
}