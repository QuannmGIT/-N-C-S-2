@echo off
chcp 65001 >nul
title VoltCore - Public Web Launcher (Cloudflare Tunnel)

echo ========================================================
echo   VOLTCORE ELECTRONICS - KHOI CHAY WEB CONG KHAI 24/7
echo ========================================================
echo.

cd /d "%~dp0"

echo [1/3] Dang cap nhat ban build giao dien moi nhat...
call npm run build --prefix "wwe-refactor\electrical-store"
if errorlevel 1 (
  echo [LOI] Khong the build giao dien!
  pause
  exit /b 1
)

echo.
echo [2/3] Dang khoi dong Backend + Frontend Server tai cong 3000...
start "VoltCore Backend Server (Port 3000)" cmd /k "cd /d "%~dp0wwe-refactor\server" && npm start"
timeout /t 3 /nobreak >nul

echo.
echo [3/3] Dang mo duong truyen co dinh Cloudflare Tunnel (voltcore)...
echo   - Ten mien chinh : https://hanabi.id.vn
echo   - Ten mien du an : https://voltcore.hanabi.id.vn
echo ========================================================
echo.

set "CF_CMD=cloudflared"
where cloudflared >nul 2>nul
if errorlevel 1 (
  if exist "%LOCALAPPDATA%\Programs\cloudflared\cloudflared.exe" set "CF_CMD=%LOCALAPPDATA%\Programs\cloudflared\cloudflared.exe"
  if exist "%ProgramFiles(x86)%\cloudflared\cloudflared.exe" set "CF_CMD=%ProgramFiles(x86)%\cloudflared\cloudflared.exe"
  if exist "%ProgramFiles%\cloudflared\cloudflared.exe" set "CF_CMD=%ProgramFiles%\cloudflared\cloudflared.exe"
  if exist "%LOCALAPPDATA%\Microsoft\WinGet\Links\cloudflared.exe" set "CF_CMD=%LOCALAPPDATA%\Microsoft\WinGet\Links\cloudflared.exe"
)

"%CF_CMD%" tunnel run --url http://localhost:3000 voltcore
pause
