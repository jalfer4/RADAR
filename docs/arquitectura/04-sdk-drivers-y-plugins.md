# 04 — SDK de Drivers y Capa de Adaptadores Externos (Plugins)

Para soportar docenas de fabricantes y protocolos sin ensuciar la lógica de negocio y manteniendo instalación portable en cualquier servidor Node.js, RADAR separa completamente el **cómo se habla con un equipo** del **qué muestra la aplicación**.

---

## 1. Contratos de Drivers (`backend/src/BuildingBlocks/Drivers`)

Todos los drivers se implementan en **TypeScript / JavaScript puro** (cero dependencias nativas C++ problemáticas al instalar en Windows o Linux):

| Interfaz | Protocolo / Librería | Fabricantes / Equipos Soportados |
| :--- | :--- | :--- |
| `IOltDriver` | Telnet (`node:net`) / SSH (`ssh2`) / SNMP (`net-snmp`) | Huawei (MA5608T/MA5800), Nokia (7360/7362 ISAM), ZTE, Furukawa, Zhone/DZS, VSOL, FiberHome |
| `ISwitchDriver` | SNMP v2c/v3 (`net-snmp`) + SSH (`ssh2`) | Cisco (Catalyst/Nexus), MikroTik, Huawei, Aruba/HP, Ubiquiti |
| `IWifiCloudDriver` | REST API Cloud (`fetch` nativo) | Cisco Meraki Dashboard API, Ubiquiti UniFi, Aruba Central |
| `IRadioLinkDriver` | SNMP / REST / SSH | Ubiquiti (AirFiber/AirMax/LTU), MikroTik, Mimosa, Cambium, Huawei RTN, Ceragon (RSSI, SNR, modulación, throughput, estado de enlace) |
| `IUpsDriver` | SNMP (RFC 1628 + MIBs) | APC, Eaton, Riello, Liebert/Vertiv |
| `ICameraProbeDriver` | ICMP / HTTP / RTSP / ONVIF | Hikvision, Dahua, Axis, genéricas ONVIF |
| `IPortalDriver` | RADIUS / REST / DNS | Portales cautivos, servidores DHCP y DNS |

### Reglas Obligatorias para Todos los Drivers
1. **Timeouts y Cancelación:** Toda operación de red recibe `AbortSignal` y aplica timeouts explícitos (conexión, lectura y comando).
2. **Higiene de Sesión Telnet/SSH:** Siempre volver al prompt raíz (`quit` / `exit`) al finalizar cada operación para evitar bloqueos de sub-interfaz en lotes consecutivos.
3. **Semántica Real vs Histórica:** Los drivers deben normalizar particularidades del fabricante (por ejemplo, en Huawei `Last DownCause` es histórico y no debe pisar `adminStatus` si la ONU está `online`).
4. **Control de Equipos "Fantasma":** Si un equipo/ONU ya no existe físicamente en la OLT o acumula errores consecutivos configurables (ej. 3 fallos), el driver reporta estado `NotFoundInDevice` para detener bucles infinitos y alertar al operador.
5. **Resiliencia:** Cada driver corre envuelto en utilidades de resiliencia propias en `SharedKernel` (**Circuit Breaker** y **Retry con backoff exponencial**).

---

## 2. Capa de Adaptadores Externos (`backend/src/Adapters/`)

Ningún código específico de un cliente o de bases de datos legadas vive en `backend/src/Modules/`.

### `ExternalDbSync` (Plugin Opcional)
Pensado para organizaciones que ya operan scripts antiguos o múltiples bases de datos (SQL Server, MySQL, PostgreSQL) y necesitan migrar progresivamente sin apagar su sistema actual:
- Mapea esquemas externos hacia DTOs estandarizados de RADAR.
- Permite operación en modo **Lectura** o **Sincronización controlada** respetando las reglas de paridad del cliente.
- Se activa únicamente en los Tenants que contratan el add-on `legacy-sync`.
- Cada conexión externa tiene su propio **Circuit Breaker** y **Health Check** independiente para que la lentitud de un servidor legado nunca afecte a RADAR.
