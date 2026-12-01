# 02 — Dashboard, Sitios, Topología (AssetLinks) y Alertas

## 1. Dashboard Ejecutivo NOC
### ¿Para qué sirve esta pantalla?
Ofrece una fotografía en tiempo real del estado completo de tu infraestructura:
- **Disponibilidad (%):** porcentaje de equipos actualmente **Online**.
- **Sitios / Nodos:** cantidad de ubicaciones físicas monitoreadas.
- **Activos y Vínculos:** total de equipos registrados y relaciones padre ↔ hijo activas.
- **Alertas Causa Raíz:** incidentes principales abiertos (sin ruido de alertas repetidas).

### Significado de colores y estados
- **Verde (`Online` / `Saludable`):** equipo o nodo funcionando normalmente.
- **Ámbar (`Degradado` / `Advertencia` / `Reconocida`):** presenta fallas parciales o un operador ya tomó el incidente.
- **Rojo (`Offline` / `Crítico` / `Abierta`):** equipo caído o falla principal sin resolver.
- **Índigo (`Mantenimiento`):** equipo intervenido de forma planificada.

---

## 2. Sitios / Nodos Físicos
Cada **Sitio / Nodo** representa una ubicación física real (Data Center, Torre, POP de fibra, Sucursal o Gabinete).
- Hacé clic en **Nuevo Sitio / Nodo** para registrar una ubicación con su código único y localidad.
- Al hacer clic sobre cualquier tarjeta de Sitio, el panel derecho muestra **todos los equipos alojados en ese Nodo**, sin importar su tecnología (UPS, Switch, OLT, Radio, AP WiFi o Cámara).

---

## 3. Topología Unificada y Relaciones (`AssetLinks`)
### ¿Para qué sirve esta pantalla?
Permite ver gráficamente cómo dependen unos equipos de otros y entender en segundos qué afecta una caída.

Tipos de relación disponibles:
- **`PoweredBy` (Ámbar):** indica qué UPS alimenta eléctricamente a un Switch, OLT o Radio.
- **`UplinkVia` (Cian):** indica que un Nodo o Switch depende de un Radioenlace o enlace troncal.
- **`ConnectedTo` (Índigo):** indica a qué puerto de Switch está conectado un AP WiFi, una Cámara o una OLT.
- **`HostedOn` (Verde):** indica sobre qué servidor o gateway corre un servicio (ej. Portal Cautivo).

### Paso a paso para agregar equipos y relaciones
1. Usá **Nuevo Activo** para dar de alta un equipo dentro de un Sitio.
2. Usá **Vincular Activos** para conectar el **Activo Padre/Proveedor** con el **Activo Hijo/Dependiente**, indicando el tipo de relación y los puertos opcionales.
3. Hacé clic sobre cualquier nodo del grafo para ver sus datos, sus vínculos y probar el comportamiento de Causa Raíz con los botones de estado operativo.

---

## 4. Alertas Inteligentes (Causa Raíz — RCA)
Cuando cae un equipo troncal (por ejemplo, una **UPS** o un **Radioenlace**):
1. RADAR recorre los vínculos de `AssetLinks` y agrupa automáticamente todos los equipos afectados bajo **una sola Alerta de Causa Raíz**.
2. La campanita superior notifica al instante a todos los operadores conectados.
3. Acciones disponibles en cada alerta:
   - **Reconocer:** avisa al resto del equipo NOC que ya estás atendiendo el problema.
   - **Resolver:** cierra la alerta (y las alertas dependientes asociadas). También se resuelven automáticamente cuando el equipo raíz vuelve a estado **Online**.
