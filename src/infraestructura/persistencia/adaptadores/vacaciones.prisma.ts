import { Injectable } from '@nestjs/common';
import type {
  DatosCrearVacacion,
  DatosEditarVacacion,
  FiltrosVacaciones,
  RepositorioVacaciones,
  ResultadoTransicion,
} from '../../../aplicacion/puertos/vacaciones.port.js';
import type { Vacacion } from '../../../dominio/vacaciones/vacacion.js';
import { Prisma, type vacaciones_emp } from '../generado/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

function fechaBD(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

function aDominio(fila: vacaciones_emp): Vacacion {
  return {
    id: fila.id,
    idUsuario: fila.id_usuario,
    fechaSolicitud: fila.fecha_solicitud,
    fechaInicio: fila.fecha_inicio.toISOString().slice(0, 10),
    fechaTermina: fila.fecha_termina.toISOString().slice(0, 10),
    fechaRevocacion: fila.fecha_revocacion,
    motivoRevocacion: fila.motivo_revocacion,
    idUsuarioRevoca: fila.id_usuario_revoca,
    fechaAprobacion: fila.fecha_aprobacion,
    idUsuarioAprueba: fila.id_usuario_aprueba,
  };
}

@Injectable()
export class VacacionesPrisma implements RepositorioVacaciones {
  constructor(private readonly prisma: PrismaService) {}

  async crear(datos: DatosCrearVacacion): Promise<Vacacion> {
    const fila = await this.prisma.vacaciones_emp.create({
      data: {
        id_usuario: datos.idUsuario,
        fecha_solicitud: new Date(),
        fecha_inicio: fechaBD(datos.fechaInicio),
        fecha_termina: fechaBD(datos.fechaTermina),
      },
    });
    return aDominio(fila);
  }

  async listar(filtros: FiltrosVacaciones): Promise<{ datos: Vacacion[]; total: number }> {
    const donde: Prisma.vacaciones_empWhereInput = {};
    if (filtros.idUsuario !== undefined) donde.id_usuario = filtros.idUsuario;
    if (filtros.estado === 'pendiente') {
      donde.fecha_aprobacion = null;
      donde.fecha_revocacion = null;
    } else if (filtros.estado === 'aprobada') {
      donde.fecha_aprobacion = { not: null };
      donde.fecha_revocacion = null;
    } else if (filtros.estado === 'revocada') {
      donde.fecha_revocacion = { not: null };
    }
    if (filtros.fechaInicioDesde !== undefined) {
      donde.fecha_inicio = { ...(donde.fecha_inicio as object), gte: fechaBD(filtros.fechaInicioDesde) };
    }
    if (filtros.fechaInicioHasta !== undefined) {
      donde.fecha_inicio = { ...(donde.fecha_inicio as object), lte: fechaBD(filtros.fechaInicioHasta) };
    }

    const [filas, total] = await this.prisma.$transaction([
      this.prisma.vacaciones_emp.findMany({
        where: donde,
        orderBy: { id: 'desc' },
        skip: (filtros.pagina - 1) * filtros.porPagina,
        take: filtros.porPagina,
      }),
      this.prisma.vacaciones_emp.count({ where: donde }),
    ]);
    return { datos: filas.map(aDominio), total };
  }

  async buscarPorId(id: number): Promise<Vacacion | null> {
    const fila = await this.prisma.vacaciones_emp.findUnique({ where: { id } });
    return fila === null ? null : aDominio(fila);
  }

  async editar(
    id: number,
    datos: DatosEditarVacacion,
    idUsuario: number,
  ): Promise<Vacacion | null> {
    return this.prisma.$transaction(async (tx) => {
      const resultado = await tx.vacaciones_emp.updateMany({
        where: {
          id,
          id_usuario: idUsuario,
          fecha_aprobacion: null,
          fecha_revocacion: null,
        },
        data: {
          fecha_inicio: fechaBD(datos.fechaInicio),
          fecha_termina: fechaBD(datos.fechaTermina),
        },
      });
      if (resultado.count === 0) return null;
      const fila = await tx.vacaciones_emp.findUnique({ where: { id } });
      return fila === null ? null : aDominio(fila);
    });
  }

  async aprobar(id: number, idActor: number): Promise<ResultadoTransicion> {
    return this.prisma.$transaction(async (tx): Promise<ResultadoTransicion> => {
      const fila = await tx.vacaciones_emp.findUnique({ where: { id } });
      if (fila === null) return { tipo: 'no-encontrado' };
      if (fila.fecha_aprobacion !== null || fila.fecha_revocacion !== null) {
        return { tipo: 'conflicto', vacacion: aDominio(fila) };
      }
      const actualizada = await tx.vacaciones_emp.update({
        where: { id },
        data: { fecha_aprobacion: new Date(), id_usuario_aprueba: idActor },
      });
      return { tipo: 'ok', vacacion: aDominio(actualizada) };
    });
  }

  async revocar(id: number, idActor: number, motivo: string | null): Promise<ResultadoTransicion> {
    return this.prisma.$transaction(async (tx): Promise<ResultadoTransicion> => {
      const fila = await tx.vacaciones_emp.findUnique({ where: { id } });
      if (fila === null) return { tipo: 'no-encontrado' };
      if (fila.fecha_revocacion !== null) {
        return { tipo: 'conflicto', vacacion: aDominio(fila) };
      }
      const actualizada = await tx.vacaciones_emp.update({
        where: { id },
        data: {
          // D7/ADR-002: se conservan fecha_aprobacion e id_usuario_aprueba.
          fecha_revocacion: new Date(),
          id_usuario_revoca: idActor,
          motivo_revocacion: motivo,
        },
      });
      return {tipo: 'ok', vacacion: aDominio(actualizada)};
    });
  }

  async haySolape(
    idUsuario: number,
    inicio: string,
    termina: string,
    excluirId?: number,
  ): Promise<boolean> {
    const donde: Prisma.vacaciones_empWhereInput = {
      id_usuario: idUsuario,
      fecha_revocacion: null,
      fecha_inicio: { lte: fechaBD(termina) },
      fecha_termina: { gte: fechaBD(inicio) },
    };
    if (excluirId !== undefined) donde.id = { not: excluirId };
    return (await this.prisma.vacaciones_emp.count({ where: donde })) > 0;
  }
}
