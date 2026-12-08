# Builds frontend + backend and packs a cPanel Node.js app INCLUDING Linux node_modules.
# Output:
#   cpanel-deploy\
#   topwok-cpanel.zip              (app files, no node_modules)
#   topwok-cpanel-node_modules.zip (upload this into the app root)
# Do NOT click Run NPM Install on cPanel. Do NOT run npx prisma db push.
# Schema updates run automatically when the Node app starts.

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$frontend = Join-Path $root "frontend"
$backend = Join-Path $root "backend"
$outDir = Join-Path $root "cpanel-deploy"
$nmStage = Join-Path $root "_cpanel_nm_stage"
$zipPath = Join-Path $root "topwok-cpanel.zip"
$nmZipPath = Join-Path $root "topwok-cpanel-node_modules.zip"
$allInOneZipPath = Join-Path $root "topwok-cpanel-all-in-one.zip"

function Write-LinuxZip($sourceDir, $destinationZip) {
    if (Test-Path $destinationZip) { Remove-Item $destinationZip -Force }
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $sourceRoot = (Resolve-Path $sourceDir).Path.TrimEnd('\', '/')
    $zip = [System.IO.Compression.ZipFile]::Open($destinationZip, 'Create')
    try {
        Get-ChildItem -Path $sourceRoot -Recurse -Directory -Force | ForEach-Object {
            $relative = $_.FullName.Substring($sourceRoot.Length).TrimStart('\', '/')
            $dirEntryName = $relative.Replace('\', '/') + '/'
            $zip.CreateEntry($dirEntryName) | Out-Null
        }
        Get-ChildItem -Path $sourceRoot -Recurse -File -Force | ForEach-Object {
            $relative = $_.FullName.Substring($sourceRoot.Length).TrimStart('\', '/')
            $entryName = $relative.Replace('\', '/')
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $zip,
                $_.FullName,
                $entryName,
                [System.IO.Compression.CompressionLevel]::Optimal
            ) | Out-Null
        }
    } finally {
        $zip.Dispose()
    }
}

Write-Host "Building Angular production bundle..."
Push-Location $frontend
npm run build
if ($LASTEXITCODE -ne 0) { throw "Frontend build failed" }
Pop-Location

Write-Host "Building Node.js backend..."
Push-Location $backend
npm run build
if ($LASTEXITCODE -ne 0) { throw "Backend build failed" }
Pop-Location

if (Test-Path $outDir) { Remove-Item $outDir -Recurse -Force }
New-Item -ItemType Directory -Path $outDir | Out-Null

Copy-Item (Join-Path $backend "app.js") $outDir
Copy-Item (Join-Path $backend "server.js") $outDir
Copy-Item (Join-Path $backend "package.cpanel.json") (Join-Path $outDir "package.json")
Copy-Item (Join-Path $backend ".htaccess") $outDir
Copy-Item (Join-Path $backend ".env.example") $outDir
Copy-Item (Join-Path $root "topwok_cpanel_database.sql") $outDir
Set-Content -Path (Join-Path $outDir ".npmrc") -Value "legacy-peer-deps=true" -Encoding ascii

Copy-Item (Join-Path $backend "dist") (Join-Path $outDir "dist") -Recurse
Copy-Item (Join-Path $backend "prisma") (Join-Path $outDir "prisma") -Recurse

$publicSrc = Join-Path $frontend "dist\topwok\browser"
$publicDest = Join-Path $outDir "public"
Copy-Item $publicSrc $publicDest -Recurse

# Sync backend/public folder as well
$backendPublic = Join-Path $backend "public"
if (Test-Path $backendPublic) { Remove-Item $backendPublic -Recurse -Force }
Copy-Item $publicSrc $backendPublic -Recurse

$uploadsDest = Join-Path $outDir "uploads"
if (-not (Test-Path $uploadsDest)) { New-Item -ItemType Directory -Path $uploadsDest | Out-Null }
Set-Content -Path (Join-Path $uploadsDest ".gitkeep") -Value ""

$spaHtaccess = Join-Path $publicDest ".htaccess"
if (Test-Path $spaHtaccess) { Remove-Item $spaHtaccess -Force }
$redirects = Join-Path $publicDest "_redirects"
if (Test-Path $redirects) { Remove-Item $redirects -Force }

Write-Host "Installing production node_modules with Linux Prisma engines..."
if (Test-Path $nmStage) { Remove-Item $nmStage -Recurse -Force }
New-Item -ItemType Directory -Path $nmStage | Out-Null
Copy-Item (Join-Path $backend "package.cpanel.json") (Join-Path $nmStage "package.json")
Set-Content -Path (Join-Path $nmStage ".npmrc") -Value "legacy-peer-deps=true" -Encoding ascii
Copy-Item (Join-Path $backend "prisma") (Join-Path $nmStage "prisma") -Recurse

Push-Location $nmStage
npm install --omit=dev
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "Production npm install failed" }
npx prisma generate --schema=prisma/schema.prisma
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "Prisma generate failed" }
Pop-Location

$engines = Get-ChildItem -Path (Join-Path $nmStage "node_modules\.prisma\client") -Filter "libquery_engine-*.so.node" -ErrorAction SilentlyContinue
if (-not $engines) {
    throw "Linux Prisma engines were not generated. cPanel would fail without them."
}
Write-Host "Linux Prisma engines:"
$engines | ForEach-Object { Write-Host "  $($_.Name)" }

$nmOut = Join-Path $outDir "node_modules"
New-Item -ItemType Directory -Path $nmOut | Out-Null
cmd /c "robocopy `"$nmStage\node_modules`" `"$nmOut`" /E /NFL /NDL /NJH /NJS /nc /ns /np"
if ($LASTEXITCODE -ge 8) { throw "Failed to copy node_modules (robocopy $LASTEXITCODE)" }

Write-Host "Creating zip files..."
$appOnly = Join-Path $root "_cpanel_app_only"
if (Test-Path $appOnly) { Remove-Item $appOnly -Recurse -Force }
New-Item -ItemType Directory -Path $appOnly | Out-Null
Get-ChildItem $outDir -Force | Where-Object { $_.Name -ne "node_modules" } | ForEach-Object {
    Copy-Item $_.FullName (Join-Path $appOnly $_.Name) -Recurse -Force
}
Write-LinuxZip $appOnly $zipPath

$nmZipRoot = Join-Path $root "_cpanel_nm_zip"
if (Test-Path $nmZipRoot) { Remove-Item $nmZipRoot -Recurse -Force }
New-Item -ItemType Directory -Path $nmZipRoot | Out-Null
cmd /c "robocopy `"$nmOut`" `"$nmZipRoot\node_modules`" /E /NFL /NDL /NJH /NJS /nc /ns /np"
if ($LASTEXITCODE -ge 8) { throw "Failed to stage node_modules zip (robocopy $LASTEXITCODE)" }
Write-LinuxZip $nmZipRoot $nmZipPath

Write-Host "Creating all-in-one zip (app + node_modules)..."
Write-LinuxZip $outDir $allInOneZipPath

# Generate public-update.zip (frontend build only)
$publicZipPath = Join-Path $root "public-update.zip"
Write-LinuxZip $publicDest $publicZipPath

# Generate dist-update.zip (backend dist only)
$distStage = Join-Path $root "_cpanel_dist_stage"
if (Test-Path $distStage) { Remove-Item $distStage -Recurse -Force }
New-Item -ItemType Directory -Path (Join-Path $distStage "dist") | Out-Null
cmd /c "robocopy `"$backend\dist`" `"$distStage\dist`" /E /NFL /NDL /NJH /NJS /nc /ns /np"
$distZipPath = Join-Path $root "dist-update.zip"
Write-LinuxZip $distStage $distZipPath

Remove-Item $distStage -Recurse -Force
Remove-Item $appOnly -Recurse -Force
Remove-Item $nmZipRoot -Recurse -Force
Remove-Item $nmStage -Recurse -Force

Write-Host ""
Write-Host "Ready for cPanel (Zero-migration deployment):" -ForegroundColor Cyan
Write-Host "  OPTION A (Single Upload - Recommended):" -ForegroundColor Yellow
Write-Host "    All-in-One:    $allInOneZipPath (App + Linux node_modules)" -ForegroundColor White
Write-Host "  OPTION B (Split Upload):" -ForegroundColor Yellow
Write-Host "    App code:      $zipPath" -ForegroundColor White
Write-Host "    node_modules:  $nmZipPath" -ForegroundColor White
Write-Host "  FAST UPDATES:" -ForegroundColor Yellow
Write-Host "    Frontend only: $publicZipPath" -ForegroundColor White
Write-Host "    Backend only:  $distZipPath" -ForegroundColor White
Write-Host "  DEPLOY FOLDER:" -ForegroundColor Yellow
Write-Host "    $outDir" -ForegroundColor White
