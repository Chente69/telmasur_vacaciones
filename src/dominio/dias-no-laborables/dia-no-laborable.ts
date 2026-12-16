export const TIPOS_DIA = ['S', 'D', 'F'] as const;
export type TipoDia = (typeof TIPOS_DIA)[number];

export type DiaNoLaborable = {
  readonly id: number;
  readonly ano: number;
  readonly mes: number;
  readonly dia: number;
  readonly tipoDia: TipoDia;
};

export type DiaNoLaborableRespuesta = {
  id: number;
  ano: number;
  mes: number;
  dia: number;
  tipo_dia: TipoDia;
};

export function aRespuesta(dia: DiaNoLaborable): DiaNoLaborableRespuesta {
  return {
    id: dia.id,
    ano: dia.ano,
    mes: dia.mes,
    dia: dia.dia,
    tipo_dia: dia.tipoDia,
  };
}

export function diaValido(ano: number, mes: number, dia: number): boolean {
  if (!Number.isInteger(ano) || ano < 1900 || ano > 9999) return false;
  if (!Number.isInteger(mes) || mes < 1 || mes > 12) return false;
  // D5-1: validación simple (1-31), sin cálculo de días por mes.
  return Number.isInteger(dia) && dia >= 1 && dia <= 31;
}
