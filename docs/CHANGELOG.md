# Changelog — RADAR

Todos los cambios relevantes de **RADAR** se registran en este archivo siguiendo [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [Semantic Versioning](https://semver.org/).

## [0.1.2-alpha] - 2026-12-01
### Cambiado
- **Estandarización de Stack Full-Stack Portable y Autónomo:** Actualización de la arquitectura oficial de RADAR a **Node.js 22/24 LTS + TypeScript 5 + Fastify + Drizzle ORM + Socket.IO + React 19 + Vite** para garantizar despliegue universal en cualquier VPS, hosting Node.js, servidor Linux/Windows o Docker con bajo consumo de recursos.
- **Base de Datos Dual Transparente:** **PostgreSQL 16+** como motor nativo de producción con soporte opcional embebido **PGlite** (PostgreSQL real en disco local) para despliegues portables/demo 1-click sin dependencias externas.
- Actualización de `README.md`, `PROMPT_MAESTRO.md`, `.gitignore`, `docs/arquitectura/*`, `docs/tecnico/README.md`, `backend/README.md` y `frontend/README.md` (con backups previos `.bak_*` en todos los archivos modificados).

## [0.1.1-alpha] - 2026-12-01
### Agregado / Actualizado
- Incorporación del **Modelo Unificado de Activos y Relaciones (`Site` → `Asset` → `AssetLinks`)** en Core para topología transversal y correlación de Causa Raíz (RCA) entre todos los módulos sin acoplamiento en código.
- Incorporación formal del módulo **Radios (Radioenlaces PtP/PtMP)** y del contrato `IRadioLinkDriver`.
- Actualización del orden oficial de construcción por etapas en `AGENTS.md`, `PROMPT_MAESTRO.md` y `docs/arquitectura/05-roadmap-fases.md` (1. Diseño UX/UI + Core → 2. WiFi → 3. FTTH → 4. Switches → 5. Radios → 6. Portales, UPS, Cámaras, Planta Externa GIS y Reportes).

## [0.1.0-alpha] - 2026-12-01
### Agregado
- Inicialización del proyecto **RADAR** (*Real-time Asset Discovery, Alerting & Response*) en `C:\desarrollo\RADAR`.
- Creación de `.agents/AGENTS.md` con reglas obligatorias de producto genérico, backups, UTF-8 sin BOM, publicación única (`C:\publicar\RADAR\`), integridad de inventario, potestad comercial exclusiva, seguridad Zero Trust y documentación/manuales obligatorios.
- Creación de `PROMPT_MAESTRO.md` y documentación arquitectónica base (`docs/arquitectura/`).
- Creación de plantillas base de documentación técnica (`docs/tecnico/`) y estructura de manuales de usuario (`docs/manual-usuario/`).
- Esqueleto completo de carpetas para Backend y Frontend.
