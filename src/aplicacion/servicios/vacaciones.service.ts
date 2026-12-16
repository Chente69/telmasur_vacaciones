import {
  ErrorConflicto,
  ErrorNoEncontrado,
  ErrorProhibido,
  ErrorValidacion,
} from '../../dominio/errores/errores.js';
import { tieneRol, type Principal, type Rol } from '../../dominio/seguridad/principal.js';
import {
  aRespuesta,
  rangoValido,
  estadoDe,
  type VacacionRespuesta,
} from '../../dominio/vacaciones/vacacion.js';
import type {
  DatosCrearVacacion,
  DatosEditarVacacion,
  FiltrosVacaciones,
  RepositorioVacaciones,
} from '../puertos/vacaciones.port.js';

export type PaginaVacaciones = {
  datos: VacacionRespuesta[];
  meta: { pagina: number; por_pagina: number; total: number };
};

export class ServicioVacaciones {
  constructor(private readonly repositorio: RepositorioVacaciones) {}

  async crear(
    datos: { fechaInicio: string; fechaTermina: string },
    principal: Principal,
  ): Promise<VacacionRespuesta> {
    this.exigirRol(principal, ['REVISOR']);
    this.exigirRango(datos.fechaInicio, datos.fechaTermina);

    await this.exigirSinSolape(
      principal.id,
      datos.fechaInicio,
      datos.fechaTermina,
    );

    const crear: DatosCrearVacacion = {
      idUsuario: principal.id,
      fechaInicio: datos.fechaInicio,
      fechaTermina: datos.fechaTermina,
    };
    return aRespuesta(await this.repositorio.crear(crear));
  }

  async listar(filtros: FiltrosVacaciones, principal: Principal): Promise<PaginaVacaciones> {
    this.exigirRol(principal, ['ADMIN', 'REVISOR']);

    const efectivos: FiltrosVacaciones =
      principal.roles.includes('REVISOR') && !principal.roles.includes('ADMIN')
        ? { ...filtros, idUsuario: principal.id }
        : filtros;

    const resultado = await this.repositorio.listar(efectivos);
    return {
      datos: resultado.datos.map(aRespuesta),
      meta: {
        pagina: filtros.pagina,
        por_pagina: filtros.porPagina,
        total: resultado.total,
      },
    };
  }

  async detalle(id: number, principal: Principal): Promise<VacacionRespuesta> {
    this.exigirRol(principal, ['ADMIN', 'REVISOR']);
    const vacacion = await this.repositorio.buscarPorId(id);
    if (vacacion === null) throw new ErrorNoEncontrado('Solicitud de vacaciones no encontrada.');
    if (principal.roles.includes('REVISOR') && !principal.roles.includes('ADMIN')) {
      if (vacacion.idUsuario !== principal.id) {
        throw new ErrorNoEncontrado('Solicitud de vacaciones no encontrada.');
      }
    }
    return aRespuesta(vacacion);
  }

  async editar(
    id: number,
    datos: { fechaInicio: string; fechaTermina: string },
    principal: Principal,
  ): Promise<VacacionRespuesta> {
    this.exigirRol(principal, ['REVISOR']);
    this.exigirRango(datos.fechaInicio, datos.fechaTermina);

    const vacacion = await this.repositorio.buscarPorId(id);
    if (vacacion === null) throw new ErrorNoEncontrado('Solicitud de vacaciones no encontrada.');
    if (vacacion.idUsuario !== principal.id) {
      throw new ErrorNoEncontrado('Solicitud de vacaciones no encontrada.');
    }
    if (estadoDe(vacacion) !== 'pendiente') {
      throw new ErrorConflicto('Solo se pueden editar solicitudes pendientes.');
    }

    await this.exigirSinSolape(principal.id, datos.fechaInicio, datos.fechaTermina, id);

    const editar: DatosEditarVacacion = {
      fechaInicio: datos.fechaInicio,
      fechaTermina: datos.fechaTermina,
    };
    const actualizada = await this.repositorio.editar(id, editar, principal.id);
    if (actualizada === null) {
      throw new ErrorConflicto('La solicitud ya no está pendiente o no pertenece al usuario.');
    }
    return aRespuesta(actualizada);
  }

  async aprobar(id: number, principal: Principal): Promise<VacacionRespuesta> {
    this.exigirRol(principal, ['ADMIN']);
    const resultado = await this.repositorio.aprobar(id, principal.id);

    if (resultado.tipo === 'no-encontrado') {
      throw new ErrorNoEncontrado('Solicitud de vacaciones no encontrada.');
    }
    if (resultado.tipo === 'conflicto') {
      throw new ErrorConflicto('La solicitud ya fue aprobada o revocada.');
    }
    return aRespuesta(resultado.vacacion);
  }

  async revocar(
    id: number,
    motivo: string | null,
    principal: Principal,
  ): Promise<VacacionRespuesta> {
    this.exigirRol(principal, ['ADMIN']);
    const resultado = await this.repositorio.revocar(id, principal.id, motivo);

    if (resultado.tipo === 'no-encontrado') {
      throw new ErrorNoEncontrado('Solicitud de vacaciones no encontrada.');
    }
    if (resultado.tipo === 'conflicto') {
      throw new ErrorConflicto('La solicitud ya está revocada.');
    }
    return aRespuesta(resultado.vacacion);
  }

  private exigirRol(principal: Principal, requeridos: readonly Rol[]): void {
    if (!tieneRol(principal, requeridos)) {
      throw new ErrorProhibido('Rol no autorizado para esta operación.');
    }
  }

  private exigirRango(inicio: string, termina: string): void {
    if (!rangoValido(inicio, termina)) {
      throw new ErrorValidacion('El rango de fechas es inválido.', [
        {
          campo: 'fecha_termina',
          mensaje: 'fecha_termina debe ser mayor que fecha_inicio.',
          codigo: 'rango_invalido',
        },
      ]);
    }
  }

  private async exigirSinSolape(
    idUsuario: number,
    inicio: string,
    termina: string,
    excluirId?: number,
  ): Promise<void> {
    if (await this.repositorio.haySolape(idUsuario, inicio, termina, excluirId)) {
      throw new ErrorConflicto('El rango solapa con otra solicitud pendiente o aprobada.');
    }
  }
}
