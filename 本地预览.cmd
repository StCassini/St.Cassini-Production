@echo off
title St.Cassini - Local Preview
cd /d "%~dp0"

set "PORT=8000"
set "URL=http://127.0.0.1:%PORT%"
set "PY="

echo.
echo   ===================================
echo     St.Cassini  -  Local Preview
echo   ===================================
echo.
echo   URL: %URL%
echo   Close this window to stop the server.
echo.

where py >nul 2>nul
if not errorlevel 1 set "PY=py -3"

if not defined PY (
  where python >nul 2>nul
  if not errorlevel 1 set "PY=python"
)

if not defined PY (
  echo   [ERROR] Python not found.
  echo.
  echo   Alternatives:
  echo     1. Install Python, then run this file again
  echo     2. Use VS Code Live Server on index.html
  echo     3. Just deploy to Cloudflare Pages
  echo.
  pause
  exit /b 1
)

echo   Using: %PY%
echo   Starting server...
echo.

start "" /min powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process '%URL%'"

%PY% -m http.server %PORT% --bind 127.0.0.1
