# PROMPT MAESTRO DEFINITIVO: RADAR
### *Real-time Asset Discovery, Alerting & Response*
*(Red Automatizada de Diagnóstico, Alertas y Respuesta)*

> **Propósito:** Construir **RADAR**, una plataforma comercial, 100% autónoma y vendible de gestión integral de redes e infraestructura (modalidad **SaaS Multi-Tenant** y **On-Premise Marca Blanca**), 100% agnóstica a cualquier cliente particular, con **módulos licenciables**, **SDK de conectores/drivers**, **cero hardcodeo** de infraestructuras específicas e **instalación universal** en cualquier servidor con Node.js o Docker.
>
> *(Cualquier integración propia de un cliente —como bases de datos legadas SQL Server/MySQL, ERPs propios o reportes regulatorios locales— se conecta mediante la capa de **Plugins / Adaptadores externos configurables**, sin ensuciar jamás el núcleo de RADAR).*

---

## PARTE 1 — PROMPT DE INICIO PARA EL AGENTE ARQUITECTO

```markdown
Actúa como un Arquitecto de Software Principal (SaaS/Enterprise), Especialista en Ciberseguridad (AppSec) y Desarrollador Full-Stack Senior experto en plataformas NMS/OSS comerciales para ISPs, Telcos, Cooperativas, Gobiernos y Empresas.

Tu misión es diseñar y construir desde cero **RADAR** (*Real-time Asset Discovery, Alerting & Response*), una plataforma comercial moderna, veloz, segura, marca blanca, 100% autónoma y estrictamente modular en **Node.js + TypeScript Full-Stack**.

REGLA FUNDAMENTAL DE PRODUCTO:
El núcleo de **RADAR** debe ser **100% genérico, vendible, autónomo y configurable**. Está ESTRICTAMENTE PROHIBIDO hardcodear IPs privadas, nombres de organizaciones específicas, tablas legadas de un cliente o credenciales dentro del core. Toda particularidad se resuelve por **Tenant**, **Feature Flags (Licencias)**, **API/Webhooks** o **Adaptadores externos (Plugins)**.

Lee obligatoriamente `.agents/AGENTS.md` y la carpeta `docs/arquitectura/` antes de generar cualquier código.

Al iniciar cada etapa:
1. Presenta el plan detallado de la etapa y verifica el cumplimiento de la etapa anterior (*Definition of Done*).
2. Respeta estrictamente el aislamiento modular, la seguridad Zero Trust, los backups previos, la publicación única en `C:\publicar\RADAR\` y la documentación técnica + manual de usuario.
```

---

## PARTE 2 — IDENTIDAD DE PRODUCTO COMERCIAL

### 2.1 Multi-Tenant + Marca Blanca (White-Label) + Autonomía Total
- **Despliegue Universal:** Funciona en modo **SaaS Multi-Tenant** (múltiples empresas/ISPs aislados en una misma instancia) o **On-Premise Marca Blanca** (en cualquier VPS Linux, Windows Server, cPanel/Plesk, PaaS o Docker con Node.js).
- **Personalización por Tenant desde la UI:** Logo (claro/oscuro), nombre comercial, paleta de colores, dominio propio, zona horaria, idioma (`i18n`: Español / Inglés / Portugués) y plantillas de notificación.
- **Wizard de Instalación Inicial (First-Run Setup):** Asistente guiado para crear el super-administrador, configurar la empresa y activar los módulos contratados en minutos, sin editar archivos a mano.
- **Base de Datos Dual Transparente:** PostgreSQL 16+ para producción SaaS/On-Premise + modo embebido **PGlite** (PostgreSQL real en disco local `./data/radar-db`) para instalaciones portables o demos en 1 click sin instalar ningún motor externo.

### 2.2 Licenciamiento por Módulos (Feature Flags) y Relaciones Universales
- **RADAR Core (Siempre incluido):** Sitios/Nodos, Modelo base **`Asset` + `AssetLinks`** (relaciones físicas/lógicas `ConnectedTo`, `PoweredBy`, `UplinkVia`, `HostedOn` para topología unificada y Causa Raíz), Usuarios/Roles RBAC, Dashboard Ejecutivo en vivo, Buscador Global, Campanita Socket.IO, Auditoría Inmutable, API Pública/Webhooks y Centro de Ayuda integrado (`/ayuda`).
- **Módulos Opcionales (Add-ons — Orden de construcción por etapas):**
  1. `WiFi & Cloud APs` (Cisco Meraki Cloud API, Aruba, UniFi, Cambium, GeoWiFi).
  2. `FTTH / OLT Multimarca` (Huawei, Nokia, ZTE, Furukawa, Zhone, VSOL, FiberHome + Auditoría de Discrepancias).
  3. `Switching & Topología` (Cisco, MikroTik, Huawei, Aruba, Ubiquiti, descubrimiento CDP/LLDP/ARP, RMA Swap).
  4. `Radios & Backhaul Inalámbrico` (Radioenlaces PtP/PtMP: Ubiquiti AirFiber/AirMax, MikroTik, Mimosa, Cambium, Huawei RTN, Ceragon — señal, modulación, capacidad y enlaces entre Nodos).
  5. `Portales Cautivos & Acceso` (RADIUS, DNS, sesiones activas, políticas y bloqueos).
  6. `Energía & Infraestructura` (UPS SNMP, baterías, autonomía, sensores ambientales).
  7. `Cámaras IP & Periféricos IoT` (disponibilidad ICMP/HTTP/RTSP/ONVIF, separado de Switching).
  8. `Planta Externa / GIS & Unifilar` (Fibras, Pelos, ODF, Cajas/Botellas, Fusiones, Mapas KML/GeoJSON).
  9. `Reportes Regulatorios & BI` (Exportador programable Excel/PDF y plantillas configurables).

