# RADAR — Real-time Asset Discovery, Alerting & Response

> **Red Automatizada de Diagnóstico, Alertas y Respuesta**  
> Plataforma comercial **Multi-Tenant, Marca Blanca, 100% Autónoma y Modular** para la gestión, monitoreo y operación en tiempo real de redes de telecomunicaciones e infraestructura crítica.

---

## Visión del Producto

**RADAR** reemplaza arquitecturas legadas monolíticas por una consola unificada moderna pensada tanto para venta **SaaS Multi-Tenant** como para despliegues **On-Premise Marca Blanca** en ISPs, cooperativas, gobiernos y empresas, instalable fácilmente en cualquier VPS, servidor Linux/Windows, hosting Node.js o contenedor Docker.

### Capacidades Modulares (Activables por Licencia)
- **RADAR Core:** Multi-Tenant, Marca Blanca, Setup Wizard, Sitios/Nodos, Modelo `Asset` + `AssetLinks` (Topología y Causa Raíz), RBAC Granular, Dashboard en vivo (Socket.IO), Buscador Global, Auditoría Inmutable, API Pública/Webhooks y Centro de Ayuda integrado.
- **WiFi & Cloud APs:** Cisco Meraki Cloud API, Aruba, UniFi, Cambium y mapas GeoWiFi.
- **FTTH / OLT Multimarca:** Huawei, Nokia, ZTE, Furukawa, Zhone, VSOL, FiberHome — telemetría óptica, aprovisionamiento, reemplazos y Auditoría de Discrepancias (Físico vs Comercial).
- **Switching & Topología:** Cisco, MikroTik, Huawei, Aruba, Ubiquiti — monitoreo SNMP, descubrimiento CDP/LLDP/ARP, detección de flapping/errores y RMA Swap.
- **Radios & Backhaul Inalámbrico:** Ubiquiti AirFiber/AirMax, MikroTik, Mimosa, Cambium, Huawei RTN, Ceragon — señal, modulación, capacidad y enlaces entre Nodos.
- **Portales Cautivos & Acceso:** RADIUS, DNS, sesiones activas, políticas y bloqueos.
- **Energía & Infraestructura:** UPS SNMP, bancos de baterías, autonomía y cortes de red eléctrica.
- **Cámaras IP & Periféricos IoT:** Disponibilidad ICMP/HTTP/RTSP/ONVIF estrictamente separada del inventario de Switching.
- **Planta Externa / GIS & Unifilar:** Fibras, Pelos, ODF, Cajas/Botellas, Fusiones y capas KML/GeoJSON.
- **Reportes & BI:** Exportaciones programadas Excel/PDF y plantillas regulatorias configurables.

---

## Stack Tecnológico

| Capa | Tecnología |
| :--- | :--- |
| **Runtime & Lenguaje** | Node.js 22/24 LTS + TypeScript 5 (estricto Full-Stack) |
| **Backend** | Fastify + Zod + OpenAPI/Swagger — Monolito Modular (Clean Architecture + Vertical Slices) |
| **Tiempo Real** | Socket.IO (WebSockets autenticados con JWT, rooms aislados `tenant:{TenantId}`) |
| **Base de Datos Nativa** | PostgreSQL 16+ con Drizzle ORM *(+ modo **PGlite** embebido opcional para despliegue autónomo 1-click sin motor externo)* |
| **Workers / Polling** | Workers desacoplados en Node.js con cola sobre PostgreSQL (sin exigir Redis) + políticas de resiliencia (Circuit Breaker, Retry, Timeouts) |
| **Frontend** | React 19 + TypeScript + Vite + TailwindCSS + `shadcn/ui` + TanStack Query + TanStack Table |
| **Mapas** | MapLibre GL / Leaflet |
| **Testing & Calidad** | Vitest + Tests de aislamiento arquitectónico y seguridad |
| **Despliegue** | Paquete autónomo único en `C:\publicar\RADAR\` (Node.js / PM2 / Servicio Windows / `systemd` / Docker Compose) |

---

## Documentación del Proyecto

- [PROMPT_MAESTRO.md](PROMPT_MAESTRO.md) — Prompt arquitectónico completo para el desarrollo asistido por agentes.
- [.agents/AGENTS.md](.agents/AGENTS.md) — Reglas obligatorias de ingeniería, backups, publicación, seguridad y manuales.
- [docs/arquitectura/](docs/arquitectura/) — Arquitectura modular, multi-tenancy, seguridad Zero Trust, SDK de drivers y roadmap.
- [docs/tecnico/](docs/tecnico/) — Documentación técnica por módulo.
- [docs/manual-usuario/00-indice-general.md](docs/manual-usuario/00-indice-general.md) — Manuales de usuario final para operadores y técnicos.
- [docs/CHANGELOG.md](docs/CHANGELOG.md) — Registro cronológico de versiones y cambios.
