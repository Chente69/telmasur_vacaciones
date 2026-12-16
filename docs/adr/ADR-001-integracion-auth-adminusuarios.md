# ADR-001 — Integración de autenticación/autorización con adminusuarios

- **Estado:** Aceptada (por decisiones D1-D6)
- **Fecha:** 2026-12-16
- **Decisores:** Usuario (product owner) + agente (SDD)
- **Relacionado:** `specs/001-vacaciones_emp/clarify.md` (D6), `docs/constitucion.md` (Principio 3)

## Contexto

`adminvacaciones` es un backend CRUD que se ejecuta en paralelo con `adminusuarios`. La constitución establece que la seguridad se apoya en `adminusuarios` y que el frontend obtiene credenciales/tokens desde el login de `adminusuarios`. Se requiere proteger endpoints de negocio por identidad y rol (`ADMIN`, `REVISOR`) usando la misma BD `telmasur` (esquemas `admin_schema` y `lone_schema`).

## Decisión

Adoptar **Opción A (D6): validación local de JWT + consulta de autorización en `admin_schema`**, sin llamadas HTTP a `adminusuarios`.

### Detalles normativos

1. **Entrada:** `Authorization: Bearer <access_token>` emitido por `adminusuarios`.
2. **Validación JWT:** verificar firma y expiración con `JWT_SECRET` (HS256), `sub` numérico = id de usuario. `JWT_SECRET` es obligatorio; no se permite default inseguro.
3. **Lookup por request (BD):** consultar `admin_schema.usuarios` + roles (`roles_usuario`/`roles`). Rechazar 401 si token inválido/vencido o usuario no existe/inactivo.
4. **Cambio de contraseña pendiente:** si `debe_cambiar_contrasena=true`, responder 403 `problem+json` indicando que debe cambiar contraseña en `adminusuarios` (este servicio no expone cambio de contraseña).
5. **Autorización:** RBAC por endpoint según matriz D2 (`ADMIN`, `REVISOR`). Falta de rol => 403.
6. **Transporte/errores:** errores RFC 9457 `application/problem+json`; no loggear tokens/secretos.
7. **Superficie pública:** solo `GET /health/live`, `GET /health/ready`.
8. **Configuración:** `DATABASE_URL`, `JWT_SECRET`, `PORT`, `CORS_ORIGIN`.

## Consecuencias

### Positivas
- Sin dependencia en runtime de la disponibilidad HTTP de `adminusuarios`.
- Decisión de autorización usa estado actual de BD (activo/roles/cambio contraseña), coherente con revocación administrativa.
- Patrón alineado con `adminusuarios` (JWT + DB lookup).

### Negativas / riesgos
- Duplicación de lógica de guard/JWT (mitigar con módulo compartido interno pequeño y pruebas de contrato de seguridad).
- Acoplamiento por secreto compartido (`JWT_SECRET`) y por esquema `admin_schema` (solo lectura).
- Requiere disciplina de rotación/configuración de secretos por entorno.

## Alternativas consideradas

- **B — Delegación HTTP a adminusuarios:** fuente única en runtime, pero agrega latencia y punto de falla de red/servicio.
- **C — Solo validar firma/claims localmente (sin lookup BD):** más simple/rápido, pero no refleja desactivación, cambio de rol ni `debe_cambiar_contrasena` hasta expiración.

## Notas de implementación

- Reusar forma de claims y manejo de errores coherente con adminusuarios.
- No confiar en roles del JWT sin validar existencia/estado/roles actuales en BD.
- Registrar `request_id`, `sub` (id usuario) y decisión de acceso solo como metadatos no sensibles cuando aplique.
