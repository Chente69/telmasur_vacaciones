# Tasks — 001-vacaciones_emp

- **Fecha:** 2026-12-16
- **Estado:** Implementado y verificado (2026-12-16)
- **Fuente:** `spec.md`, `plan.md`, `modelo-datos.md`, `contracts/openapi.yaml`, `clarify.md`
- **Convención:** T-xxx. Cada tarea referencia RF/RNF.

## Fase 0 — Base del proyecto

- [x] **T-001 (RNF-001, RNF-005)** Scaffold NestJS 11.2.12 + Fastify (`@nestjs/platform-fastify`), TypeScript ESM, estructura por capas (`src/dominio`, `src/aplicacion`, `src/infraestructura`, `src/presentacion`/http).
- [x] **T-002 (RNF-001)** Configurar `package.json` (engines node 26.14.0, npm 12.2.3), scripts (`build`, `start`, `start:dev`, `test`, `test:e2e`, `lint`, `contrato`), dependencias fijadas según constitución.
- [x] **T-003 (RNF-005, D6)** Configuración de entorno validada (zod): `DATABASE_URL`, `JWT_SECRET` (obligatorio, sin default), `PORT`, `CORS_ORIGIN`; `.env.example` completo sin secretos.
- [x] **T-004 (RNF-004)** Bootstrap app: Fastify, CORS parametrizado, pino JSON, request-id/correlación, prefijo/rutas.
- [x] **T-005 (RNF-003)** Filtro global RFC 9457 (`application/problem+json`) + mapeo de errores de validación (`errores[]`), conflictos y auth.

## Fase 1 — Datos / Prisma (D1-A, D1.1-B)

- [x] **T-010 (RNF-001, D1-A)** Inicializar Prisma 7.10.1 (`prisma/schema.prisma` + `prisma.config.ts`) con datasource PostgreSQL y schemas `lone_schema,admin_schema`; mapear modelos reales: `vacaciones_emp`, `dias_no_laborables`; modelos de lectura auth (`usuarios`, `roles`, `roles_usuario`).
- [x] **T-011 (D1.1-dup A)** Migración aditiva/dato controlado: eliminar duplicado `dias_no_laborables` `(2026,12,25)` conservando id=10 (`F`) y eliminando id=7 (`S`) (idempotente/segura).
- [x] **T-012 (D5-1, RN-VE/DNL)** Migración aditiva constraints `dias_no_laborables`: `UNIQUE(ano,mes,dia)`, `chk_dinol_mes`, `chk_dinol_dia`.
- [x] **T-013 (D3, D7, RF-030/032/033)** Migración aditiva constraints `vacaciones_emp`: `chk_vaca_emp_rango_fechas`, `chk_vaca_emp_pareja_aprobacion`, `chk_vaca_emp_pareja_revocacion`. Sin `chk_vaca_emp_aprob_rev_excluyentes` (ADR-002).
- [x] **T-014 (RNF-007)** Verificar `prisma migrate status/deploy` en la BD real `telmasur`; no se editaron ni re-aplicaron migraciones ya aplicadas. *(Nota: no se levantó un entorno limpio adicional; ver limitaciones Testcontainers.)*

## Fase 2 — Seguridad (D6, RF-001..005)

- [x] **T-020 (RF-001, RF-002)** Implementar `AuthGuard`: Bearer JWT, verificación HS256 con `JWT_SECRET` (`jose`), `sub` numérico, lookup usuario+roles en BD; 401 si inválido/no existe/inactivo.
- [x] **T-021 (RF-003)** Implementar regla/guard de sesión: `debe_cambiar_contrasena=true` => 403 problem+json indicando cambio en adminusuarios.
- [x] **T-022 (RF-004, D2)** Implementar `Roles` decorator + `RolesGuard` (ADMIN/REVISOR).
- [x] **T-023 (RF-005, RNF-004)** Asegurar no-log de secretos/tokens; tests de guardas y del verificador `jose`.

## Fase 3 — Días no laborables (D2, D5, RF-040..046)

- [x] **T-030 (RF-040/041)** Repositorio + servicio + controlador GET lista (`?ano=&mes=`) y GET detalle; acceso ADMIN/REVISOR.
- [x] **T-031 (RF-042/045)** POST crear (ADMIN) con validación DTO (mes/dia/tipo_dia) y manejo 409 por UNIQUE.
- [x] **T-032 (RF-043/045)** PATCH editar (ADMIN) con validaciones y 409/404.
- [x] **T-033 (RF-044)** DELETE (ADMIN) 204/404.
- [x] **T-034 (RF-046)** Confirmar que módulo no interviene en vacaciones (E2E: crear vacación en día no laborable = 201).

## Fase 4 — Vacaciones (D2, D3, D4, RF-010..034)

