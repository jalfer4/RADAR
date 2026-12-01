@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title RADAR — Compilar y Ejecutar

cd /d "%~dp0"

echo ============================================================================
echo   RADAR — Real-time Asset Discovery, Alerting ^& Response
echo   Compilacion y arranque autonomo local
echo ============================================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] No se encontro Node.js en el PATH. Instala Node.js 20/22/24 LTS.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [1/4] Instalando dependencias del workspace...
    call npm.cmd install
    if errorlevel 1 (
        echo [ERROR] Fallo la instalacion de dependencias.
        pause
        exit /b 1
    )
) else (
    echo [1/4] Dependencias detectadas en node_modules.
)

echo [2/4] Compilando Frontend (React 19 + Vite)...
call npm.cmd --workspace=frontend run build
if errorlevel 1 (
    echo [ERROR] Fallo la compilacion del Frontend.
    pause
    exit /b 1
)

echo [3/4] Compilando Backend (Fastify + TypeScript)...
call npm.cmd --workspace=backend run build
if errorlevel 1 (
    echo [ERROR] Fallo la compilacion del Backend.
    pause
    exit /b 1
)

if not exist ".env" (
    if exist ".env.example" (
        copy /Y ".env.example" ".env" >nul
        echo [INFO] Se creo .env inicial desde .env.example (modo PGlite embebido).
    )
)

echo [4/4] Iniciando servidor RADAR en http://localhost:3080 ...
echo       Presiona Ctrl+C para detener el servidor.
echo.

start "" "http://localhost:3080"
node "backend\dist\Host\Api\server.js"

echo.
echo RADAR se detuvo.
pause
endlocal
