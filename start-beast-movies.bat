@echo off
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
  start "Beast Movies Server" /min node server.js
  echo Beast Movies is running at http://127.0.0.1:5173/
  echo Admin API is enabled because Node.js is running server.js.
  pause
  exit /b
)
echo Node.js was not found. Falling back to a static file server.
echo Public pages may load, but admin save/upload APIs will not work.
set "BUNDLED_PYTHON=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
if exist "%BUNDLED_PYTHON%" (
  start "Beast Movies Server" /min "%BUNDLED_PYTHON%" -m http.server 5173 --bind 127.0.0.1
) else (
  start "Beast Movies Server" /min py -m http.server 5173 --bind 127.0.0.1
)
echo Beast Movies is running at http://127.0.0.1:5173/
pause
