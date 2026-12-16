import { describe, expect, it, vi } from 'vitest';
import { DiasNoLaborablesPrisma } from '../../src/infraestructura/persistencia/adaptadores/dias-no-laborables.prisma.js';
import type { PrismaService } from '../../src/infraestructura/persistencia/prisma/prisma.service.js';
import { ErrorConflicto } from '../../src/dominio/errores/errores.js';

const fila = { id: 10, ano: 2026, mes: 12, dia: 25, tipo_dia: 'F' };

function clienteFalso() {
  return {
    dias_no_laborables: {
      findMany: vi.fn(async () => [fila]),
      findUnique: vi.fn(async () => fila),
      create: vi.fn(async () => fila),
      update: vi.fn(async () => fila),
      delete: vi.fn(async () => fila),
      count: vi.fn(async () => 0),
    },
  };
}

function errorCodigo(codigo: string): unknown {
  return { code: codigo };
}

describe('DiasNoLaborablesPrisma', () => {
  it('lista con filtros opcionales y orden determinista', async () => {
    const prisma = clienteFalso();
    const repositorio = new DiasNoLaborablesPrisma(prisma as unknown as PrismaService);
    await expect(repositorio.listar({ ano: 2026, mes: 12 })).resolves.toEqual([
      { id: 10, ano: 2026, mes: 12, dia: 25, tipoDia: 'F' },
    ]);
    expect(prisma.dias_no_laborables.findMany).toHaveBeenCalledWith({
      where: { ano: 2026, mes: 12 },
      orderBy: [{ ano: 'asc' }, { mes: 'asc' }, { dia: 'asc' }, { id: 'asc' }],
    });
  });

  it('busca por id y devuelve null si no existe', async () => {
    const prisma = clienteFalso();
    const repositorio = new DiasNoLaborablesPrisma(prisma as unknown as PrismaService);
    await expect(repositorio.buscarPorId(10)).resolves.toMatchObject({ tipoDia: 'F' });
    prisma.dias_no_laborables.findUnique.mockResolvedValueOnce(null);
    await expect(repositorio.buscarPorId(404)).resolves.toBeNull();
  });

  it('crea y traduce violación de unicidad a 409', async () => {
    const prisma = clienteFalso();
    const repositorio = new DiasNoLaborablesPrisma(prisma as unknown as PrismaService);
    const datos = { ano: 2026, mes: 12, dia: 25, tipoDia: 'F' as const };
    await expect(repositorio.crear(datos)).resolves.toMatchObject({ id: 10, tipoDia: 'F' });
    expect(prisma.dias_no_laborables.create).toHaveBeenCalledWith({
      data: { ano: 2026, mes: 12, dia: 25, tipo_dia: 'F' },
    });
    prisma.dias_no_laborables.create.mockRejectedValueOnce(errorCodigo('P2002'));
    await expect(repositorio.crear(datos)).rejects.toBeInstanceOf(ErrorConflicto);
    prisma.dias_no_laborables.create.mockRejectedValueOnce(errorCodigo('P0001'));
    await expect(repositorio.crear(datos)).rejects.toEqual(errorCodigo('P0001'));
  });

  it('edita, reporta 404 y traduce duplicado', async () => {
    const prisma = clienteFalso();
    const repositorio = new DiasNoLaborablesPrisma(prisma as unknown as PrismaService);
    const datos = { ano: 2027, mes: 1, dia: 2, tipoDia: 'D' as const };
    await expect(repositorio.editar(10, datos)).resolves.toMatchObject({ tipoDia: 'F' });
    prisma.dias_no_laborables.update.mockRejectedValueOnce(errorCodigo('P2025'));
    await expect(repositorio.editar(404, datos)).resolves.toBeNull();
    prisma.dias_no_laborables.update.mockRejectedValueOnce(errorCodigo('P2002'));
    await expect(repositorio.editar(10, datos)).rejects.toBeInstanceOf(ErrorConflicto);
  });

  it('elimina y reporta ausencia', async () => {
    const prisma = clienteFalso();
    const repositorio = new DiasNoLaborablesPrisma(prisma as unknown as PrismaService);
    await expect(repositorio.eliminar(10)).resolves.toBe(true);
    prisma.dias_no_laborables.delete.mockRejectedValueOnce(errorCodigo('P2025'));
    await expect(repositorio.eliminar(404)).resolves.toBe(false);
  });

  it('existe excluye el propio id', async () => {
    const prisma = clienteFalso();
    const repositorio = new DiasNoLaborablesPrisma(prisma as unknown as PrismaService);
    await expect(repositorio.existe(2026, 12, 25)).resolves.toBe(false);
    expect(prisma.dias_no_laborables.count).toHaveBeenCalledWith({
      where: { ano: 2026, mes: 12, dia: 25 },
    });
    prisma.dias_no_laborables.count.mockResolvedValueOnce(1);
    await expect(repositorio.existe(2026, 12, 25, 10)).resolves.toBe(true);
    expect(prisma.dias_no_laborables.count).toHaveBeenLastCalledWith({
      where: { ano: 2026, mes: 12, dia: 25, id: { not: 10 } },
    });
  });
});
