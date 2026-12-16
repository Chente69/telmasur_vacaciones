-- Migración aditiva (D1.1-B / ADR-002). No crea ni reemplaza tablas existentes.
-- La BD real `telmasur` es la fuente de verdad.

-- 1) Limpieza puntual del duplicado confirmado el 2026-12-16:
--    se conserva id=10 (F) y se elimina id=7 (S) para (2026,12,25).
DELETE FROM lone_schema.dias_no_laborables
WHERE id = 7
  AND ano = 2026 AND mes = 12 AND dia = 25
  AND tipo_dia = 'S';

-- 2) Invariantes de vacaciones_emp.
--    Nota (ADR-002): NO se añade chk_vaca_emp_aprob_rev_excluyentes.
--    Revocar una solicitud aprobada conserva los campos de aprobación para auditoría;
--    el estado derivado se resuelve por fecha_revocacion.
ALTER TABLE lone_schema.vacaciones_emp
  ADD CONSTRAINT chk_vaca_emp_rango_fechas
    CHECK (fecha_termina > fecha_inicio) NOT VALID,
  ADD CONSTRAINT chk_vaca_emp_pareja_aprobacion
    CHECK ((fecha_aprobacion IS NULL) = (id_usuario_aprueba IS NULL)) NOT VALID,
  ADD CONSTRAINT chk_vaca_emp_pareja_revocacion
    CHECK ((fecha_revocacion IS NULL) = (id_usuario_revoca IS NULL)) NOT VALID;

ALTER TABLE lone_schema.vacaciones_emp VALIDATE CONSTRAINT chk_vaca_emp_rango_fechas;
ALTER TABLE lone_schema.vacaciones_emp VALIDATE CONSTRAINT chk_vaca_emp_pareja_aprobacion;
ALTER TABLE lone_schema.vacaciones_emp VALIDATE CONSTRAINT chk_vaca_emp_pareja_revocacion;

-- 3) Invariantes del catálogo dias_no_laborables.
ALTER TABLE lone_schema.dias_no_laborables
  ADD CONSTRAINT chk_dinol_mes CHECK (mes BETWEEN 1 AND 12) NOT VALID,
  ADD CONSTRAINT chk_dinol_dia CHECK (dia BETWEEN 1 AND 31) NOT VALID;

ALTER TABLE lone_schema.dias_no_laborables VALIDATE CONSTRAINT chk_dinol_mes;
ALTER TABLE lone_schema.dias_no_laborables VALIDATE CONSTRAINT chk_dinol_dia;

ALTER TABLE lone_schema.dias_no_laborables
  ADD CONSTRAINT uq_dinol_ano_mes_dia UNIQUE (ano, mes, dia);
