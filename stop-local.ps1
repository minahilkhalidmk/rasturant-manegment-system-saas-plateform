# Top Wok — Stop Local Services
Write-Host "Stopping Top Wok local services..." -ForegroundColor Cyan

# Stop MySQL on port 3307
$mysqlConn = Get-NetTCPConnection -LocalPort 3307 -ErrorAction SilentlyContinue
if ($mysqlConn) {
    $pids = $mysqlConn | Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($p in $pids) {
        Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
    }
    Write-Host "Stopped Local MySQL (Port 3307)" -ForegroundColor Green
}

# Stop Backend on port 5000
$backendConn = Get-NetTCPConnection -LocalPort 5000 -ErrorAction SilentlyContinue
if ($backendConn) {
    $pids = $backendConn | Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($p in $pids) {
        Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
    }
    Write-Host "Stopped Backend API (Port 5000)" -ForegroundColor Green
}

# Stop Frontend on port 4200
$frontendConn = Get-NetTCPConnection -LocalPort 4200 -ErrorAction SilentlyContinue
if ($frontendConn) {
    $pids = $frontendConn | Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($p in $pids) {
        Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
    }
    Write-Host "Stopped Frontend (Port 4200)" -ForegroundColor Green
}

Write-Host "All local services stopped." -ForegroundColor Yellow
