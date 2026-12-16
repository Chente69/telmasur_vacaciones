# Modelo de datos — 001-vacaciones_emp

- **Fecha:** 2026-12-16
- **Fuente de verdad:** BD real `telmasur` (D1-A), inspeccionada 2026-12-16.
- **Esquemas:** `lone_schema` (dominio vacaciones), `admin_schema` (identidad/roles, propiedad de adminusuarios).

## 1. Entidades de `admin_schema` (referencia, no gestionadas por este servicio)

### `admin_schema.usuarios` (referencia)
Campos relevantes para integración: `id` (int4 PK), `email`, `esta_activo` (bool), `debe_cambiar_contrasena` (bool). El servicio solo lee para authz.

### `admin_schema.roles` / `admin_schema.roles_usuario` (referencia)
Relación N:M por `roles_usuario(usuario_id, role_id)`. Roles usados por reglas: `ADMIN`, `REVISOR`.

## 2. Entidad `lone_schema.vacaciones_emp`

Registro de solicitud/periodo vacacional de un usuario.

| Campo | Tipo BD (real) | Nulo | Default | Regla |
|---|---|---:|---|---|
| id | integer (serial) | NO | nextval | PK. Identificador. |
| id_usuario | integer | NO | — | FK `admin_schema.usuarios.id`. Usuario solicitante (dueño). Lo fija el sistema al crear (usuario autenticado). |
| fecha_solicitud | timestamptz | NO | now() | La fija el sistema al crear. |
| fecha_inicio | date | NO | — | Inicio de vacaciones. Editable por REVISOR dueño solo en pendiente. |
| fecha_termina | date | NO | — | Fin de vacaciones. Debe ser > `fecha_inicio`. Editable por REVISOR dueño solo en pendiente. |
| id_usuario_revoca | integer | SÍ | — | FK `admin_schema.usuarios.id`. Lo fija el sistema al revocar (ADMIN logueado). NULL al crear. |
| fecha_revocacion | timestamptz | SÍ | — | La fija el sistema al revocar. NULL al crear. |
| motivo_revocacion | varchar(200) | SÍ | — | Opcional (D3-motivo B). Solo relevante en revocación. |
| id_usuario_aprueba | integer | SÍ | — | FK `admin_schema.usuarios.id`. Lo fija el sistema al aprobar (ADMIN logueado). NULL al crear. |
| fecha_aprobacion | timestamptz | SÍ | — | La fija el sistema al aprobar. NULL al crear. |

### Constraints reales
- `pk_vaca_empl` PRIMARY KEY (`id`).
- `id_usuario_solicita` FK (`id_usuario`) -> `admin_schema.usuarios(id)`.
- `id_usuario_aprueba` FK (`id_usuario_aprueba`) -> `admin_schema.usuarios(id)`.
- `id_usuario_revoca` FK (`id_usuario_revoca`) -> `admin_schema.usuarios(id)`.

### Constraints a agregar (migración aditiva, D1.1-B)
- `chk_vaca_emp_rango_fechas`: `fecha_termina > fecha_inicio`.
- `chk_vaca_emp_aprob_rev_excluyentes`: **descartado por D7/ADR-002**; al revocar una aprobada se conservan los campos de aprobación.
- `chk_vaca_emp_pareja_aprobacion`: `(fecha_aprobacion IS NULL) = (id_usuario_aprueba IS NULL)`.
- `chk_vaca_emp_pareja_revocacion`: `(fecha_revocacion IS NULL) = (id_usuario_revoca IS NULL)`.

### Estado lógico (no almacenado, D3-1/D3-1b)
Derivado, expuesto como `estado` en JSON:

| Estado | Condición |
|---|---|
| `pendiente` | `fecha_aprobacion IS NULL AND fecha_revocacion IS NULL` |
| `aprobada` | `fecha_aprobacion IS NOT NULL AND fecha_revocacion IS NULL` |
| `revocada` | `fecha_revocacion IS NOT NULL` |

Reglas: no existe estado `cancelada`/`rechazada` diferenciado; **cancelada = revocada**. Pueden coexistir campos de aprobación y revocación (D7); el estado es `revocada` en cuanto existe `fecha_revocacion`.

