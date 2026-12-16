import type { EstadoVacacion, Vacacion } from '../../dominio/vacaciones/vacacion.js';

export const REPOSITORIO_VACACIONES = Symbol('RepositorioVacaciones');

export type FiltrosVacaciones = {
  readonly idUsuario?: number | undefined;
  readonly estado?: EstadoVacacion | undefined;
  readonly fechaInicioDesde?: string | undefined;
  readonly fechaInicioHasta?: string | undefined;
  readonly pagina: number;
  readonly porPagina: number;
};

export type DatosCrearVacacion = {
  readonly idUsuario: number;
  readonly fechaInicio: string;
  readonly fechaTermina: string;
};

export type DatosEditarVacacion = {
  readonly fechaInicio: string;
  readonly fechaTermina: string;
};

export type ResultadoTransicion =
  | { readonly tipo: 'ok'; readonly vacacion: Vacacion }
  | { readonly tipo: 'no-encontrado' }
  | { readonly tipo: 'conflicto'; readonly vacacion: Vacacion };

export interface RepositorioVacaciones {
  crear(datos: DatosCrearVacacion): Promise<Vacacion>;
  listar(filtros: FiltrosVacaciones): Promise<{ datos: Vacacion[]; total: number }>;
  buscarPorId(id: number): Promise<Vacacion | null>;
  editar(id: number, datos: DatosEditarVacacion, idUsuario: number): Promise<Vacacion | null>;
  aprobar(id: number, idActor: number): Promise<ResultadoTransicion>;
  revocar(id: number, idActor: number, motivo: string | null): Promise<ResultadoTransicion>;
  haySolape(
    idUsuario: number,
    inicio: string,
    termina: string,
    excluirId?: number,
  ): Promise<boolean>;
}
