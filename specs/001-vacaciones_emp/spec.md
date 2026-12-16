# Especificación — Gestión de vacaciones y días no laborables

| Campo | Valor |
|---|---|
| Identificador | `001-vacaciones_emp` |
| Versión | 0.1.0 (borrador para revisión) |
| Estado | Borrador |
| Fecha | 2026-12-16 |
| Autoridad | Subordinada a `docs/constitucion.md`; el contrato normativo será `contracts/openapi.yaml` |
| Idioma | Español |

## 1. Propósito

Definir el comportamiento observable de una API REST que:

- permite a usuarios autenticados con rol `REVISOR` registrar y consultar sus solicitudes de vacaciones, y editar sus solicitudes pendientes;
- permite a usuarios autenticados con rol `ADMIN` consultar todas las solicitudes y ejecutar acciones unitarias de aprobación o revocación;
- permite a usuarios `ADMIN` gestionar el catálogo de días no laborables (`lone_schema.dias_no_laborables`);
- permite a usuarios `REVISOR` consultar (solo lectura) los días no laborables.

La API opera sobre PostgreSQL `telmasur`, esquemas `lone_schema` (negocio) y `admin_schema` (identidad/roles, solo lectura). La autenticación/autorización se integra con `adminusuarios` (D6, opción A): validación local de JWT + consulta de usuario/roles/estado en `admin_schema`.

## 2. Alcance

### Dentro del alcance
- CRUD parcial de `lone_schema.vacaciones_emp` (crear, listar, detalle, editar; sin eliminar).
- Acciones unitarias ADMIN: aprobar y revocar vacaciones.
- CRUD completo de `lone_schema.dias_no_laborables` (ADMIN).
- Lectura de `lone_schema.dias_no_laborables` (REVISOR).
- Validación JWT Bearer local + autorización por rol + verificación de usuario activo y `debe_cambiar_contrasena`.
- Endpoints de salud.
- Contrato OpenAPI 3.1 y errores RFC 9457.

### Fuera del alcance
- Login, emisión/renovación/cierre de sesión, gestión de usuarios/roles/contraseñas (propiedad de `adminusuarios`).
- Frontend.
- Cálculo de saldo/días disponibles de vacaciones.
- Flujos multi-aprobador.
- Notificaciones.
- Distinción entre “cancelada” y “rechazada” (se unifica como `revocada`, D3-1b).
- Modificación de esquema `admin_schema`.

## 3. Actores y roles

| Actor | Descripción |
|---|---|
| Anónimo | No autenticado. Solo puede acceder a health. |
| REVISOR | Usuario autenticado con rol `REVISOR`. Gestiona sus propias vacaciones (crear/listar/detalle/editar pendiente) y consulta días no laborables. |
| ADMIN | Usuario autenticado con rol `ADMIN`. Consulta todas las vacaciones, aprueba/revoca; CRUD completo de días no laborables. |

Regla de autorización: se exige autenticación válida y rol requerido por endpoint. Un usuario autenticado sin el rol requerido recibe 403.

## 4. Suposiciones y dependencias

- `adminusuarios` emite JWT HS256 con claim `sub` = id de usuario y mismo `JWT_SECRET` compartido por entorno.
- La BD `telmasur` existe y contiene `admin_schema` y `lone_schema` (D1-A).
- Los cambios de esquema sobre tablas existentes son solo aditivos y versionados (migraciones Prisma). La limpieza del duplicado de `dias_no_laborables` (D1.1-dup A) se ejecuta como paso controlado previo a UNIQUE.
- La hora de sistema usada para `fecha_solicitud/fecha_aprobacion/fecha_revocacion` es la del servidor/BD en UTC (timestamptz).

## 5. Modelo de estado (vacaciones)

No hay campo `estado` en BD. Se calcula de forma lógica (D3-1):

- `pendiente`: `fecha_aprobacion IS NULL AND fecha_revocacion IS NULL`.
- `aprobada`: `fecha_aprobacion IS NOT NULL AND fecha_revocacion IS NULL`.
- `revocada`: `fecha_revocacion IS NOT NULL` (incluye lo que funcionalmente podría llamarse cancelada/rechazada; **no se distinguen**, D3-1b).

Estados imposibles por regla/constraint: aprobada y revocada a la vez.

Transiciones permitidas:
- `pendiente` -> `aprobada` (acción ADMIN aprobar).
- `pendiente` -> `revocada` (acción ADMIN revocar).
- `aprobada` -> `revocada` (acción ADMIN revocar, D3-2=A).

