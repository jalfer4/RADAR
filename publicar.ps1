param(
    [switch]$SkipProdInstall
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$TargetDir = 'C:\publicar\RADAR'

Write-Host '======================================================================' -ForegroundColor Cyan
Write-Host '  RADAR — Publicacion Limpia Estandarizada (C:\publicar\RADAR)' -ForegroundColor Cyan
Write-Host '======================================================================' -ForegroundColor Cyan

Push-Location $RepoRoot
try {
    Write-Host '[1/5] Compilando Frontend (React 19 + Vite)...' -ForegroundColor Yellow
    & npm.cmd --workspace=frontend run build
    if ($LASTEXITCODE -ne 0) { throw 'Fallo la compilacion del Frontend.' }

    Write-Host '[2/5] Compilando Backend (Fastify + TypeScript)...' -ForegroundColor Yellow
    & npm.cmd --workspace=backend run build
    if ($LASTEXITCODE -ne 0) { throw 'Fallo la compilacion del Backend.' }

    Write-Host "[3/5] Limpiando directorio destino $TargetDir..." -ForegroundColor Yellow
    if (Test-Path $TargetDir) {
        Remove-Item -Path $TargetDir -Recurse -Force
    }
    New-Item -Path $TargetDir -ItemType Directory -Force | Out-Null
    New-Item -Path (Join-Path $TargetDir 'public') -ItemType Directory -Force | Out-Null
    New-Item -Path (Join-Path $TargetDir 'docs\manual-usuario') -ItemType Directory -Force | Out-Null

    Write-Host '[4/5] Copiando artefactos limpios (sin archivos *.bak* ni codigo dev)...' -ForegroundColor Yellow
    Copy-Item -Path (Join-Path $RepoRoot 'backend\dist') -Destination (Join-Path $TargetDir 'dist') -Recurse -Force
    Copy-Item -Path (Join-Path $RepoRoot 'frontend\dist\*') -Destination (Join-Path $TargetDir 'public') -Recurse -Force
    Get-ChildItem -Path (Join-Path $RepoRoot 'docs\manual-usuario') -Filter '*.md' |
        Where-Object { $_.Name -notlike '*.bak*' } |
        ForEach-Object {
            Copy-Item -Path $_.FullName -Destination (Join-Path $TargetDir 'docs\manual-usuario') -Force
        }
    Copy-Item -Path (Join-Path $RepoRoot '.env.example') -Destination (Join-Path $TargetDir '.env.example') -Force

    # Generar package.json limpio de produccion (solo runtime)
    $backendPkg = Get-Content -Path (Join-Path $RepoRoot 'backend\package.json') -Raw | ConvertFrom-Json
    $prodPkg = [ordered]@{
        name = 'radar-server'
        version = $backendPkg.version
        private = $true
        type = 'module'
        scripts = [ordered]@{
            start = 'node dist/Host/Api/server.js'
            worker = 'node dist/Host/Workers/workerRunner.js'
        }
        dependencies = $backendPkg.dependencies
    }
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText(
        (Join-Path $TargetDir 'package.json'),
        ($prodPkg | ConvertTo-Json -Depth 10),
        $utf8NoBom
    )

    # Crear lanzador autonomo dentro de C:\publicar\RADAR
    $launcher = @"
@echo off
setlocal
chcp 65001 >nul
title RADAR — Servidor Autonomo
cd /d "%~dp0"
if not exist "node_modules" (
    echo Instalando dependencias de produccion...
    call npm.cmd install --omit=dev
    if errorlevel 1 exit /b 1
)
if not exist ".env" (
    if exist ".env.example" copy /Y ".env.example" ".env" >nul
)
set NODE_ENV=production
echo Iniciando RADAR en http://localhost:3080 ...
node dist\Host\Api\server.js
pause
endlocal
"@
    [System.IO.File]::WriteAllText(
        (Join-Path $TargetDir 'iniciar-radar-produccion.bat'),
        $launcher,
        $utf8NoBom
    )

    # Limpieza defensiva de cualquier archivo .bak*
    Get-ChildItem -Path $TargetDir -Recurse -Filter '*.bak*' | Remove-Item -Force -ErrorAction SilentlyContinue

    if (-not $SkipProdInstall) {
        Write-Host '[5/5] Instalando dependencias de produccion en C:\publicar\RADAR...' -ForegroundColor Yellow
        Push-Location $TargetDir
        try {
            & npm.cmd install --omit=dev --no-audit --no-fund
            if ($LASTEXITCODE -ne 0) { throw 'Fallo npm install --omit=dev en destino.' }
        } finally {
            Pop-Location
        }
    } else {
        Write-Host '[5/5] Omitiendo npm install en destino (-SkipProdInstall).' -ForegroundColor Gray
    }

    Write-Host ''
    Write-Host "OK! Paquete autonomo publicado limpiamente en $TargetDir" -ForegroundColor Green
} finally {
    Pop-Location
}
