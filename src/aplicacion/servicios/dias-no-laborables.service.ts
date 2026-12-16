import {
  ErrorConflicto,
  ErrorNoEncontrado,
  ErrorProhibido,
  ErrorValidacion,
} from '../../dominio/errores/errores.js';
import {
  aRespuesta,
  diaValido,
  type DiaNoLaborableRespuesta,
} from '../../dominio/dias-no-laborables/dia-no-laborable.js';
import { tieneRol, type Principal, type Rol } from '../../dominio/seguridad/principal.js';
import type {
  DatosDiaNoLaborable,
  FiltrosDiasNoLaborables,
  RepositorioDiasNoLaborables,
} from '../puertos/dias-no-laborables.port.js';

export class ServicioDiasNoLaborables {
  constructor(private readonly repositorio: RepositorioDiasNoLaborables) {}

  async listar(
    filtros: FiltrosDiasNoLaborables,
    principal: Principal,
  ): Promise<{ datos: DiaNoLaborableRespuesta[] }> {
    this.exigirRol(principal, ['ADMIN', 'REVISOR']);
    const datos = await this.repositorio.listar(filtros);
    return { datos: datos.map(aRespuesta) };
  }

  async detalle(id: number, principal: Principal): Promise<DiaNoLaborableRespuesta> {
    this.exigirRol(principal, ['ADMIN', 'REVISOR']);
    const dia = await this.repositorio.buscarPorId(id);
    if (dia === null) throw new ErrorNoEncontrado('Día no laborable no encontrado.');
    return aRespuesta(dia);
  }

  async crear(datos: DatosDiaNoLaborable, principal: Principal): Promise<DiaNoLaborableRespuesta> {
    this.exigirRol(principal, ['ADMIN']);
    this.exigirDatoValido(datos);
    if (await this.repositorio.existe(datos.ano, datos.mes, datos.dia)) {
      throw new ErrorConflicto('Ya existe un día no laborable para esa fecha.');
    }
    return aRespuesta(await this.repositorio.crear(datos));
  }

  async editar(
    id: number,
    datos: DatosDiaNoLaborable,
    principal: Principal,
  ): Promise<DiaNoLaborableRespuesta> {
    this.exigirRol(principal, ['ADMIN']);
    this.exigirDatoValido(datos);

    const existente = await this.repositorio.buscarPorId(id);
    if (existente === null) throw new ErrorNoEncontrado('Día no laborable no encontrado.');
    if (await this.repositorio.existe(datos.ano, datos.mes, datos.dia, id)) {
      throw new ErrorConflicto('Ya existe un día no laborable para esa fecha.');
    }

    const actualizado = await this.repositorio.editar(id, datos);
    if (actualizado === null) throw new ErrorNoEncontrado('Día no laborable no encontrado.');
    return aRespuesta(actualizado);
  }

  async eliminar(id: number, principal: Principal): Promise<void> {
    this.exigirRol(principal, ['ADMIN']);
    if (!(await this.repositorio.eliminar(id))) {
      throw new ErrorNoEncontrado('Día no laborable no encontrado.');
    }
  }

  private exigirRol(principal: Principal, requeridos: readonly Rol[]): void {
    if (!tieneRol(principal, requeridos)) {
      throw new ErrorProhibido('Rol no autorizado para esta operación.');
    }
  }

  private exigirDatoValido(datos: DatosDiaNoLaborable): void {
    if (!diaValido(datos.ano, datos.mes, datos.dia)) {
      throw new ErrorValidacion('Los datos del día no laborable son inválidos.', [
        { campo: 'dia', mensaje: 'dia debe estar entre 1 y 31.', codigo: 'rango_invalido' },
      ]);
    }
  }
}