Transiciones prohibidas (409): cualquier otra, incluyendo aprobar/revocar una ya revocada, aprobar una ya aprobada, editar una no pendiente.

## 6. Requisitos funcionales

### 6.1 Seguridad / acceso

- **RF-001 (Autenticación Bearer):** Todo endpoint de negocio exige `Authorization: Bearer <JWT>` válido (firma HS256, `JWT_SECRET`, `exp` no vencido, `sub` numérico).
- **RF-002 (Identidad activa):** El `sub` debe corresponder a un usuario existente en `admin_schema.usuarios` con `esta_activo=true`. Si no, 401.
- **RF-003 (Cambio de contraseña pendiente):** Si `debe_cambiar_contrasena=true`, los endpoints protegidos de negocio responden 403 `problem+json` con código/indicación de que debe cambiar la contraseña en `adminusuarios`. No se expone cambio de contraseña en este servicio.
- **RF-004 (Autorización por rol):** El servicio verifica roles del usuario en `admin_schema`. Si no posee el rol requerido, 403.
- **RF-005 (No exposición de secretos):** El servicio no registra ni expone JWT, `JWT_SECRET` ni datos sensibles en logs/errores.

### 6.2 Vacaciones (REVISOR)

- **RF-010 (Crear solicitud propia):** REVISOR crea solicitud con `fecha_inicio` y `fecha_termina` (obligatorias). El sistema fija `id_usuario` (actor autenticado), `fecha_solicitud=now()`, y deja campos de aprobación/revocación en NULL. Respuesta 201.
- **RF-011 (Listar propias):** REVISOR lista solo sus solicitudes (filtro implícito por `id_usuario` del actor). Soporta paginación (`pagina`, `por_pagina`) y orden por `fecha_solicitud` desc (default).
- **RF-012 (Detalle propio):** REVISOR obtiene detalle solo si la solicitud le pertenece; si no, 404 (no revelar existencia).
- **RF-013 (Editar propia pendiente):** REVISOR puede modificar solo `fecha_inicio` y `fecha_termina` de una solicitud propia en estado `pendiente`. No puede modificar campos de aprobación/revocación/usuario/fecha_solicitud. Si no está pendiente o no es propia, 409/404 según corresponda.
- **RF-014 (Sin eliminación):** No existe endpoint de eliminación de vacaciones para REVISOR ni ADMIN.

### 6.3 Vacaciones (ADMIN)

- **RF-020 (Listar todas):** ADMIN lista todas las solicitudes. Soporta paginación y filtros opcionales: `id_usuario`, `estado` (`pendiente|aprobada|revocada`), `fecha_inicio_desde`, `fecha_inicio_hasta`.
- **RF-021 (Detalle cualquiera):** ADMIN puede consultar detalle de cualquier solicitud por id.
- **RF-022 (Aprobar - unitario):** `POST /api/v1/vacaciones/{id}/aprobar` sin body. Solo ADMIN. Solo si estado `pendiente`. Setea `fecha_aprobacion=now()` e `id_usuario_aprueba=actor`. No modifica otros campos. Respuesta 200 con recurso actualizado.
- **RF-023 (Revocar - unitario):** `POST /api/v1/vacaciones/{id}/revocar` con body opcional `{ "motivo_revocacion": string|null }`. Solo ADMIN. Permitido si estado `pendiente` o `aprobada` (D3-2). Prohibido si `revocada`. Setea `fecha_revocacion=now()`, `id_usuario_revoca=actor`, `motivo_revocacion` (opcional). No modifica otros campos. Respuesta 200 con recurso actualizado.
- **RF-024 (Sin mutación directa ADMIN):** ADMIN no crea/edita/elimina registros de vacaciones por CRUD directo; solo aprobar/revocar.

### 6.4 Reglas de validación de vacaciones

- **RF-030 (Rango de fechas):** `fecha_termina > fecha_inicio`; mismo día inválido. Error 422/400 de validación (según convención global) con `problem+json`.
- **RF-031 (Solape):** Al crear o editar, rechazar si el rango `[fecha_inicio, fecha_termina]` solapa con otra solicitud del **mismo usuario** en estado `pendiente` o `aprobada`; ignorar `revocadas`. Solape: `nuevo_inicio <= existente_termina AND nuevo_termina >= existente_inicio`. Error 409.
- **RF-032 (Transición desde revocada):** Si ya está revocada no se puede aprobar. Resguardado en la capa de servicio (D7/ADR-002 permite conservar aprobación y revocación a la vez en BD).
- **RF-033 (Integridad de actor/tiempo):** `id_usuario_aprueba/revoca` y `fecha_aprobacion/revocacion` solo los establece el sistema; el cliente no puede enviarlos.
- **RF-034 (Campos inmutables):** `id`, `id_usuario`, `fecha_solicitud` no son editables por ningún cliente.

