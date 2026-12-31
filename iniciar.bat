@echo off
title MI AGENDA 2027
cd /d "%~dp0"

echo.
echo   ============================================
echo            MI AGENDA 2027
echo   ============================================
echo.
echo   Arrancando servidor...
echo.

node server.js

if %errorlevel% neq 0 (
    echo.
    echo   ERROR: Node.js no esta instalado.
    echo   Descargalo de: https://nodejs.org
    echo.
    pause
)
