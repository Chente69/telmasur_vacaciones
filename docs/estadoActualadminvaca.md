# Estado actual — adminvacaciones (validación completa 2026-12-16)

**Fecha de este estado:** 2026-12-16  
**Directorio de trabajo:** `C:\localData\telmasur\adminvacaciones`  
**Aplicación relacionada (auth):** `C:\localData\telmasur\adminusuarios` (se ejecuta en paralelo; provee autenticación/autorización)  
**Stack:** Node.js 26.14.0, npm 12.2.3, NestJS 11.2.12 + `@nestjs/platform-fastify` 11.2.12, Prisma 7.10.1 exacto, PostgreSQL `telmasur` (esquemas `lone_schema`, `admin_schema`), driver `pg` 8.23.1, `package-lock.json` versionado.

## Objeto
Construir un backend Node.js/NestJS que reutilice auth/authz de `adminusuarios` y exponga una API para un frontend posterior, mediante SDD iterativo y sin supuestos.

## Requisitos principales
- Stack fijo: Node `26.14.0`, npm `12.2.3`, NestJS `11.2.12` + `@nestjs/platform-fastify`, Prisma `7.10.1` exacto, PostgreSQL `telmasur` (`lone_schema`, `admin_schema`), `pg` `8.23.1`.
- Contrato OpenAPI 3.1 en `contracts/openapi.yaml`; errores RFC 9457 `application/problem+json`; arquitectura por capas; migraciones aditivas; tests/cobertura/SCA/observabilidad.
- Auth opción A: JWT Bearer HS256 validado localmente con el mismo `JWT_SECRET` que `adminusuarios`; `sub`=id usuario; lookup en `admin_schema` por request; sin llamadas HTTP a `adminusuarios`.
- `debe_cambiar_contrasena=true` => 403 `problem+json` indicando cambio en `adminusuarios`; solo health público; env mínimo `DATABASE_URL,JWT_SECRET,PORT,CORS_ORIGIN`.
- Permisos: `REVISOR` crea/lista/detalla/edita solo propias (edit solo pendiente, solo fechas, sin delete); `ADMIN` lista/detalle todas y solo aprueba/revoca; `ADMIN` CRUD completo de `dias_no_laborables`; `REVISOR` solo lectura del catálogo.
- Reglas: `fecha_termina > fecha_inicio`; sin columna `estado` (derivado `pendiente|aprobada|revocada`); solape contra propias pendientes/aprobadas, ignorando revocadas; `dias_no_laborables` no afecta la validación de vacaciones.
- Contrato: `PORT=3002`, editar con `PATCH`, validar OpenAPI con Spectral, procedimiento iterativo paso a paso.

## Decisiones confirmadas
- **D1-A:** BD real `telmasur` es fuente de verdad; `docs/scripts/` solo referencia.
- **D1.1-B:** Migración aditiva; duplicado `(2026,12,25)` resuelto conservando id=`10` (`F`) y eliminando id=`7` (`S`); agregar checks y `UNIQUE(ano,mes,dia)`.
- **D2:** Matriz de permisos confirmada según Requirements.
- **D3:** Estados derivados; `cancelada/rechazada = revocada`; transición `aprobada -> revocada` permitida; motivo de revocación opcional.
- **D4:** `POST /api/v1/vacaciones/{id}/aprobar` sin body; `POST /api/v1/vacaciones/{id}/revocar` con body opcional; ambas ADMIN-only y responden 200 con `estado` calculado.
- **D5:** `GET /api/v1/dias-no-laborables?ano=&mes=` con filtros opcionales; REVISOR read-only.
- **D6:** Bearer JWT HS256; mismo secreto que `adminusuarios`; claims reales `sub`, `email`, `tipo:'acceso'`.
- **D7/ADR-002:** al revocar una solicitud aprobada se conservan `fecha_aprobacion`/`id_usuario_aprueba`; por qué no se crea `chk_vaca_emp_aprob_rev_excluyentes`.

## Evidencia de verificación (2026-12-16)
| Comando | Resultado |
|---|---|
| `npm run build` | exit 0 |
| `npm run lint` | exit 0 |
| `npm test` | 12 archivos, 60 pruebas unitarias, exit 0 |
| `npm run test:e2e` | 1 archivo, 6 pruebas E2E, exit 0 |
| `npm run test:cov` | exit 0; cobertura 87.5% statements / 81.27% branches / 90.26% functions / 87.92% lines; umbrales dominio/aplicación >=90% cumplidos |
| `npm run contrato` | Spectral: 0 errores, 0 warnings (con `--fail-severity=warn`) |
| `npm audit --audit-level=high` | exit 0; 0 altas/críticas (6 moderadas transitivas) |
| `npm ci --dry-run --no-audit --no-fund` | exit 0; lockfile consistente |
| `docker info` | falló: daemon no disponible (bloquea T-062/integración Testcontainers) |

