# 01 — Primeros Pasos, Instalación Inicial y Acceso

## ¿Para qué sirve esta guía?
Esta guía explica cómo poner en marcha **RADAR** por primera vez mediante el **Asistente de Instalación Inicial**, cómo iniciar sesión de forma segura y cómo navegar por la consola operativa.

---

## 1. Asistente de Instalación Inicial (Primera Ejecución)
Cuando abrís **RADAR** por primera vez en un servidor nuevo, el sistema detecta automáticamente que todavía no hay ninguna empresa configurada y muestra el **Asistente de Instalación** en 3 pasos:

1. **Identidad y Marca Blanca:**
   - Ingresá el nombre de tu empresa/ISP y el nombre comercial que querés ver en la consola.
   - Elegí el idioma, la zona horaria y los colores principales (podés cambiarlos luego en cualquier momento).
2. **Módulos y Licencia:**
   - **RADAR Core** siempre está incluido.
   - Marcá los módulos adicionales que quieras activar (WiFi, FTTH, Switches, Radios, UPS, Cámaras, etc.). El menú lateral y este Centro de Ayuda se ajustan automáticamente a lo que selecciones.
3. **Cuenta SuperAdmin y Topología de Muestra:**
   - Creá tu usuario administrador con una contraseña segura (mínimo 10 caracteres).
   - Opcionalmente, dejá marcada la casilla **«Precargar topología genérica de demostración»** si querés empezar con 2 Nodos y varios equipos vinculados para probar las alertas de Causa Raíz desde el primer minuto.

Al hacer clic en **Finalizar Instalación**, RADAR te llevará a la pantalla de acceso.

---

## 2. Inicio de Sesión y Seguridad
- Ingresá tu **Usuario** y **Contraseña**.
- Si te equivocás **5 veces seguidas**, tu cuenta se bloquea temporalmente por seguridad durante unos minutos para evitar accesos no autorizados.
- Para salir en equipos compartidos, usá el botón **Cerrar sesión** en la parte inferior del menú lateral izquierdo.

---

## 3. Navegación Principal y Atajos
- **Menú Lateral (Izquierda):** Cambia automáticamente según tu rol y los módulos contratados.
- **Buscador Global (`Ctrl + K`):** Te permite encontrar al instante cualquier Nodo, equipo por nombre o IP, etiqueta o alerta activa.
- **Indicador `Live` (Arriba a la derecha):**
  - Verde (`Live`): conectado en tiempo real a las alertas del sistema.
  - Ámbar (`Reconectando`): la red local tuvo un microcorte; RADAR reconecta automáticamente.
- **Modo Oscuro / Claro:** Usá el ícono de Sol/Luna en la barra superior para cambiar el aspecto visual según la iluminación de tu sala NOC.
