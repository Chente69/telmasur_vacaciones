# Plan técnico — 001-vacaciones_emp

- **Fecha:** 2026-12-16
- **Estado:** Borrador (derivado de D1-D6)
- **Spec:** `specs/001-vacaciones_emp/spec.md`
- **Contrato:** `contracts/openapi.yaml` (a validar)
- **Constitución:** `docs/constitucion.md`

## 1. Objetivo

Implementar API REST NestJS + Fastify para CRUD de `lone_schema.dias_no_laborables` y gestión de `lone_schema.vacaciones_emp` (crear/listar/detalle/editar pendiente + aprobar/revocar), con auth local JWT integrada a `admin_schema`.

## 2. Arquitectura (capas)

```text
http (controllers/DTO/guards/problem+json)
  -> aplicacion (casos de uso/servicios, validación de reglas de negocio)
    -> dominio (entidades, VOs, reglas: estado, solape, transiciones)
      <- puertos (repositorios, reloj, contexto auth)
        <- infraestructura (Prisma repos, config env, prisma client, pino)
          -> PostgreSQL telmasur (lone_schema + admin_schema lectura)
```

Regla de dependencia: `dominio` no importa Nest/Prisma/HTTP.

## 3. Módulos previstos

- `salud`: `/health/live`, `/health/ready`.
- `auth`: guard JWT + guard de sesión/`debe_cambiar_contrasena` + guard de roles (patrón adminusuarios).
- `vacaciones`: controlador/servicio/repositorio para `vacaciones_emp`.
- `dias-no-laborables`: controlador/servicio/repositorio para `dias_no_laborables`.
- `comun`: filtro RFC9457, validación, request-id/logging, paginación.

## 4. Integración auth (D6 / ADR-001)

- `AuthGuard`: Bearer + `jose.jwtVerify` con `JWT_SECRET`; carga usuario+roles desde BD; inyecta `request.user` (`id,email,roles,debe_cambiar_contrasena`).
- `SesionGuard`/regla: bloquea 403 problem+json si `debe_cambiar_contrasena=true`.
- `RoleGuard` + decorador `@Roles(...)`.
- Sin endpoint de cambio de contraseña en este servicio.

## 5. Modelo de datos y persistencia

- Prisma schema con datasource PostgreSQL y schemas `lone_schema,admin_schema`.
- Modelos mapeados a tablas reales (D1-A): `vacaciones_emp`, `dias_no_laborables`; modelos de lectura mínimos para auth (`usuarios`, `roles`, `roles_usuario`) o consultas raw/Prisma tipadas limitadas al puerto.
- Migraciones aditivas (D1.1-B):
  1. limpieza de dato: eliminar duplicado `dias_no_laborables (2026-12-25)` id=7, conservar id=10.
  2. constraints `dias_no_laborables`: UNIQUE `(ano,mes,dia)`, CHECK mes 1-12, CHECK dia 1-31.
  3. constraints `vacaciones_emp`: rango fechas, exclusión aprob/rev, coherencia parejas.
- No modificar tablas `admin_schema`.

## 6. Reglas clave de aplicación

- Estado calculado en proyección de respuesta (no persistido): `pendiente|aprobada|revocada`.
- Crear vacaciones (REVISOR): toma actor como `id_usuario`, fija `fecha_solicitud=now()`, fuerza campos aprobación/revocación a null.
- Editar vacaciones (REVISOR): solo dueño + pendiente; solo `fecha_inicio`,`fecha_termina`; revalida rango y solape.
- Aprobar (ADMIN): transacción atómica; condición estado pendiente; set `fecha_aprobacion=now()`, `id_usuario_aprueba=actor`.
- Revocar (ADMIN): transacción atómica; permitido pendiente/aprobada; prohibido revocada; set `fecha_revocacion=now()`, `id_usuario_revoca=actor`, `motivo_revocacion` opcional.
- Solape (D3-4 A1): al crear/editar, rechazar si existe otra solicitud del mismo usuario con estado pendiente/aprobada que solape (`nuevo_inicio <= existente_termina AND nuevo_termina >= existente_inicio`), excluyendo el propio id en edición. Ignora revocadas.
- `dias_no_laborables`: CRUD ADMIN; lectura REVISOR/ADMIN; sin efecto sobre validación de vacaciones.

## 7. Contrato API (resumen)

- Base: `/api/v1` (negocio) + `/health/*`.
- JSON `snake_case`. Errores `application/problem+json`.
- Vacaciones:
  - `GET /api/v1/vacaciones` (ADMIN todas con filtros; REVISOR propias)
  - `POST /api/v1/vacaciones` (REVISOR)
  - `GET /api/v1/vacaciones/{id}` (ADMIN cualquiera; REVISOR propia)
  - `PATCH /api/v1/vacaciones/{id}` (REVISOR propia pendiente)
  - `POST /api/v1/vacaciones/{id}/aprobar` (ADMIN)
  - `POST /api/v1/vacaciones/{id}/revocar` (ADMIN)
- Días no laborables:
  - `GET /api/v1/dias-no-laborables?ano=&mes=` (ADMIN/REVISOR)
  - `POST /api/v1/dias-no-laborables` (ADMIN)
  - `GET /api/v1/dias-no-laborables/{id}` (ADMIN/REVISOR)
  - `PATCH /api/v1/dias-no-laborables/{id}` (ADMIN)
  - `DELETE /api/v1/dias-no-laborables/{id}` (ADMIN)

## 8. Errores y observabilidad

- Filtro global de excepciones -> RFC 9457 (`type,title,status,detail,instance`, `errores[]` para validación).
- Mapear conflictos Prisma/BD (unique/FK/check) a 409/422 según caso.
- Pino JSON con `request_id`; no loggear Authorization/JWT/secretos.
- Health ready con chequeo DB.

## 9. Configuración

Variables (sin secretos en repo):
- `DATABASE_URL` (obligatoria)
- `JWT_SECRET` (obligatoria, sin default inseguro)
- `PORT` (default razonable, ej. 3001 para no chocar con adminusuarios)
- `CORS_ORIGIN` (obligatoria, orígenes exactos separados por coma)

## 10. Pruebas (DoD)

- Unitarias: reglas dominio/servicio (estado, solape, transiciones, ownership, RBAC).
- Integración: Prisma + PostgreSQL (Testcontainers) para constraints/migraciones/repos.
- E2E/contrato: endpoints contra OpenAPI, auth/403/401/409/422.
- Cobertura: >=90% dominio/aplicación, >=80% total.
- SCA: `npm audit`/SCA sin altas-críticas.

## 11. Riesgos y mitigaciones

- **Duplicado DNL bloquea UNIQUE:** limpieza previa controlada (D1.1-dup A).
- **Carrera en solape:** validar en transacción; considerar constraint/index/estrategia adicional si se detecta en pruebas.
- **Desalineación JWT con adminusuarios:** fijar contrato de claims (`sub`) y pruebas con token real de fixture.
- **Drift de esquema:** basar Prisma en BD real (D1-A) y migraciones aditivas.

## 12. Entregables de esta fase

- Código backend + Prisma schema/migrations + OpenAPI + pruebas + docs SDD + `.env.example` + quickstart.
- Sin frontend. 
