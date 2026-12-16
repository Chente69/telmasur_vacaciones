import type { DiaNoLaborable, TipoDia } from '../../dominio/dias-no-laborables/dia-no-laborable.js';

export const REPOSITORIO_DIAS_NO_LABORABLES = Symbol('RepositorioDiasNoLaborables');

export type FiltrosDiasNoLaborables = {
  readonly ano?: number | undefined;
  readonly mes?: number | undefined;
};

export type DatosDiaNoLaborable = {
  readonly ano: number;
  readonly mes: number;
  readonly dia: number;
  readonly tipoDia: TipoDia;
};

export interface RepositorioDiasNoLaborables {
  listar(filtros: FiltrosDiasNoLaborables): Promise<DiaNoLaborable[]>;
  buscarPorId(id: number): Promise<DiaNoLaborable | null>;
  crear(datos: DatosDiaNoLaborable): Promise<DiaNoLaborable>;
  editar(id: number, datos: DatosDiaNoLaborable): Promise<DiaNoLaborable | null>;
  eliminar(id: number): Promise<boolean>;
  existe(ano: number, mes: number, dia: number, excluirId?: number): Promise<boolean>;
}
