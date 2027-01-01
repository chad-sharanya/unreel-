$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$www = Join-Path $root 'www'

if (Test-Path $www) {
  Remove-Item -Path $www -Recurse -Force
}
New-Item -ItemType Directory -Path $www | Out-Null

$files = @('index.html', 'styles.css', 'manifest.webmanifest', 'sw.js')
foreach ($f in $files) {
  $src = Join-Path $root $f
  if (Test-Path $src) {
    Copy-Item -Path $src -Destination (Join-Path $www $f) -Force
  }
}

Copy-Item -Path (Join-Path $root 'js') -Destination (Join-Path $www 'js') -Recurse -Force
Write-Host "Synced web bundle -> www/" -ForegroundColor Green
