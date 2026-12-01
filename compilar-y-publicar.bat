@echo off
setlocal
chcp 65001 >nul
title RADAR — Compilar y Publicar en C:\publicar\RADAR

cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0publicar.ps1"
if errorlevel 1 (
    echo.
    echo [ERROR] La publicacion fallo. Revisa los mensajes anteriores.
    pause
    exit /b 1
)

echo.
echo Publicacion completada correctamente en C:\publicar\RADAR
pause
endlocal
