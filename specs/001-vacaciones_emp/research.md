# Research — 001-vacaciones_emp

- **Fecha:** 2026-12-16
- **Estado:** Completado (base para spec)
- **Alcance:** backend CRUD `lone_schema.vacaciones_emp` y `lone_schema.dias_no_laborables`, integrado con auth de `adminusuarios`.

## Fuentes revisadas (evidencia)

- `docs/constitucion.md` (adminvacaciones, v1.1.1): stack, SDD, seguridad, migraciones aditivas, OpenAPI 3.1, RFC 9457, DoD.
- Referencia `C:\localData\telmasur\adminusuarios\`: `contracts/openapi.yaml`, `specs/001-autenticacion-usuarios/spec.md`, `prisma/schema.prisma`, `src/aplicacion/auth/{auth.guard.ts,role.guard.ts,tipos-sesion.ts,roles.decorator.ts}`, `src/infraestructura/config/env.config.ts`, `.env.example`, `package.json`.
- Scripts locales: `docs/scripts/vacaciones_emp.sql`, `docs/scripts/dias_no_laborables.sql`.
- BD real (solo lectura, 2026-12-16) en `telmasur` (conexión via `DATABASE_URL` de adminusuarios; credencial operativa observada: `postgres` / `adminpwd`): catálogo `information_schema.columns/constraints` y consultas de conteo/calidad.

## Hallazgos — BD real (fuente de verdad D1-A)

### `lone_schema.vacaciones_emp` (0 filas)
| Columna | Tipo | Nulo | Default |
|---|---|---:|---|
| id | int4 | NO | `nextval('lone_schema.vacaciones_emp_id_seq')` |
| id_usuario | int4 | NO | — |
| fecha_solicitud | timestamptz | NO | `now()` |
| fecha_inicio | date | NO | — |
| fecha_termina | date | NO | — |
| id_usuario_revoca | int4 | SÍ | — |
| fecha_revocacion | timestamptz | SÍ | — |
| motivo_revocacion | varchar(200) | SÍ | — |
| id_usuario_aprueba | int4 | SÍ | — |
| fecha_aprobacion | timestamptz | SÍ | — |

- PK: `pk_vaca_empl(id)`.
- FKs: `id_usuario -> admin_schema.usuarios(id)` (`id_usuario_solicita`), `id_usuario_aprueba -> admin_schema.usuarios(id)`, `id_usuario_revoca -> admin_schema.usuarios(id)`.
- Checks existentes: solo NOT NULL implícitos de columnas.
- **Faltan reglas de negocio en BD** (a cubrir por migración aditiva D1.1-B + validación servicio): rango `fecha_termina > fecha_inicio`; exclusión aprobación/revocación; coherencia de parejas aprobación/revocación.

### `lone_schema.dias_no_laborables` (11 filas)
| Columna | Tipo | Nulo | Default |
|---|---|---:|---|
| id | int4 | NO | `nextval('lone_schema.dias_no_laborables_id_seq')` |
| ano | int2 | NO | — |
| mes | int2 | NO | — |
| dia | int2 | NO | — |
| tipo_dia | varchar(2) | NO | — |

- PK: `pk_dinol(id)`.
- Check: `tipo_dia IN ('S','D','F')`.
- **Faltan**: UNIQUE `(ano,mes,dia)` y checks de rango mes/día.
- **Dato real relevante (bloquea UNIQUE):** duplicado `(ano=2026, mes=12, dia=25)` → id=7 (`S`) e id=10 (`F`). Decisión D1.1-dup=A: conservar id=10 (F), eliminar id=7 (S) antes de UNIQUE. No hay rangos de mes/día inválidos.

### `admin_schema` (confirmado)
- Existen `usuarios`, `roles`, `roles_usuario` con estructura esperada (incl. `esta_activo`, `debe_cambiar_contrasena`, relación usuario-rol). Compatible con integración auth A (lookup por request).

## Hallazgos — Integración auth (adminusuarios)

- Patrón real: `AuthGuard` valida `Authorization: Bearer`, verifica JWT con `jose.jwtVerify` y `JWT_SECRET` (HS256), toma `sub` como id usuario, consulta usuario+roles en BD, rechaza si no existe/inactivo; `SesionGuard` además exige `debe_cambiar_contrasena` resuelto. `RoleGuard` exige rol por metadata.
- Contrato adminusuarios: errores RFC 9457 `application/problem+json`; CORS por `CORS_ORIGIN`; rutas `/api/v1/...`.
- Implicación para adminvacaciones (D6): replicar validación local + lookup BD + roles; no exponer cambio de contraseña; si `debe_cambiar_contrasena=true` bloquear endpoints de negocio con 403 problem+json indicando cambio en adminusuarios.

## Riesgos / notas

- **Migración UNIQUE dias_no_laborables**: requiere limpieza previa del duplicado (D1.1-dup=A); migración debe ser aditiva y forward-only.
- **Checks en vacaciones_emp**: tabla vacía, seguro aplicar. Deben reflejar reglas confirmadas (sin forzar motivo obligatorio).
- **Solape de vacaciones**: no hay constraint en BD; se validará en servicio (y se documentará riesgo de carrera; opcionalmente reforzar con estrategia transaccional en implementación).
- **Sin campo estado**: estado se deriva (`pendiente/aprobada/revocada`); “cancelada” se trata como “revocada” (D3-1b) para consistencia.
- **Secretos**: no hardcodear `JWT_SECRET`; rechazar default inseguro en configuración.
- **CORS**: parametrizado por entorno (igual enfoque adminusuarios).