### 6.5 Días no laborables

- **RF-040 (Listar):** ADMIN y REVISOR pueden listar. Filtros opcionales `ano`, `mes`. Orden por `ano,mes,dia` asc.
- **RF-041 (Detalle):** ADMIN y REVISOR pueden consultar por id.
- **RF-042 (Crear):** Solo ADMIN. Campos: `ano`, `mes`, `dia`, `tipo_dia`.
- **RF-043 (Editar):** Solo ADMIN. Permite cambiar `ano/mes/dia/tipo_dia` sujeto a validaciones.
- **RF-044 (Eliminar):** Solo ADMIN.
- **RF-045 (Validaciones):** `mes` 1-12; `dia` 1-31 (validación simple); `tipo_dia` en `S|D|F`; unicidad `(ano,mes,dia)`. Conflicto por duplicado => 409.
- **RF-046 (Sin efecto sobre vacaciones):** El catálogo no bloquea ni modifica validaciones de vacaciones (D3-5=A).

### 6.6 Salud / operación

- **RF-050 (Health):** `GET /health/live` y `GET /health/ready` públicos (sin auth). `ready` verifica conectividad BD.

## 7. Requisitos no funcionales

- **RNF-001:** Node 26.14.0 / npm 12.2.3 / NestJS 11.2.12 / Fastify / Prisma 7.10.1 / PostgreSQL 18 / `pg` 8.23.1 (constitución).
- **RNF-002:** Contrato OpenAPI 3.1 en `contracts/openapi.yaml`; implementación conforme al contrato.
- **RNF-003:** Errores `application/problem+json` (RFC 9457) con `type`, `title`, `status`, `detail`, `instance`.
- **RNF-004:** Logs JSON estructurados (pino), sin secretos; correlación por request id.
- **RNF-005:** CORS parametrizado por `CORS_ORIGIN` (lista separada por comas, origen exacto), credenciales según necesidad.
- **RNF-006:** Validación de entrada en borde (DTO/schema); tipos y rangos.
- **RNF-007:** Migraciones aditivas versionadas; forward-only.
- **RNF-008:** Pruebas unitarias/integración/contrato; cobertura >=90% dominio/aplicación, >=80% global.
- **RNF-009:** Sin vulnerabilidades altas/críticas en dependencias (SCA).
- **RNF-010:** Tiempo de respuesta p95 < 300 ms para operaciones CRUD normales (excluye red local/arranque).

## 8. Modelo de errores (resumen)

| Situación | Status |
|---|---:|
| JSON malformado / body inválido sintácticamente | 400 |
| No autenticado / token inválido o vencido / usuario inactivo | 401 |
| Sin rol requerido / `debe_cambiar_contrasena=true` | 403 |
| Recurso no encontrado (o no propio para REVISOR en detalle) | 404 |
| Conflicto de estado/regla (solape, duplicado, transición inválida) | 409 |
| Validación de campos (formato/rango/tipo) | 422 |
| Error inesperado | 500 |

## 9. Criterios de aceptación (Gherkin)

```gherkin
Feature: Crear solicitud de vacaciones (REVISOR)

  Scenario: REVISOR crea solicitud propia válida
    Given un usuario autenticado con rol REVISOR y debe_cambiar_contrasena=false
    When crea una solicitud con fecha_inicio "2026-12-20" y fecha_termina "2026-12-31"
    Then la respuesta es 201
    And el registro tiene id_usuario del actor, fecha_solicitud del sistema
    And fecha_aprobacion, id_usuario_aprueba, fecha_revocacion, id_usuario_revoca son null
    And estado es "pendiente"

  Scenario: Rechazo por rango inválido
    Given un usuario autenticado con rol REVISOR
    When crea una solicitud con fecha_inicio "2026-12-31" y fecha_termina "2026-12-31"
    Then la respuesta es 422 con problem+json

  Scenario: Rechazo por solape con solicitud pendiente/aprobada propia
    Given un REVISOR con una solicitud pendiente del "2026-12-20" al "2026-12-31"
    When crea otra solicitud del "2026-12-25" al "2027-01-02"
    Then la respuesta es 409 con problem+json

  Scenario: No solapa con solicitud revocada
    Given un REVISOR con una solicitud revocada del "2026-12-20" al "2026-12-31"
    When crea otra solicitud del "2026-12-20" al "2026-12-31"
    Then la respuesta es 201
```