- [x] **T-040 (RF-010, RF-030, RF-033, RF-034)** POST crear (REVISOR): DTO fecha_inicio/fecha_termina; sistema fija `id_usuario`/`fecha_solicitud`; estado inicial pendiente.
- [x] **T-041 (RF-011, RF-020)** GET lista: REVISOR solo propias; ADMIN todas con filtros `id_usuario,estado,fecha_inicio_desde,fecha_inicio_hasta`; paginación.
- [x] **T-042 (RF-012, RF-021)** GET detalle: ADMIN cualquiera; REVISOR solo propia (si no propia => 404).
- [x] **T-043 (RF-013, RF-030, RF-031, D3-6)** PATCH editar (REVISOR dueño, solo pendiente): solo fechas; revalidar rango y solape.
- [x] **T-044 (RF-031, D3-4 A1)** Implementar validación de solape (crear/editar) contra pendientes/aprobadas del mismo usuario; ignorar revocadas; excluir registro actual en edición.
- [x] **T-045 (RF-022, RF-032, RF-033, D4)** POST aprobar (ADMIN): transacción; solo pendiente; set `fecha_aprobacion=now()`, `id_usuario_aprueba=actor`; 409 en transición inválida; **HTTP 200** según contrato.
- [x] **T-046 (RF-023, RF-033, D4, D3-2)** POST revocar (ADMIN): transacción; permite pendiente/aprobada; prohibido revocada; body motivo opcional; set `fecha_revocacion=now()`, `id_usuario_revoca=actor`, `motivo_revocacion`; **HTTP 200** según contrato.
- [x] **T-047 (RF-014, RF-024)** Asegurar ausencia de endpoints DELETE/POST/PATCH administrativos no permitidos para vacaciones; E2E verifica DELETE => 404 y PATCH ADMIN => 403.

## Fase 5 — Salud y observabilidad

- [x] **T-050 (RF-050, RNF-004)** `GET /health/live` y `GET /health/ready` (ready con check DB). Públicos; E2E sin token + unit test 503.
- [x] **T-051 (RNF-004)** Logging estructurado de requests/errores (sin datos sensibles) y correlación.

## Fase 6 — Contrato y pruebas (DoD)

- [x] **T-060 (RNF-002)** Validar implementación contra `contracts/openapi.yaml`: Spectral 0 errores/0 warnings y E2E alineado con códigos del contrato (incluido 200 en aprobar/revocar).
- [x] **T-061 (RNF-008)** Unit tests dominio/servicio/guardas/adaptadores: estado calculado, solape, transiciones, ownership, RBAC, validaciones.
- [ ] **T-062 (RNF-008)** Integración Prisma/Testcontainers: **parcial**. No ejecutada porque el daemon Docker no está disponible en este entorno (`docker info` falló). Cubierto por unit tests de adaptadores Prisma con cliente falso + smoke real contra `telmasur` (constraints, 409, transiciones); queda pendiente la ejecución con Testcontainers en CI con Docker.
- [x] **T-063 (RNF-008)** E2E en proceso (`FastifyAdapter.inject`) con repositorios/verificador falsos: flujos RF-010..046 + auth 401/403 + 404/409/422 + health público.
- [x] **T-064 (RNF-008)** Cobertura: global 87.5% statements / 81.27% branches / 90.26% functions / 87.92% lines; dominio y aplicación >=90% en todas las dimensiones. Umbrales fijados en `vitest.config.ts`.
- [x] **T-065 (RNF-009)** `npm audit --audit-level=high` exit 0 (6 vulnerabilidades moderadas transitivas, ninguna alta/crítica).

## Fase 7 — Documentación y cierre

- [x] **T-070 (Principio 8)** `quickstart.md`, `trazabilidad.md` y checklist `specs/001-vacaciones_emp/checklists/admonvacaciones.md` actualizados.
- [x] **T-071 (D1.1-dup)** Paso de limpieza documentado en `quickstart.md` y ejecutado dentro de la migración `20261216_000001_invariantes_vacaciones`.
- [x] **T-072** Revisión final de consistencia spec-contrato-código-pruebas (corregido el código de aprobar/revocar de 201 a 200).

## Evidencia final de verificación (2026-12-16)

| Comando | Resultado |
|---|---|
| `npm run build` | exit 0 |
| `npm run lint` | exit 0 |
| `npm test` | 12 archivos, 60 pruebas, exit 0 |
| `npm run test:e2e` | 1 archivo, 6 pruebas, exit 0 |
| `npm run test:cov` | exit 0; umbrales globales y por capa cumplidos |
| `npm run contrato` | Spectral: 0 errores, 0 warnings, exit 0 |
| `npm audit --audit-level=high` | exit 0; 0 altas/críticas |
| `npm ci --dry-run --no-audit --no-fund` | exit 0; lockfile consistente |
| `docker info` | falló: daemon no disponible (bloquea T-062) |

## Limitaciones conocidas

- **T-062 / F1:** Testcontainers no ejecutado en este entorno. La validación de integración se realizó contra la BD real `telmasur` (migración aplicada, constraints verificados, smoke HTTP limpiado) y con tests unitarios de los adaptadores Prisma.
- **Entorno limpio:** no se aprovisionó una BD nueva; no se re-aplicó ni editó la migración ya registrada en `_prisma_migrations`.
- **Servidor:** `npm run start:prod` en `3002` fue detenido; no queda listener en ese puerto.