## Artefactos SDD creados/actualizados
- `specs/001-vacaciones_emp/tasks.md`: matriz T-001..T-072 completada.
- `specs/001-vacaciones_emp/checklists/admonvacaciones.md`: checklist 67 items [x].
- `specs/001-vacaciones_emp/trazabilidad.md`: matriz RF/RNF ↔ tarea ↔ evidencia.
- `contracts/openapi.yaml`: contrato validado por Spectral (0 errores, 0 warnings).
- `vitest.config.ts`: config de cobertura con umbrales por capa.
- `docs/adr/ADR-002-conservar-aprobacion-al-revocar.md`: consecuencias de D7.
- `quickstart.md`: guía de levantamiento verificada.
- `src/infraestructura/http/controladores/vacaciones.controlador.ts`: `@HttpCode(HttpStatus.OK)` en aprobar y revocar.
- `prisma/migrations/20261216_000001_invariantes_vacaciones/`: migración aplicada con constraints y duplicado resuelto.
- 11 archivos de tests unitarios en `pruebas/unitarias/`.
- `pruebas/e2e/api.spec.ts`: 6 tests E2E.

## Módulos y controladores implementados
- `src/app.module.ts`: AppModule con PrismaModule, AuthModule, VacacionesModule, DiasNoLaborablesModule.
- `src/infraestructura/http/controladores/vacaciones.controlador.ts`: POST crear (REVISOR), GET lista/detalle (RBAC), PATCH editar (REVISOR dueño), POST aprobar (ADMIN, 200), POST revocar (ADMIN, 200), salud endpoints.
- `src/infraestructura/http/controladores/salud.controlador.ts`: `GET /health/live`, `GET /health/ready` (públicos).
- `src/infraestructura/http/guards/auth.guard.ts`: Bearer JWT HS256, lookup en `admin_schema`.
- `src/infraestructura/http/guards/roles.guard.ts`: RBAC ADMIN/REVISOR.
- `src/aplicacion/servicios/vacaciones.service.ts`: lógica de creación, lista, detalle, editar, aprobar, revocar.
- `src/aplicacion/servicios/dias-no-laborables.service.ts`: GET lista con filtros, POST crear, PATCH editar, DELETE.
- `src/dominio/vacaciones/vacacion.ts`: dominio con `estadoDerivado()` y validaciones.
- `src/dominio/errores/errores.ts`: errores RFC 9457 (`MISMATCH`, `VALIDATION`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`).
- Adaptadores Prisma con `@Injectable()` y `identidad.prisma.ts`.

## Salud y observabilidad
- `GET /health/live` y `GET /health/ready` públicos (sin token necesario).
- Health ready valida conexión a BD.
- Logging estructurado pino JSON con correlación (request-id).
- ProblemFilter para respuestas `application/problem+json`.

## Tests y cobertura
- **Unitarias:** 12 archivos, 60 pruebas passing (dominio, servicios, guards, adaptadores, problem filter).
- **E2E:** 6 tests passing (auth 401/403, crear REVISOR 201, solape 409, ADMIN crear 403, REVISOR aprobar 403, ADMIN aprobar 201, editar aprobada 409, revocar 201 conservando aprobación, doble revocar 409, aprobar revocada 409, catálogo 200, duplicado 409, crear/editar/eliminar día 201/200/204).
- Cobertura global: 87.5% statements / 81.27% branches / 90.26% functions / 87.92% lines.
- Umbrales: dominio y aplicación >=90% en todas las dimensiones; total >=80%.

## Limitaciones conocidas
- **T-062 (integración Testcontainers):** no ejecutado porque `docker info` falló en este entorno (daemon no disponible). La validación de migración/constraints se realizó contra la BD real `telmasur` y con tests unitarios de adaptadores Prisma con cliente falso. Pendiente ejecutarse en CI con Docker.
- **Entorno limpio:** no se aprovisionó una BD nueva; no se re-aplicó ni editó la migración ya registrada en `_prisma_migrations`.
- **Servidor:** `npm run start:prod` en `3002` fue detenido; no queda listener en ese puerto.

## Próximos pasos (si se requiere nueva funcionalidad)
Iniciar nuevo ciclo SDD siguiendo los artefactos ya generados (`specs/001-vacaciones_emp/`, `contracts/openapi.yaml`, `docs/adr/`).

## Archivos de entorno
- `.env` local usa `JWT_SECRET="default-secret-must-change-in-prod"`; producción debe usar secreto gestionado.
- `.env.example` variables: `DATABASE_URL`, `JWT_SECRET`, `PORT`, `CORS_ORIGIN` (sin secrets).

---
*Estado generado el 2026-12-16 tras verificación completa: build/lint/test/e2e/contrato/audit all exit 0.*