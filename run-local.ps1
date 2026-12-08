# RestroOS — Run Locally Helper Script
# Starts Local MySQL (Port 3307), Backend API (Port 5000), and Frontend (Port 4200)

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  RestroOS SaaS - Local Launcher        " -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan

$WorkspaceRoot = $PSScriptRoot

# 1. Start Local MySQL on port 3307 if not listening
$mysqlPortCheck = Get-NetTCPConnection -LocalPort 3307 -ErrorAction SilentlyContinue
if (-not $mysqlPortCheck) {
    Write-Host "[1/3] Starting Local MySQL Server on port 3307..." -ForegroundColor Green
    $mysqlBin = "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqld.exe"
    $mysqlData = Join-Path $WorkspaceRoot ".local_mysql\data"
    Start-Process -FilePath $mysqlBin -ArgumentList "--datadir=`"$mysqlData`"", "--port=3307", "--mysqlx=0" -WindowStyle Hidden
    Start-Sleep -Seconds 3
} else {
    Write-Host "[1/3] Local MySQL Server is already running on port 3307." -ForegroundColor DarkGreen
}

# 2. Start Backend API on port 5000 if not listening
$backendPortCheck = Get-NetTCPConnection -LocalPort 5000 -ErrorAction SilentlyContinue
if (-not $backendPortCheck) {
    Write-Host "[2/3] Starting Backend API on http://localhost:5000..." -ForegroundColor Green
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd `"$WorkspaceRoot\backend`"; npm run dev"
    Start-Sleep -Seconds 3
} else {
    Write-Host "[2/3] Backend API is already running on port 5000." -ForegroundColor DarkGreen
}

# 3. Start Frontend on port 4200 if not listening
$frontendPortCheck = Get-NetTCPConnection -LocalPort 4200 -ErrorAction SilentlyContinue
if (-not $frontendPortCheck) {
    Write-Host "[3/3] Starting Frontend Storefront on http://localhost:4200..." -ForegroundColor Green
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd `"$WorkspaceRoot\frontend`"; npm start"
} else {
    Write-Host "[3/3] Frontend is already running on port 4200." -ForegroundColor DarkGreen
}

Write-Host "`nAll services active!" -ForegroundColor Cyan
Write-Host "  Storefront: http://localhost:4200" -ForegroundColor White
Write-Host "  Admin Area: http://localhost:4200/admin/login (admin@restaurant.local / admin123)" -ForegroundColor White
Write-Host "  Backend API: http://localhost:5000/api/v1/health" -ForegroundColor White
