# Documentación Técnica por Módulo

Cada módulo de **RADAR** debe mantener aquí su especificación técnica viva (`docs/tecnico/<modulo>.md`).  
Según `.agents/AGENTS.md`, **ningún módulo se da por terminado sin su documento técnico actualizado**.

## Plantilla Obligatoria para cada `<modulo>.md`

```markdown
# Módulo: <Nombre del Módulo>

## 1. Propósito y Responsabilidades
Resumen breve de qué resuelve el módulo y qué queda fuera de su alcance.

## 2. Permisos RBAC y Licencia
- Código de licencia requerido: `<codigo>`
- Permisos registrados:
  - `<modulo>.<recurso>.read`
  - `<modulo>.<recurso>.write`
  - `<modulo>.<recurso>.execute`

## 3. Modelo de Datos y Tablas
Listado de entidades, claves foráneas, índices (`tenant_id`) y si interactúa con algún adaptador externo.

## 4. Endpoints REST y Eventos Socket.IO
Tabla con método HTTP, ruta, permiso requerido, esquemas Zod de entrada/salida y eventos emitidos en `tenant:{TenantId}`.

## 5. Drivers / Workers Asociados
Protocolos usados, intervalos de polling, timeouts (`AbortSignal`) y políticas de reintento / Circuit Breaker.

## 6. Seguridad y Auditoría
Qué acciones escriben en `AuditLogs`, qué campos se cifran en reposo (`AES-256-GCM`) y validaciones especiales.

## 7. Solución de Problemas (Troubleshooting)
Errores frecuentes, cómo diagnosticarlos en logs estructurados (Pino) y acciones correctivas.
```
