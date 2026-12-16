import { Injectable } from '@nestjs/common';
import type {
  DatosDiaNoLaborable,
  FiltrosDiasNoLaborables,
  RepositorioDiasNoLaborables,
} from '../../../aplicacion/puertos/dias-no-laborables.port.js';
import {
  ErrorConflicto,
} from '../../../dominio/errores/errores.js';
import type {
  DiaNoLaborable,
  TipoDia,
} from '../../../dominio/dias-no-laborables/dia-no-laborable.js';
import { Prisma, type dias_no_laborables } from '../generado/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

function aDominio(fila: dias_no_laborables): DiaNoLaborable {
  return {
    id: fila.id,
    ano: fila.ano,
    mes: fila.mes,
    dia: fila.dia,
    tipoDia: fila.tipo_dia as TipoDia,
  };
}

function esUnicoDuplicado(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code: unknown }).code === 'P2002'
  );
}

@Injectable()
export class DiasNoLaborablesPrisma implements RepositorioDiasNoLaborables {
  constructor(private readonly prisma: PrismaService) {}

  async listar(filtros: FiltrosDiasNoLaborables): Promise<DiaNoLaborable[]> {
    const donde: Prisma.dias_no_laborablesWhereInput = {};
    if (filtros.ano !== undefined) donde.ano = filtros.ano;
    if (filtros.mes !== undefined) donde.mes = filtros.mes;
    const filas = await this.prisma.dias_no_laborables.findMany({
      where: donde,
      orderBy: [{ ano: 'asc' }, { mes: 'asc' }, { dia: 'asc' }, { id: 'asc' }],
    });
    return filas.map(aDominio);
  }

  async buscarPorId(id: number): Promise<DiaNoLaborable | null> {
    const fila = await this.prisma.dias_no_laborables.findUnique({ where: { id } });
    return fila === null ? null : aDominio(fila);
  }

  async crear(datos: DatosDiaNoLaborable): Promise<DiaNoLaborable> {
    try {
      const fila = await this.prisma.dias_no_laborables.create({
        data: {
          ano: datos.ano,
          mes: datos.mes,
          dia: datos.dia,
          tipo_dia: datos.tipoDia,
        },
      });
      return aDominio(fila);
    } catch (error) {
      if (esUnicoDuplicado(error)) {
        throw new ErrorConflicto('Ya existe un día no laborable para esa fecha.');
      }
      throw error;
    }
  }

  async editar(id: number, datos: DatosDiaNoLaborable): Promise<DiaNoLaborable | null> {
    try {
      const fila = await this.prisma.dias_no_laborables.update({
        where: { id },
        data: {
          ano: datos.ano,
          mes: datos.mes,
          dia: datos.dia,
          tipo_dia: datos.tipoDia,
        },
      });
      return aDominio(fila);
    } catch (error) {
      if (esUnicoDuplicado(error)) {
        throw new ErrorConflicto('Ya existe un día no laborable para esa fecha.');
      }
      if (typeof error === 'object' && error !== null && 'code' in error && (error as { code: unknown }).code === 'P2025') {
        return null;
      }
      throw error;
    }
  }

  async eliminar(id: number): Promise<boolean> {
    try {
      await this.prisma.dias_no_laborables.delete({ where: { id } });
      return true;
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && (error as { code: unknown }).code === 'P2025') {
        return false;
      }
      throw error;
    }
  }

  async existe(ano: number, mes: number, dia: number, excluirId?: number): Promise<boolean> {
    const donde: Prisma.dias_no_laborablesWhereInput = { ano, mes, dia };
    if (excluirId !== undefined) donde.id = { not: excluirId };
    return (await this.prisma.dias_no_laborables.count({ where: donde })) > 0;
  }
}
