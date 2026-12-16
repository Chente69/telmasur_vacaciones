# Trazabilidad — 001-vacaciones_emp

Matriz RF/RNF ↔ tarea ↔ prueba esperada.

| ID | Requisito | Tarea(s) | Prueba esperada |
|---|---|---|---|
| RF-001 | Autenticación Bearer JWT | T-020, T-023 | Unit/AuthGuard + E2E 401 token ausente/inválido/expirado |
| RF-002 | Identidad activa en admin_schema | T-020 | E2E 401 usuario inexistente/inactivo |
| RF-003 | Bloqueo por `debe_cambiar_contrasena` | T-021 | E2E 403 problem+json con indicación a adminusuarios |
| RF-004 | Autorización por rol | T-022, T-030..T-046 | E2E 403 por rol incorrecto (REVISOR vs ADMIN) |
| RF-005 | No exposición de secretos | T-023, T-051 | Revisión logs/respuestas; tests no filtran token/secret |
| RF-010 | Crear solicitud propia (REVISOR) | T-040 | E2E POST crea con id_usuario/fecha_solicitud sistema; 201 |
| RF-011 | Listar vacaciones propias (REVISOR) | T-041 | E2E lista solo propias; paginación |
| RF-012 | Detalle propio (REVISOR) | T-042 | E2E 200 propia, 404 ajena |
| RF-013 | Editar propia pendiente (REVISOR) | T-043 | E2E 200 pendiente; 409 no pendiente; 404 ajena |
| RF-014 | Sin eliminación vacaciones | T-047 | E2E DELETE no permitido/inexistente |
| RF-020 | Listar todas (ADMIN) + filtros | T-041 | E2E filtros id_usuario/estado/rango fechas |
| RF-021 | Detalle cualquiera (ADMIN) | T-042 | E2E 200 cualquier id existente |
| RF-022 | Aprobar unitaria (ADMIN) | T-045, T-013 | E2E 200; set fecha_aprobacion/id actor; 409 si no pendiente |
| RF-023 | Revocar unitaria (ADMIN) | T-046, T-013 | E2E 200 desde pendiente/aprobada; motivo opcional; 409 si revocada |
| RF-024 | ADMIN sin CRUD directo vacaciones | T-047 | E2E POST/PATCH/DELETE vacaciones por ADMIN => 403/404/405 según contrato |
| RF-030 | Rango fechas `termina > inicio` | T-013, T-040, T-043 | Unit + E2E 422; DB rechaza check |
| RF-031 | Solape mismo usuario (pend/aprob) | T-044 | Unit/E2E 409 en crear/editar; revocadas no bloquean |
| RF-032 | Exclusión aprobación/revocación | T-013, T-045 | E2E 409 aprobar revocada; DB rechaza inconsistencia |
| RF-033 | Actor/tiempo por sistema | T-040, T-045, T-046 | E2E campos actor/fecha sistema; cliente no puede fijarlos |
| RF-034 | Campos inmutables | T-040, T-043 | E2E/DTO rechaza/ignora campos no permitidos |
| RF-040 | Listar días no laborables | T-030 | E2E GET con filtros ano/mes (ADMIN/REVISOR) |
| RF-041 | Detalle día no laborable | T-030 | E2E GET por id |
| RF-042 | Crear día no laborable (ADMIN) | T-031 | E2E 201; REVISOR 403 |
| RF-043 | Editar día no laborable (ADMIN) | T-032 | E2E 200; validaciones/409 duplicado |
| RF-044 | Eliminar día no laborable (ADMIN) | T-033 | E2E 204; 404 inexistente |
| RF-045 | Validaciones día no laborable | T-012, T-031, T-032 | E2E 422 rango/tipo; 409 UNIQUE; DB checks |
| RF-046 | Catálogo no afecta vacaciones | T-034 | E2E crear vacaciones no depende de dias_no_laborables |
| RF-050 | Health live/ready | T-050 | E2E 200 público; ready 503 si DB caída |
| RNF-001 | Stack fijo | T-001, T-002, T-010 | Revisión package/prisma/engines |
| RNF-002 | OpenAPI 3.1 contrato | T-060 | Spectral lint + contract tests |
| RNF-003 | RFC 9457 problem+json | T-005 | E2E estructura type/title/status/detail/instance/errores |
| RNF-004 | Logs JSON sin secretos | T-004, T-051, T-023 | Revisión config/logs |
| RNF-005 | CORS parametrizado | T-003, T-004 | E2E preflight/origin permitido/denegado |
| RNF-006 | Validación en borde | T-005, T-031, T-040 | E2E 400/422 |
| RNF-007 | Migraciones aditivas | T-011..T-014 | prisma migrate status/deploy en entorno limpio |
| RNF-008 | Pruebas y cobertura | T-061..T-064 | Reporte cobertura >=90/80 |
| RNF-009 | SCA sin altas/críticas | T-065 | npm audit/SCA reporte |
| RNF-010 | Rendimiento p95 < 300ms | T-063 (smoke) | Medición básica endpoints CRUD |

