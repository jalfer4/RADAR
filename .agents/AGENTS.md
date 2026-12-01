# Custom Rules for RADAR Platform
*Real-time Asset Discovery, Alerting & Response*

## 1. Obligatorio: Producto Genérico y Vendible (Cero Hardcodeo de Clientes)
- **PROHIBIDO** hardcodear IPs privadas, nombres de organizaciones específicas, nombres de tablas legadas de un cliente o credenciales en el núcleo de RADAR.
- Toda particularidad de un cliente (branding, licencias, integraciones externas, adaptadores de migración) debe vivir en configuración por `Tenant` o en la capa externa `backend/src/Adapters/`.

## 2. Obligatorio: Copia de Seguridad (Backups) antes de Modificar
- **SIEMPRE** se debe crear una copia de seguridad (`.bak_YYYYMMDD_HHMMSS`) de cualquier archivo existente antes de modificarlo o sobrescribirlo.
- Nunca modificar archivos existentes directamente sin asegurar un backup previo.
- Los archivos `*.bak*` deben permanecer excluidos en `.gitignore`, en Docker y en cualquier script de publicación.

## 3. Obligatorio: Codificación Limpia (UTF-8 sin BOM)
- Todo archivo de código fuente y documentación (`.cs`, `.ts`, `.tsx`, `.json`, `.sql`, `.md`, `.yml`) debe guardarse estrictamente en **UTF-8 sin BOM**.
- **PROHIBIDO** reescribir código fuente con comandos de PowerShell que corrompan caracteres especiales/tildes o introduzcan BOM.

## 4. Obligatorio: Directorio Único y Estandarizado de Publicación
- **ESTRICTAMENTE OBLIGATORIO**: Toda compilación, empaquetado o archivo listo para subir a producción **SIEMPRE debe publicarse en `C:\publicar\RADAR\`** (limpiando la carpeta destino antes de cada nueva publicación para que nunca queden remanentes obsoletos).
- **PROHIBIDO** crear carpetas de publicación dispersas o inventadas dentro del repositorio (`ListoParaSubir`, `publicar`, `dist_prod`, `output`, carpetas temporales, etc.).

## 5. Obligatorio: Modelo Unificado de Activos, Relaciones (`AssetLinks`) y Potestad Comercial
- **ADN Común en Core (`Site` → `Asset` → `AssetLinks`):**
  - Todo equipo gestionado por cualquier módulo (WiFi/Meraki, FTTH/OLT, Switch, Radioenlace, UPS, Cámara, Portal) **DEBE** registrarse como un `Asset` base en `Radar.Modules.Core` (`AssetId`, `TenantId`, `SiteId`, `AssetType`, `Name`, `HostOrIp`, `OperationalStatus`, `LastSeenUtc`).
  - Cada módulo almacena únicamente los atributos técnicos específicos de su tecnología vinculados por `AssetId` (nunca duplica datos generales de sitio/estado).
  - Las relaciones físicas o lógicas entre módulos distintos (por ejemplo: *AP WiFi conectado a Puerto de Switch*, *OLT/Switch/Radio alimentado por UPS*, *Nodo enlazado vía Radioenlace o Fibra Unifilar*) **SIEMPRE** se modelan mediante la tabla universal `AssetLinks` en Core (`SourceAssetId`, `TargetAssetId`, `LinkType`: `ConnectedTo` | `PoweredBy` | `UplinkVia` | `HostedOn`, `PortOrDetail`) para habilitar topología unificada y **correlación de Causa Raíz (RCA)** sin acoplar módulos en el código.
- **Separación Estricta de Activos:** Antenas WiFi, APs Meraki, radioenlaces, teléfonos VoIP, terminales y cámaras IP **NUNCA** se insertan en tablas de Switches; deben registrarse en `ConnectedDevices` o en su módulo dedicado, y vincularse al Switch únicamente mediante `AssetLinks`.
- **Paridad en Adaptadores Externos:** Si un adaptador externo sincroniza sistemas legados con tablas espejo (por ejemplo `Switch` ↔ `PanicDb`), debe garantizar paridad estricta en ambas tablas sin crear tablas paralelas no autorizadas.
- **Potestad Comercial Exclusiva:** Los colectores de telemetría (SNMP / Telnet / SSH / APIs Cloud) son estrictamente de **SOLO LECTURA** sobre el estado comercial del cliente. Solo un operador autorizado desde RADAR o una orden autenticada vía API comercial (REST/Webhook) puede disparar activaciones o suspensiones.
- **Colectores Inteligentes:** Distinguir siempre el estado operativo real de causas históricas de caída (ej. `Last DownCause` en OLTs Huawei) y aplicar corte automático de reintentos ante equipos inexistentes ("fantasmas") para evitar bucles infinitos.

## 6. Obligatorio: Orden de Construcción por Etapas (1 Módulo Cerrado antes de Abrir el Siguiente)
- El desarrollo sigue estrictamente la secuencia aprobada en `docs/arquitectura/05-roadmap-fases.md`:
  1. **Etapa 1:** Diseño UX/UI + RADAR Core (Auth, Multi-Tenant, Sitios, `Asset` + `AssetLinks`, Buscador Global, Alertas live, `/ayuda`).
  2. **Etapa 2:** Módulo **WiFi** (Antenas, Aruba, Cisco Meraki, GeoWiFi).
  3. **Etapa 3:** Módulo **FTTH** (OLTs multimarca, ONUs, Auditoría de Discrepancias, API comercial).
  4. **Etapa 4:** Módulo **Switches** (SNMP, puertos, topología CDP/LLDP, RMA Swap + vinculación automática vía `AssetLinks`).
  5. **Etapa 5:** Módulo **Radios** (Radioenlaces PtP/PtMP, señal, modulación, capacidad, enlaces entre Nodos).
  6. **Etapa 6+:** **Portales Cautivos**, **UPS/Energía**, **Cámaras IP**, **Planta Externa (Unifilar/GIS)** y **Reportes**.
- No abrir una nueva etapa hasta que la anterior cumpla su *Definition of Done* (Backend + Frontend + Permisos + Auditoría + Doc Técnica + Manual de Usuario + Compilación limpia en `C:\publicar\RADAR\`).

## 7. Obligatorio: Seguridad Estricta (Zero Trust)
- Aislamiento multi-tenant obligatorio (`TenantId` + Global Query Filters).
- Autorización explícita por permiso (`RBAC`) y validación de licencia activa en cada endpoint.
- **PROHIBIDO** hardcodear contraseñas, API Keys, comunidades SNMP o cadenas de conexión en código fuente.
- Credenciales de equipos almacenadas **cifradas en reposo (AES-256-GCM / Data Protection)** y enmascaradas en logs.
- **100% SQL parametrizado** y sanitización estricta por regex de todo parámetro enviado a sesiones Telnet/SSH.
- Toda acción operativa o de administración debe registrar una entrada inmutable en `AuditLogs`.

## 8. Obligatorio: Documentación Técnica y Manual de Usuario por Módulo
- **NINGÚN módulo, pantalla o funcionalidad se considera terminado** hasta crear y actualizar:
  1. **Documentación Técnica** en `docs/tecnico/<modulo>.md` (arquitectura, endpoints, esquema DB, drivers y troubleshooting).
  2. **Manual de Usuario Final** en `docs/manual-usuario/<modulo>.md` (en español claro y práctico para operadores/técnicos, sin jerga de programación, listo para mostrarse en el Centro de Ayuda `/ayuda` filtrado según los módulos contratados).
  3. **Registro de Cambios** en `docs/CHANGELOG.md`.
