@echo off
setlocal
cd /d "%~dp0"
if not exist "src-tauri\target\release\cotidie.exe" (
  if not exist "node_modules\.bin\tauri.cmd" call npm.cmd ci
  if errorlevel 1 goto failed
  call npm.cmd run build:desktop
  if errorlevel 1 goto failed
)
start "" "%~dp0src-tauri\target\release\cotidie.exe"
exit /b 0
:failed
echo Build failed. See docs\DEVELOPMENT.md for prerequisites.
pause
exit /b 1