```gherkin
Feature: Editar solicitud de vacaciones (REVISOR)

  Scenario: Edita solicitud propia pendiente
    Given un REVISOR dueño de una solicitud en estado pendiente
    When actualiza fecha_inicio y fecha_termina a un rango válido sin solape
    Then la respuesta es 200 y el estado sigue "pendiente"

  Scenario: No puede editar solicitud aprobada o revocada
    Given un REVISOR dueño de una solicitud aprobada
    When intenta actualizar las fechas
    Then la respuesta es 409

  Scenario: No puede editar solicitud ajena
    Given un REVISOR autenticado
    When intenta editar una solicitud de otro usuario
    Then la respuesta es 404
```

```gherkin
Feature: Aprobación y revocación de vacaciones (ADMIN)

  Scenario: ADMIN aprueba solicitud pendiente
    Given un ADMIN autenticado
    And existe una solicitud en estado pendiente
    When hace POST /api/v1/vacaciones/{id}/aprobar
    Then la respuesta es 200
    And fecha_aprobacion es la hora del sistema e id_usuario_aprueba es el id del ADMIN
    And estado es "aprobada"

  Scenario: ADMIN revoca solicitud aprobada
    Given un ADMIN autenticado y una solicitud aprobada
    When hace POST /api/v1/vacaciones/{id}/revocar con motivo opcional
    Then la respuesta es 200
    And fecha_revocacion es la hora del sistema e id_usuario_revoca es el id del ADMIN
    And estado es "revocada"

  Scenario: No se puede aprobar una solicitud revocada
    Given una solicitud revocada
    When ADMIN intenta aprobarla
    Then la respuesta es 409

  Scenario: REVISOR no puede aprobar ni revocar
    Given un REVISOR autenticado
    When intenta aprobar o revocar una solicitud
    Then la respuesta es 403
```

```gherkin
Feature: Seguridad de acceso

  Scenario: Sin token
    When se invoca cualquier endpoint de negocio sin Authorization
    Then la respuesta es 401 problem+json

  Scenario: Usuario con debe_cambiar_contrasena=true
    Given un usuario autenticado pero con debe_cambiar_contrasena=true
    When invoca un endpoint de negocio
    Then la respuesta es 403 problem+json indicando cambio de contraseña en adminusuarios

  Scenario: Usuario inactivo
    Given un JWT válido de un usuario que está inactivo en BD
    When invoca un endpoint de negocio
    Then la respuesta es 401
```

```gherkin
Feature: Días no laborables

  Scenario: ADMIN crea día no laborable
    Given un ADMIN autenticado
    When crea {ano:2026, mes:5, dia:1, tipo_dia:"F"}
    Then la respuesta es 201

  Scenario: Duplicado fecha
    Given existe un día no laborable 2026-05-01
    When ADMIN crea otro registro para 2026-05-01
    Then la respuesta es 409

  Scenario: REVISOR solo lectura
    Given un REVISOR autenticado
    When consulta GET /api/v1/dias-no-laborables?ano=2026
    Then la respuesta es 200
    When intenta POST/PATCH/DELETE
    Then la respuesta es 403
```

## 10. Trazabilidad (resumen)

- RF-001..005: auth/seguridad (D6, Principio 3/6).
- RF-010..014: vacaciones REVISOR (D2, D3).
- RF-020..024: vacaciones ADMIN (D2, D4).
- RF-030..034: reglas de negocio vacaciones (D3, D1.1).
- RF-040..046: días no laborables (D2, D5, D1.1).
- RF-050/RNF-*: operación/constitución. 

Detalle completo en `trazabilidad.md` (a crear). 

## 11. Preguntas abiertas

Ninguna bloqueante. Decisiones D1-D6 cerradas en `clarify.md`.
- Nota operativa: la limpieza del duplicado `dias_no_laborables (2026-12-25, ids 7/10)` debe ejecutarse antes de aplicar la migración UNIQUE (definida en D1.1-dup=A).
