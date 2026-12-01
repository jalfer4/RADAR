# 03 — Política de Seguridad Estricta (Zero Trust)

La seguridad en **RADAR** es obligatoria desde el diseño (*Security by Design*) y constituye un criterio bloqueante en cada módulo.

## 1. Autenticación y Sesiones
- **Access Token (JWT):** Vida corta (**15 minutos**), firmado con `jose` usando clave de alta entropía configurada por variable de entorno (o par asimétrico RS256/EdDSA).
- **Refresh Token Rotativo:** Almacenado exclusivamente en cookie `HttpOnly`, `Secure`, `SameSite=Strict` con hash persistido en base de datos y **detección de reuso** (si un token revocado se intenta reutilizar, se invalida toda la familia de sesiones).
- **Hashing de Contraseñas:** `node:crypto` nativo (`scrypt` con salt aleatorio por usuario y comparación en tiempo constante `timingSafeEqual`), sin dependencias nativas C++ que dificulten la portabilidad.
- **Prohibido en Frontend:** Nunca almacenar tokens de sesión ni secretos en `localStorage` ni `sessionStorage` (el access token vive únicamente en memoria JS y se renueva mediante la cookie `HttpOnly`).
- **MFA / 2FA:** Soporte nativo TOTP (Google Authenticator / Authy) configurable como obligatorio por Tenant o por rol administrativo.
- **SSO Opcional:** Integración OpenID Connect (OIDC) para clientes corporativos.

## 2. Autorización Granular (RBAC + Licencia)
- Todo endpoint de API Fastify exige un hook/guard explícito de autorización (`requirePermission('modulo.accion', 'codigoModulo')`, ej. `ftth.onu.activate`, `switching.rma.execute`, `admin.audit.read`).
- El middleware de autorización valida dos condiciones en cada request:
  1. Que el `Tenant` tenga habilitado el módulo en su licencia.
  2. Que el `Usuario` posea el permiso específico asignado a su rol.

## 3. Gestión de Secretos y Cifrado en Reposo
- **Cero secretos en código fuente:** Prohibido escribir contraseñas, API Keys, comunidades SNMP o cadenas de conexión en `.ts`, `.tsx`, `.json` versionados o scripts.
- **Credenciales de Equipos Cifradas:** Las claves SSH/Telnet de OLTs, credenciales SNMPv3, API Keys de Cisco Meraki, claves RADIUS y tokens de Telegram/Webhooks se cifran en base de datos con **AES-256-GCM** (`node:crypto` nativo con IV aleatorio y AuthTag verificado; clave maestra inyectada por variable de entorno `RADAR_MASTER_KEY`).
- **Respuesta Segura:** Las APIs jamás devuelven secretos en texto plano (solo devuelven un indicador `hasSecret: true` o los últimos 4 caracteres).

## 4. Protección contra Ataques Web y de Red (OWASP Top 10)
- **SQL Injection:** 100% consultas parametrizadas mediante **Drizzle ORM** y sentencias preparadas.
- **Command Injection (Telnet/SSH):** Todo parámetro enviado a una OLT o Switch (puerto, índice ONU, VLAN, descripción, SSID) pasa por un sanitizador estricto por lista blanca regex antes de emitirse. Se rechaza cualquier `\r`, `\n`, `;`, `|`, `&`, `` ` `` o secuencia de escape.
- **Validación de Entrada:** Esquemas **Zod** obligatorios en body, params y query de cada endpoint Fastify.
- **Rate Limiting & Anti-Brute Force:** `@fastify/rate-limit` con límites estrictos en `/api/v1/auth/login`, API pública y endpoints de comandos a equipos; bloqueo progresivo tras 5 fallos consecutivos.
- **Headers HTTP Obligatorios (`@fastify/helmet`):** `Strict-Transport-Security (HSTS)`, `Content-Security-Policy (CSP)`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.
- **CORS Estricto (`@fastify/cors`):** Lista blanca explícita de orígenes por entorno; nunca `origin: true` abierto con credenciales en producción.
- **Webhooks Firmados:** Todo webhook saliente o entrante se valida mediante firma **HMAC-SHA256** + ventana de timestamp anti-replay.

## 5. Auditoría Inmutable y Logging Seguro
- **AuditLogs (Append-Only):** Cada acción crítica registra automáticamente `TenantId`, `UserId`, `Username`, `IpOrigen`, `UserAgent`, `TimestampUtc`, `Modulo`, `Accion`, `EntidadId`, `EstadoAnterior`, `EstadoNuevo`, `Resultado`. No existen endpoints de `UPDATE` ni `DELETE` sobre `AuditLogs`.
- **Pino Logging Estructurado:** Redacción automática (`redact`) de campos sensibles (`password`, `token`, `secret`, `apiKey`, `community`, `authorization`, `cookie`).
