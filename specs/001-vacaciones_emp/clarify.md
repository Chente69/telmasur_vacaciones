# Clarify — 001-vacaciones_emp

Registro de decisiones confirmadas (sin supuestos). Fuente: sesión SDD 2026-12-15/2026-12-16.

## Estado

- [x] D1 cerrado
- [x] D1.1 cerrado
- [x] D2 cerrado
- [x] D3 cerrado
- [x] D4 cerrado
- [x] D5 cerrado
- [x] D6 cerrado
- [x] D7 cerrado

## Decisiones

### D1 — Fuente de verdad del esquema
- **Decisión (D1-A):** BD real `telmasur` en este PC es la fuente de verdad. Los scripts en `docs/scripts/` son referencia; el modelo/contrato/spec se basa en la BD real.
- Evidencia: inspección real de `lone_schema.vacaciones_emp`, `lone_schema.dias_no_laborables`, `admin_schema.usuarios/roles/roles_usuario`.

### D1.1 — Reglas en BD / duplicado
- **Decisión (D1.1-B):** agregar reglas por migración **aditiva** donde sea seguro; resolver duplicado antes del UNIQUE.
- **D1.1-dup = A:** duplicado `(2026,12,25)` ids 7 (`S`) y 10 (`F`) => conservar **id=10 (F)**, eliminar **id=7 (S)**.
- **D1.1-checks (aprobados):**
  - `vacaciones_emp`: `chk_vaca_emp_rango_fechas` (`fecha_termina > fecha_inicio`); `chk_vaca_emp_pareja_aprobacion` (`(fecha_aprobacion IS NULL) = (id_usuario_aprueba IS NULL)`); `chk_vaca_emp_pareja_revocacion` (`(fecha_revocacion IS NULL) = (id_usuario_revoca IS NULL)`). `chk_vaca_emp_aprob_rev_excluyentes` **quedó descartado** por D7.
  - `dias_no_laborables`: tras limpieza, `UNIQUE (ano,mes,dia)`, `chk_dinol_mes` (`mes BETWEEN 1 AND 12`), `chk_dinol_dia` (`dia BETWEEN 1 AND 31`).
- Nota: los checks de pareja permiten NULL al crear (campos se diligencian después).

### D7 — Conservar auditoría de aprobación al revocar (2026-12-16)
- **Decisión:** revocar una solicitud aprobada **conserva** `fecha_aprobacion` e `id_usuario_aprueba`; solo se fijan `fecha_revocacion`, `id_usuario_revoca` y `motivo_revocacion` opcional.
- En consecuencia se descarta `chk_vaca_emp_aprob_rev_excluyentes` de D1.1; el estado derivado sigue siendo `revocada` cuando `fecha_revocacion IS NOT NULL`.
- Motivo: RF-023 indica que revocar no modifica otros campos y se preserva quién aprobó. Ver ADR-002.

### D2 — Matriz de permisos
- **vacaciones_emp / REVISOR:** crear solicitud propia (sistema fija `id_usuario` y `fecha_solicitud`; envía `fecha_inicio`,`fecha_termina`); listar/detalle **solo propias**; editar **solo propia y solo pendiente** (solo `fecha_inicio`,`fecha_termina`); **no** eliminar; **no** aprobar/revocar.
- **vacaciones_emp / ADMIN:** listar/detalle **todas**; **solo** consultar + aprobar + revocar (no crear/editar/eliminar).
- **dias_no_laborables / ADMIN:** CRUD completo (crear/editar/eliminar/consultar).
- **dias_no_laborables / REVISOR:** solo lectura (GET lista/detalle).

### D3 — Estados y reglas de negocio
- **D3-1:** Sin campo `estado` en BD. Estado lógico/calculado por completitud de campos (nulos al crear): `pendiente` = sin aprobación ni revocación; `aprobada` = `fecha_aprobacion/id_usuario_aprueba` diligenciados y sin revocación; `revocada` = `fecha_revocacion/id_usuario_revoca` diligenciados.
- **D3-1b:** No se distingue “cancelada/rechazada”; **cancelada = revocada**. Solo estados: `pendiente` / `aprobada` / `revocada`.
- **D3-2:** Se permite revocar una solicitud ya **aprobada**.
- **D3-3:** `fecha_inicio` y `fecha_termina` obligatorias; `fecha_termina > fecha_inicio` (mismo día no permitido).
- **D3-4 (A1):** Validar solape de rangos del mismo usuario contra solicitudes propias en estado `pendiente` o `aprobada`; ignorar `revocadas`. Aplica en **crear y editar**.
- **D3-5:** `dias_no_laborables` es solo catálogo (CRUD/lectura); no se valida rango de vacaciones contra él.
- **D3-6:** Conflictos (409): aprobar una ya aprobada o ya revocada; revocar una ya revocada; editar una no pendiente. Aprobar cuando ya hay revocación = conflicto (respaldado por check).
- **D3-motivo (B):** `motivo_revocacion` **opcional** al revocar (puede ser nulo/ausente).

### D4 — Contrato aprobar/revocar
- **Aprobar:** `POST /api/v1/vacaciones/{id}/aprobar`, sin body, solo ADMIN. Sistema fija `fecha_aprobacion=now()` e `id_usuario_aprueba=id usuario logueado`. Respuesta 200 con registro actualizado (incluye `estado`).
- **Revocar:** `POST /api/v1/vacaciones/{id}/revocar`, body opcional `{ "motivo_revocacion": "..." }` (acepta ausente/null/vacío), solo ADMIN. Sistema fija `fecha_revocacion=now()` e `id_usuario_revoca=id usuario logueado`. Respuesta 200 con registro actualizado (incluye `estado`).
- Errores: 404 no existe, 403 sin permiso/rol o cambio contraseña pendiente, 409 conflicto de estado/regla.

### D5 — `dias_no_laborables`
- **D5-1:** `UNIQUE(ano,mes,dia)`, `mes 1-12`, `dia 1-31` (validación simple), `tipo_dia` en `S/D/F`.
- **D5-2:** ADMIN puede crear, editar y eliminar.
- **D5-3:** `GET /api/v1/dias-no-laborables?ano=&mes=` filtros opcionales.
- **D5-4:** REVISOR solo lectura (GET lista/detalle).

### D6 — Integración auth (detalle)
- **D6 aprobado:** JWT Bearer emitido por adminusuarios; validar firma/exp con `JWT_SECRET` (HS256, `sub`=id usuario). `JWT_SECRET` obligatorio, sin default inseguro.
- Lookup por request en `admin_schema` (usuario + roles); rechazar si no existe o `esta_activo=false`.
- `debe_cambiar_contrasena=true` => bloquear endpoints protegidos de negocio con 403 `problem+json` indicando que debe cambiar contraseña en adminusuarios.
- Autorización por rol (`ADMIN`, `REVISOR`) según D2; sin rol requerido => 403.
- Endpoints públicos: solo health (`GET /health/live`, `GET /health/ready`). Resto requiere auth.
- Env mínimos: `DATABASE_URL`, `JWT_SECRET`, `PORT`, `CORS_ORIGIN`.
