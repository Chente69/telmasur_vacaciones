# ADR-002 — Conservar la aprobación al revocar una solicitud

- Estado: Aceptado (2026-12-16)
- Contexto: `001-vacaciones_emp`, decisión D7.

## Contexto

La migración aditiva D1.1-B propuso `chk_vaca_emp_aprob_rev_excluyentes`
(`NOT (fecha_aprobacion IS NOT NULL AND fecha_revocacion IS NOT NULL)`).
Sin embargo, D3-2/RF-023 permiten revocar una solicitud **aprobada** y establecen
que la revocación no modifica otros campos.

## Decisión

Revocar conserva `fecha_aprobacion` e `id_usuario_aprueba`. Solo se fijan
`fecha_revocacion`, `id_usuario_revoca` y `motivo_revocacion` (opcional).
En consecuencia **no** se crea el constraint de exclusividad. El estado derivado
se mantiene: `revocada` si `fecha_revocacion IS NOT NULL`.

## Alternativas consideradas

1. Mantener el constraint y limpiar los campos de aprobación al revocar.
   - Rechazada: contradice RF-023 y pierde auditoría del aprobador.
2. Conservar aprobación y descartar el constraint (seleccionada).
   - Cumple RF-023 y conserva historial; la transición se protege en servicio.

## Consecuencias

- La BD ya no impide la coexistencia de aprobación y revocación; el servicio debe
  rechazar aprobar una solicitud revocada y revocar una ya revocada con 409.
- Se mantienen los checks de pareja y de rango.
- Se actualizan `clarify.md`, `modelo-datos.md`, `spec.md`, `tasks.md` y checklist.
