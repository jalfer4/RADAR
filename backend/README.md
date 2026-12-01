# RADAR Backend (Node.js 22/24 LTS + TypeScript + Fastify Modular Monolith)

Estructura modular a construir por etapas:
- `src/BuildingBlocks/`: `SharedKernel`, `Security` (JWT `jose`, `scrypt`, `AES-256-GCM`, RBAC/Licencias, sanitizador anti-injection), `MultiTenancy`, `Persistence` (Drizzle ORM + PostgreSQL 16+ / PGlite embebido), `Drivers` (`IOltDriver`, `ISwitchDriver`, `IWifiCloudDriver`, `IRadioLinkDriver`, `IUpsDriver`, `ICameraProbeDriver`, `IPortalDriver`).
- `src/Modules/`: `Core` (`Site`, `Asset`, `AssetLinks`, Motor RCA, Setup Wizard, Auth/RBAC, Branding, Licencias, Alertas, Auditoría, Centro de Ayuda), `Wifi`, `Ftth`, `Switching`, `Radios`, `Portals`, `Ups`, `Cameras`, `ExternalPlant`, `Integrations`.
- `src/Adapters/`: `ExternalDbSync` (adaptadores externos opcionales para convivencia con bases legadas).
- `src/Host/`: `Api` (Fastify REST + Swagger + Socket.IO + hosting del SPA compilado) y `Workers` (colectores y tareas en segundo plano).
- `src/Tests/`: tests de arquitectura modular, aislamiento Multi-Tenant, seguridad y motor RCA con **Vitest**.
