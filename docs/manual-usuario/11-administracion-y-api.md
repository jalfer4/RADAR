# 11 — Administración, Marca Blanca, Roles, Licencias y API

> Esta sección está disponible únicamente para usuarios con permisos de **Administración**.

---

## 1. Marca Blanca (Identidad Visual)
Desde **Administración → Marca Blanca** podés personalizar el aspecto de RADAR para tu empresa sin reiniciar el servidor:
- **Nombre Comercial:** se muestra en la barra lateral, el título del navegador y la pantalla de acceso.
- **Colores Primario y Acento:** se aplican en vivo en botones, encabezados e indicadores.
- **Logos (Modo Oscuro / Modo Claro):** podés pegar la URL de tu logotipo corporativo.
- **Idioma y Zona Horaria:** define el formato regional de tu organización.

---

## 2. Licencias y Módulos
En **Administración → Licencias & Módulos** visualizás todos los módulos de RADAR:
- Activá o desactivá el interruptor de cada módulo según lo contratado.
- El cambio tiene efecto **inmediato**: aparecen o desaparecen los accesos del menú lateral y los capítulos correspondientes en este Centro de Ayuda (`/ayuda`).

---

## 3. Usuarios y Roles (RBAC)
RADAR incluye tres roles base listos para usar:
- **SuperAdmin:** acceso total a configuración, licencias, usuarios y operación.
- **Operador NOC:** monitorea el dashboard, gestiona nodos/activos y reconoce/resuelve alertas, pero no puede modificar licencias ni marca blanca.
- **Solo Lectura:** ideal para gerencia o auditoría; permite consultar todo sin modificar nada.

Para dar de alta un nuevo miembro del equipo, hacé clic en **Nuevo Usuario**, completá sus datos, asignale una contraseña (mínimo 10 caracteres) y elegí su rol.

---

## 4. API Keys para Facturadores / ERP
Desde **Administración → API Keys** podés generar claves de acceso para que sistemas externos (por ejemplo, un sistema de facturación) se integren con RADAR:
- Por seguridad, la clave completa se muestra **una sola vez** al generarla. Copiala y guardala en un lugar seguro.

---

## 5. Auditoría Inmutable
En **Administración → Auditoría Inmutable** se registra automáticamente toda acción relevante: inicios de sesión, cambios de marca blanca, modificaciones de licencias, altas de nodos/equipos y gestión de alertas.
- Este registro es de **solo lectura**: ningún usuario puede editar ni borrar entradas históricas, garantizando trazabilidad total.
