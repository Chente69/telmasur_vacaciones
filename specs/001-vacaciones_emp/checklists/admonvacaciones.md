# Checklist — admonvacaciones (seguridad y aceptación)

Proyecto: `001-vacaciones_emp` — API administración de vacaciones  
Fecha: 2026-12-16  
Referencia: `docs/constitucion.md` (Principio 3, 6, 8), `spec.md`, `contracts/openapi.yaml`, `ADR-001`, `ADR-002`.  
Estado: verificado el 2026-12-16. `[x]` = evidencia en pruebas/automatización o revisión registrada en `tasks.md`.

## A. Seguridad / Auth

- [x] A1. Endpoints de negocio requieren `Authorization: Bearer <JWT>` (excepto `/health/live`, `/health/ready`).
- [x] A2. JWT verificado localmente (HS256, `JWT_SECRET`, `exp`, `sub` numérico). Sin default inseguro.
- [x] A3. Lookup en BD por request: usuario existe y `esta_activo=true`; si no => 401.
- [x] A4. Se cargan roles desde `admin_schema.roles_usuario/roles` y se aplica RBAC.
- [x] A5. `debe_cambiar_contrasena=true` => 403 problem+json indicando cambio de contraseña en `adminusuarios`.
- [x] A6. Sin rol requerido => 403.
- [x] A7. No hay llamadas HTTP a `adminusuarios` para validar sesión (D6-A).
- [x] A8. No se exponen endpoints de login/cambio/reset de contraseña.

## B. Autorización funcional (D2)

- [x] B1. REVISOR crea solicitud propia (sistema fija `id_usuario`, `fecha_solicitud`).
- [x] B2. REVISOR lista/detalle solo propias (no revela ajenas).
- [x] B3. REVISOR edita solo propia y solo `pendiente` (solo fechas).
- [x] B4. REVISOR no elimina vacaciones.
- [x] B5. REVISOR no aprueba/revoca.
- [x] B6. REVISOR solo lectura en `dias_no_laborables`.
- [x] B7. ADMIN lista/detalle todas las vacaciones.
- [x] B8. ADMIN solo consultar + aprobar + revocar vacaciones (no crear/editar/eliminar).
- [x] B9. ADMIN CRUD completo en `dias_no_laborables`.

## C. Reglas de negocio vacaciones (D3/D4)

- [x] C1. `fecha_inicio` y `fecha_termina` obligatorias; `fecha_termina > fecha_inicio`.
- [x] C2. Estado lógico calculado (sin campo en BD): `pendiente|aprobada|revocada`.
- [x] C3. “Cancelada/rechazada” no se distinguen: = `revocada`.
- [x] C4. Aprobar: acción unitaria, solo pendiente, solo ADMIN; set `fecha_aprobacion=now()` + `id_usuario_aprueba` actor; responde **200** (contrato/spec).
- [x] C5. Revocar: acción unitaria, solo ADMIN; permitido desde `pendiente` o `aprobada`; prohibido si `revocada`; responde **200** (contrato/spec).
- [x] C6. Revocar setea `fecha_revocacion=now()` + `id_usuario_revoca` actor + `motivo_revocacion` opcional, conservando aprobación (ADR-002).
- [x] C7. Si revocada no se puede aprobar; aprobada no se aprueba de nuevo; revocada no se revoca de nuevo.
- [x] C8. Solape validado en crear/editar para mismo usuario contra `pendiente/aprobada`; ignora `revocadas`.
- [x] C9. `dias_no_laborables` no bloquea registro de vacaciones.
- [x] C10. Cliente no puede fijar `id_usuario`, `fecha_solicitud`, campos aprobación/revocación.

## D. Datos / migraciones (D1/D1.1)

- [x] D1. Modelo respeta BD real `telmasur` (nombres/tipos/columnas existentes).
- [x] D2. Cambios solo aditivos y versionados (`prisma/migrations`).
- [x] D3. Limpieza duplicado `dias_no_laborables (2026-12-25)`: conservar id=10 (F), eliminar id=7 (S) antes de UNIQUE.
- [x] D4. Constraints aplicados: UNIQUE `(ano,mes,dia)`, `chk_dinol_mes`, `chk_dinol_dia`, `chk_vaca_emp_rango_fechas`, `chk_vaca_emp_pareja_aprobacion`, `chk_vaca_emp_pareja_revocacion`. Según D7/ADR-002 **no** se aplica `chk_vaca_emp_aprob_rev_excluyentes`.
- [x] D5. Sin cambios destructivos en `admin_schema`.

## E. Contrato / errores / observabilidad

- [x] E1. `contracts/openapi.yaml` actualizado y consistente con implementación (Spectral 0 errores/0 warnings; aprobar/revocar 200).
- [x] E2. Errores RFC 9457 `application/problem+json` (`type,title,status,detail,instance`, `errores[]`).
- [x] E3. Códigos: 400/401/403/404/409/422/500 según `spec.md`.
- [x] E4. Logs JSON (pino) sin JWT/secretos/datos sensibles.
- [x] E5. `/health/live` y `/health/ready` públicos; ready valida DB (200 ok / 503 problem+json).

## F. Calidad / DoD

- [ ] F1. Pruebas unitarias + E2E + contrato completas; **integración Testcontainers pendiente**: Docker no disponible en este entorno. Verificado en su lugar con adaptadores Prisma falsos + smoke real contra `telmasur` (T-062 parcial).
- [x] F2. Cobertura >=90% dominio/aplicación y >=80% total (87.5% statements, 81.27% branches, 90.26% functions, 87.92% lines globales; umbrales en `vitest.config.ts`).
- [x] F3. `npm audit --audit-level=high` sin altas/críticas (6 moderadas transitivas; exit 0).
- [x] F4. Lockfile versionado y validado con `npm ci --dry-run --no-audit --no-fund` (exit 0). No se re-ejecutó `npm ci` real para no alterar el entorno de trabajo.
- [x] F5. `quickstart.md` y `trazabilidad.md` actualizados.
- [x] F6. CORS parametrizado por `CORS_ORIGIN`.
- [x] F7. Secrets solo por variables de entorno / secret store.