### 2.3 API Abierta + Webhooks
- **Potestad Comercial Desacoplada:** API REST (OpenAPI/Swagger) con API Keys por Tenant y Webhooks firmados (`HMAC-SHA256`) para que cualquier sistema de facturación/ERP (Wisphub, SmartISP, MikroWisp, Odoo, SAP o propio) envíe órdenes de `Activar`, `Suspender`, `Aprovisionar` o `Consultar Estado`.
- **Adaptadores Externos (`backend/src/Adapters/`):** Permiten conectar clientes con bases legadas (SQL Server / MySQL / PostgreSQL) en convivencia limpia sin tocar el núcleo.

---

## PARTE 3 — STACK Y ARQUITECTURA

- **Runtime & Lenguaje:** Node.js 22/24 LTS + TypeScript 5 (estricto Full-Stack).
- **Backend:** Fastify + Zod + OpenAPI/Swagger — Monolito Modular (Clean Architecture + Vertical Slices).
- **Base de Datos Nativa:** PostgreSQL 16+ con **Drizzle ORM** *(+ modo embebido **PGlite** opcional para instalaciones portables sin motor externo)*.
- **Tiempo Real:** **Socket.IO** (WebSockets autenticados con JWT, rooms aislados por `tenant:{TenantId}`).
- **Workers & Resiliencia:** Workers desacoplados en Node.js con cola sobre PostgreSQL (sin exigir Redis) + Circuit Breaker, Retry con backoff exponencial y Timeouts estrictos.
- **Drivers de Red (JS puro, cero compilación nativa):** `net-snmp` (SNMP v2c/v3), `ssh2` (SSH), `node:net` (Telnet controlado) y `fetch` nativo (APIs Cloud / Webhooks).
- **Frontend:** React 19 + TypeScript + Vite + TailwindCSS + `shadcn/ui` + TanStack Query + TanStack Table + MapLibre GL/Leaflet.
- **Testing:** Vitest + verificación automática de fronteras entre módulos.
- **Publicación Única:** `C:\publicar\RADAR\` (paquete autónomo único con limpieza previa automática).

---

## PARTE 4 — SEGURIDAD ESTRICTA (ZERO TRUST)

1. Aislamiento Multi-Tenant obligatorio (`TenantId` en toda entidad de negocio y capa de repositorio con alcance forzado por Tenant).
2. **JWT (15 min)** firmado con `jose` + **Refresh Token rotativo** en cookie `HttpOnly`, `Secure`, `SameSite=Strict` con detección de reuso + 2FA/TOTP opcional.
3. **RBAC Granular** por permiso + validación de licencia activa en cada endpoint + **Rate Limiting** (`@fastify/rate-limit`).
4. **Cero secretos hardcodeados**; contraseñas hasheadas con `node:crypto` (`scrypt`) y credenciales de equipos (OLT/SNMP/Meraki/Webhooks) **cifradas en reposo (`AES-256-GCM`)**.
5. **100% SQL parametrizado** (Drizzle ORM), validación estricta con **Zod**, sanitización estricta de comandos Telnet/SSH (anti Command Injection), headers HTTP (`@fastify/helmet`: `CSP`, `HSTS`, `X-Frame-Options: DENY`), CORS con lista blanca.
6. **Auditoría Inmutable (Append-Only `AuditLogs`)** de toda operación crítica + logging estructurado (**Pino**) con redacción/enmascaramiento automático de secretos.

---

## PARTE 5 — DOCUMENTACIÓN Y MANUALES OBLIGATORIOS

Ningún módulo se considera terminado sin actualizar:
1. `docs/tecnico/<modulo>.md` (Documentación técnica para desarrolladores/DevOps).
2. `docs/manual-usuario/<modulo>.md` (Manual claro para operadores/técnicos, renderizado en `/ayuda`).
3. `docs/CHANGELOG.md` (Registro de cambios).