## Evidencia de ejecución (2026-12-16)

| Área | Artefacto / comando | Evidencia |
|---|---|---|
| Stack y arranque | `package.json`, `src/main.ts`, `src/app.module.ts` | `npm run build` exit 0; Fastify + prefijo `/api/v1`; health excluido del prefijo. |
| Contrato | `contracts/openapi.yaml`, `npm run contrato` | Spectral: 0 errores, 0 warnings. Aprobar/revocar documentados y implementados con **200**. |
| Auth/authz | `pruebas/unitarias/servicio-autenticacion.spec.ts`, `guards.spec.ts`, `jose-verificador.spec.ts`, `identidad.prisma.spec.ts`, `pruebas/e2e/api.spec.ts` | 401 sin token/token inválido/usuario inactivo; 403 por `debe_cambiar_contrasena` y por rol; JWT HS256 con `sub` numérico. |
| Vacaciones | `pruebas/unitarias/vacaciones.service.spec.ts`, `dominio.spec.ts`, `vacaciones.prisma.spec.ts`, `pruebas/e2e/api.spec.ts` | Crear/listar/detalle/editar; solape; estados derivados; transiciones; actor/fechas del sistema; ADMIN sin CRUD directo; DELETE inexistente => 404. |
| Días no laborables | `pruebas/unitarias/dias-no-laborables.service.spec.ts`, `dias-no-laborables.prisma.spec.ts`, `pruebas/e2e/api.spec.ts` | Lectura REVISOR, escritura ADMIN, 409 duplicado, 404, 204; vacación en día no laborable => 201. |
| Errores RFC 9457 | `pruebas/unitarias/problem.filter.spec.ts`, `pruebas/e2e/api.spec.ts` | `application/problem+json` con `type/title/status/detail/instance` y `errores[]`; 500 sin filtrar detalles. |
| Migraciones | `prisma/migrations/20261216_000001_invariantes_vacaciones/migration.sql` | Aplicada en `telmasur`; constraints verificados; duplicado `(2026,12,25)` resuelto; ADR-002 sin constraint de exclusividad. |
| Cobertura | `npm run test:cov`, `vitest.config.ts` | 60 pruebas en 12 archivos; global 87.5/81.27/90.26/87.92; dominio y aplicación >=90 en todas las dimensiones; umbrales configurados. |
| SCA / lockfile | `npm audit --audit-level=high`, `npm ci --dry-run --no-audit --no-fund` | Ambos exit 0; 6 vulnerabilidades moderadas transitivas, ninguna alta/crítica. |

## Trazabilidad de decisiones

| Decisión | Artefacto | Consecuencia verificable |
|---|---|---|
| D1-A / D1.1-B | `clarify.md`, `ADR-001`, migración `20261216_000001_invariantes_vacaciones` | BD real `telmasur` como fuente de verdad; cambios aditivos; `UNIQUE(ano,mes,dia)`. |
| D2 | `spec.md`, `tasks.md`, E2E | Matriz ADMIN/REVISOR aplicada en `@Roles` y servicios. |
| D3 | `src/dominio/vacaciones/vacacion.ts` | `estadoDe()` derivado; sin columna `estado`. |
| D4 | `contracts/openapi.yaml`, `vacaciones.controlador.ts` | Aprobar/revocar sin body variable (motivo opcional en revocar) y HTTP 200. |
| D5 | `src/aplicacion/servicios/dias-no-laborables.service.ts` | `ano/mes` opcionales; `diaValido` 1-31; catálogo sin acoplamiento a vacaciones. |
| D6 | `auth.module.ts`, `jose-verificador.ts`, `identidad.prisma.ts` | Validación local HS256; sin llamadas HTTP a `adminusuarios`. |
| D7 / ADR-002 | `docs/adr/ADR-002-conservar-aprobacion-al-revocar.md`, `vacaciones.prisma.ts` | Revocar conserva aprobación; transiciones protegidas en servicio con 409. |

## Pendiente known

- **T-062 (integración Testcontainers):** no ejecutado porque Docker no está disponible en este entorno (`docker info` falló). La cobertura equivalente registrada es unit tests de adaptadores Prisma + smoke real contra `telmasur`. Debe ejecutarse en CI con Docker antes de cerrar F1 del checklist.