### Invariantes de negocio
- **RN-VE-01 (rango):** `fecha_termina > fecha_inicio` (mismo día no permitido). Validar en servicio y BD.
- **RN-VE-02 (propiedad):** REVISOR solo opera sobre registros donde `id_usuario` = usuario autenticado.
- **RN-VE-03 (creación):** al crear, `id_usuario` y `fecha_solicitud` los fija el sistema; campos de aprobación/revocación deben quedar NULL.
- **RN-VE-04 (edición):** solo registro en estado `pendiente`; solo campos `fecha_inicio`, `fecha_termina`.
- **RN-VE-05 (no eliminación):** no se elimina `vacaciones_emp` (sin endpoint DELETE).
- **RN-VE-06 (aprobación unitaria):** solo ADMIN; solo si `pendiente`; setea únicamente `fecha_aprobacion=now()` e `id_usuario_aprueba=actor`. No modifica otros campos.
- **RN-VE-07 (revocación unitaria):** solo ADMIN; solo si `pendiente` o `aprobada` (D3-2=A); setea únicamente `fecha_revocacion=now()`, `id_usuario_revoca=actor`, `motivo_revocacion` (opcional). No modifica otros campos.
- **RN-VE-08 (exclusión):** si revocada, no se puede aprobar. Si aprobada, no se puede aprobar de nuevo. Si revocada, no se puede revocar de nuevo.
- **RN-VE-09 (solape, D3-4 A1):** al crear/editar, el rango `[fecha_inicio, fecha_termina]` (date) no debe solaparse con otras solicitudes del mismo `id_usuario` en estado `pendiente` o `aprobada`; se ignoran `revocadas`. Solape existe cuando `nuevo_inicio <= existente_termina AND nuevo_termina >= existente_inicio`.
- **RN-VE-10 (auditoría de actor/tiempo):** fechas de aprobación/revocación provienen de reloj del sistema (BD `now()`/app UTC); actor proviene de identidad autenticada.

## 3. Entidad `lone_schema.dias_no_laborables`

Catálogo de días no laborables (sábado/domingo/feriado).

| Campo | Tipo BD (real) | Nulo | Default | Regla |
|---|---|---:|---|---|
| id | integer (serial) | NO | nextval | PK. |
| ano | smallint | NO | — | Año. |
| mes | smallint | NO | — | 1..12. |
| dia | smallint | NO | — | 1..31 (validación simple). |
| tipo_dia | varchar(2) | NO | — | `S`=Sábado, `D`=Domingo, `F`=Festivo. |

### Constraints reales
- `pk_dinol` PRIMARY KEY (`id`).
- `chk_dinol_tipo`: `tipo_dia IN ('S','D','F')`.

### Constraints a agregar (migración aditiva, D1.1-B)
- `uq_dias_no_laborables_fecha` UNIQUE (`ano`,`mes`,`dia`) — **requiere limpieza previa**: eliminar id=7 (`2026-12-25`,`S`), conservar id=10 (`F`) (D1.1-dup=A).
- `chk_dinol_mes`: `mes BETWEEN 1 AND 12`.
- `chk_dinol_dia`: `dia BETWEEN 1 AND 31`.

### Invariantes de negocio
- **RN-DNL-01 (unicidad):** una sola fila por fecha calendario (`ano,mes,dia`).
- **RN-DNL-02 (tipo):** solo `S`, `D`, `F`.
- **RN-DNL-03 (rango):** mes 1-12, día 1-31 (validación simple; no calendario estricto por mes/bisiesto, salvo ajuste futuro).
- **RN-DNL-04 (uso):** catálogo informativo; no bloquea registro de vacaciones (D3-5=A).

## 4. Relaciones (resumen)

```text
admin_schema.usuarios (1) <--(id_usuario)--------- (N) lone_schema.vacaciones_emp
admin_schema.usuarios (1) <--(id_usuario_aprueba) (N) lone_schema.vacaciones_emp
admin_schema.usuarios (1) <--(id_usuario_revoca)  (N) lone_schema.vacaciones_emp
admin_schema.usuarios (N) <->(roles_usuario)<-> (N) admin_schema.roles
lone_schema.dias_no_laborables (catálogo independiente)
```

## 5. Fuera de modelo / no asumido

- No se crea campo `estado` ni campo para distinguir cancelada/rechazada.
- No se modela saldo de días de vacaciones.
- No se modelan flujos multi-aprobador.
- No se modifica esquema `admin_schema` (solo lectura).
