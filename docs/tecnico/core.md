# Módulo: RADAR Core (Etapa 1)

## 1. Propósito y Responsabilidades
**RADAR Core** provee los cimientos autónomos, multi-tenant y marca blanca de toda la plataforma:
- Instalación autónoma vía **First-Run Setup Wizard** (`/setup`).
- Autenticación Zero Trust (**JWT 15 min en memoria** + **Refresh Token rotativo en cookie `HttpOnly`** con detección de reuso).
- Gestión Multi-Tenant, **Marca Blanca en vivo**, Licenciamiento por Módulos (Feature Flags) y RBAC granular.
- Inventario universal **`Site` → `Asset` → `AssetLinks`** (`ConnectedTo`, `PoweredBy`, `UplinkVia`, `HostedOn`).
- **Motor de Correlación de Causa Raíz (RCA)** y emisión en tiempo real vía **Socket.IO** (`tenant:{TenantId}`).
- Buscador Global (`Ctrl+K`), **Auditoría Inmutable** (`audit_logs`) y **Centro de Ayuda (`/ayuda`)** filtrado por licencia.

Quedan fuera de `Core` las integraciones específicas de fabricantes (WiFi/Meraki, FTTH/OLTs, Switches SNMP, Radios, UPS, Cámaras), que se enchufan en `backend/src/Modules/<Modulo>` a partir de la Etapa 2+.

## 2. Permisos RBAC y Licencia
- Código de licencia requerido: `core` *(siempre habilitado)*.
- Permisos registrados en `BuildingBlocks/SharedKernel/types.ts`:
  - `core.dashboard.read`
  - `core.sites.read`, `core.sites.write`
  - `core.assets.read`, `core.assets.write`
  - `core.links.read`, `core.links.write`
  - `core.alerts.read`, `core.alerts.manage`
  - `core.search.read`, `core.help.read`
  - `admin.branding.write`, `admin.licenses.write`, `admin.users.read`, `admin.users.write`, `admin.roles.write`, `admin.audit.read`, `admin.apikeys.write`, `admin.tenants.manage`

## 3. Modelo de Datos y Tablas (PostgreSQL 16+ / PGlite)
Esquema definido en `backend/src/BuildingBlocks/Persistence/schema.ts` y DDL idempotente en `migrate.ts`:
- `tenants` (identidad comercial, colores, logos, idioma, zona horaria).
- `tenant_licenses` (`tenant_id`, `module_code`, `is_enabled`, `max_assets`, `expires_at`).
- `roles` (`tenant_id`, `name`, `permissions` JSONB).
- `users` (`tenant_id`, `role_id`, `password_hash` scrypt, bloqueo anti fuerza bruta `failed_login_attempts`/`locked_until`, soporte `totp_secret_encrypted`).
- `refresh_tokens` (`family_id`, `token_hash` SHA-256, `revoked_at`, `replaced_by_token_id`).
- `sites` (`tenant_id`, `code`, `name`, coordenadas, tipo de nodo).
- `assets` (`tenant_id`, `site_id`, `asset_type`, `name`, `host_or_ip`, `operational_status`, `tags`, `metadata`).
- `asset_links` (`tenant_id`, `source_asset_id`, `target_asset_id`, `link_type`, `source_port`, `target_port`).
- `alerts` (`tenant_id`, `site_id`, `asset_id`, `root_cause_alert_id`, `severity`, `status`, `affected_count`).
- `audit_logs` (Append-Only: `tenant_id`, `user_id`, `username`, `ip_origin`, `module`, `action`, `entity_id`, `previous_state`, `new_state`, `result`).
- `api_keys` (`tenant_id`, `name`, `key_prefix`, `key_hash` SHA-256, `scopes`).

## 4. Endpoints REST y Eventos Socket.IO

| Método | Ruta | Permiso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Público | Estado del servicio y driver de DB (`postgres` o `pglite`) |
| `GET/POST` | `/api/v1/setup/status`, `/initialize` | Público (solo 1ra vez) | Asistente inicial autónomo |
| `POST` | `/api/v1/auth/login`, `/refresh`, `/logout` | Público / Cookie | Autenticación Zero Trust + rotación de sesión |
| `GET` | `/api/v1/public/branding` | Público | Marca blanca para pantalla de login |
| `PUT` | `/api/v1/tenant/branding` | `admin.branding.write` | Actualiza marca blanca en vivo |
| `GET` | `/api/v1/dashboard/summary` | `core.dashboard.read` | KPIs, salud de nodos y alertas RCA |
| `GET/POST/PUT/DELETE` | `/api/v1/sites` | `core.sites.*` | ABM de Sitios / Nodos |
| `GET/POST/PATCH/DELETE` | `/api/v1/assets`, `/:id/status` | `core.assets.*` | Activos base + disparo de motor RCA |
| `GET/POST/DELETE` | `/api/v1/topology/graph`, `/api/v1/asset-links` | `core.links.*` | Grafo universal `AssetLinks` |
| `GET/POST` | `/api/v1/alerts`, `/:id/acknowledge`, `/:id/resolve` | `core.alerts.*` | Alertas agrupadas por causa raíz |
| `GET` | `/api/v1/search?q=` | `core.search.read` | Buscador global multi-entidad |
| `GET/POST/PUT` | `/api/v1/admin/*` | `admin.*` | Usuarios, Roles, Licencias, API Keys y `audit-logs` |
| `GET` | `/api/v1/help/manuals`, `/:id` | `core.help.read` | Manuales filtrados por licencia |

**Eventos Socket.IO** (room aislado `tenant:{TenantId}`, autenticado por JWT en handshake):
- `alert:created`, `alert:updated`, `asset:statusChanged`, `topology:changed`.

## 5. Despliegue Autónomo y Publicación
- **Ejecución local 1-click:** `iniciar-radar.bat` (compila Frontend + Backend y levanta en `http://localhost:3080`).
- **Publicación limpia obligatoria:** `compilar-y-publicar.bat` o `publicar.ps1` → limpia y genera paquete autónomo completo en `C:\publicar\RADAR\`.
- **Docker:** `docker-compose.yml` (RADAR + PostgreSQL 16).
- **Base de datos dual:** Si `DATABASE_URL=postgres://...` está definido usa PostgreSQL externo (`pg`); si está vacío inicia automáticamente **PGlite** en `./data/radar-db`.

## 6. Seguridad y Auditoría
- Contraseñas hasheadas con `node:crypto` (`scrypt`) + `timingSafeEqual`.
- Credenciales futuras cifradas con **AES-256-GCM** (`BuildingBlocks/Security/crypto.ts`).
- Sanitizador regex anti Command Injection (`BuildingBlocks/Security/sanitizer.ts`).
- Headers OWASP con `@fastify/helmet`, CORS por lista blanca, Rate Limiting en login y API.
- Pino redacta automáticamente `password`, `token`, `secret`, `apiKey`, `authorization`, `cookie`.
- Todas las mutaciones escriben una entrada inmutable en `audit_logs`.

## 7. Solución de Problemas (Troubleshooting)
- **Error de puerto ocupado (`EADDRINUSE`):** Cambiar `PORT=3081` en `.env`.
- **Reinicio de instalación de prueba (modo PGlite):** Detener RADAR y eliminar la carpeta `data/radar-db` para volver a ejecutar el Asistente de Instalación Inicial.
- **Error CORS en desarrollo:** Verificar que el origen esté incluido en `CORS_ORIGINS` en `.env`.
