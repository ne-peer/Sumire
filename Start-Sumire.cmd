@echo off
setlocal
chcp 65001 >nul
title Sumire
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Please install Node.js and try again.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo npm was not found. Please install Node.js and try again.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies for the first launch...
  call npm install
  if errorlevel 1 (
    echo Dependency installation failed.
    pause
    exit /b 1
  )
)

powershell -NoProfile -Command "try { $response = Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 http://127.0.0.1:5173/; if ($response.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }"
if not errorlevel 1 (
  echo Sumire is already running. Opening it in your browser...
  start "" "http://127.0.0.1:5173/"
  exit /b 0
)

echo Starting Sumire at http://127.0.0.1:5173/
echo Keep this window open while using Sumire. Press Ctrl+C to stop.
echo.
call npm run dev -- --host 127.0.0.1 --port 5173 --strictPort --open
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
  echo.
  echo Sumire stopped with an error. Exit code: %EXIT_CODE%
  echo If port 5173 is already used by another app, close that app and try again.
  pause
)

exit /b %EXIT_CODE%
