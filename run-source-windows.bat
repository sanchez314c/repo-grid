@echo off
REM RepoGrid — Windows Source Runner
REM Clean start script with port management

setlocal enabledelayedexpansion

REM ============================================
REM PORT CONFIGURATION (Random High Ports)
REM ============================================
set ELECTRON_DEBUG_PORT=50347
set ELECTRON_INSPECT_PORT=53447
set ELECTRON_DEV_PORT=60733

REM ============================================
REM HEADER
REM ============================================
echo.
echo ===================================================================
echo           REPO GRID - Portfolio Intelligence Dashboard
echo ===================================================================
echo.

REM ============================================
REM WORKING DIRECTORY
REM ============================================
cd /d "%~dp0"
echo [INFO] Working directory: %CD%
echo [INFO] Debug port:   %ELECTRON_DEBUG_PORT%
echo [INFO] Inspect port: %ELECTRON_INSPECT_PORT%
echo.

REM ============================================
REM CLEANUP PHASE — Kill zombie Electron procs
REM ============================================
echo --- CLEANUP PHASE ---
for /f "tokens=2" %%i in ('tasklist ^| findstr /i "electron"') do (
    echo [CLEANUP] Killing Electron process PID: %%i
    taskkill /PID %%i /F >nul 2>&1
)
echo [OK] Cleanup complete
echo.

REM ============================================
REM VERIFICATION PHASE
REM ============================================
echo --- VERIFICATION PHASE ---

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js is not installed! Download from https://nodejs.org
    pause
    exit /b 1
)
for /f "tokens=*" %%v in ('node --version') do echo [OK] Node.js %%v

where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm is not installed!
    pause
    exit /b 1
)
for /f "tokens=*" %%v in ('npm --version') do echo [OK] npm %%v

if not exist "node_modules" (
    echo [SETUP] Installing dependencies...
    npm install
    if errorlevel 1 (
        echo [ERROR] npm install failed!
        pause
        exit /b 1
    )
)
echo [OK] Dependencies verified
echo.

REM ============================================
REM LAUNCH PHASE
REM ============================================
echo --- LAUNCH PHASE ---

set ELECTRON_DEBUG_PORT=%ELECTRON_DEBUG_PORT%
set ELECTRON_INSPECT_PORT=%ELECTRON_INSPECT_PORT%

if "%1"=="--dev" goto dev_mode
if "%1"=="-d" goto dev_mode

echo [MODE] Production mode
npx electron .
goto end

:dev_mode
echo [MODE] Development mode with DevTools
set NODE_ENV=development
npx electron . --remote-debugging-port=%ELECTRON_DEBUG_PORT% --inspect=%ELECTRON_INSPECT_PORT%

:end
endlocal
