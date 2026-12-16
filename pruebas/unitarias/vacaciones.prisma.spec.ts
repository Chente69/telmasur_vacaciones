import { describe, expect, it, vi } from 'vitest';
import { VacacionesPrisma } from '../../src/infraestructura/persistencia/adaptadores/vacaciones.prisma.js';
import type { PrismaService } from '../../src/infraestructura/persistencia/prisma/prisma.service.js';

const fila = {
  id: 1,
  id_usuario: 5,
  fecha_solicitud: new Date('2026-12-16T10:00:00.000Z'),
  fecha_inicio: new Date('2027-01-10T00:00:00.000Z'),
  fecha_termina: new Date('2027-01-12T00:00:00.000Z'),
  fecha_revocacion: null,
  motivo_revocacion: null,
  id_usuario_revoca: null,
  fecha_aprobacion: null,
  id_usuario_aprueba: null,
};

function clienteFalso() {
  const prisma = {
    vacaciones_emp: {
      create: vi.fn(async () => fila),
      findMany: vi.fn(async () => [fila]),
      count: vi.fn(async () => 1),
      findUnique: vi.fn(async () => fila),
      update: vi.fn(async () => fila),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    $transaction: vi.fn(async (argumento: unknown) =>
      Array.isArray(argumento)
        ? Promise.all(argumento)
        : (argumento as (tx: unknown) => Promise<unknown>)(prisma),
    ),
  };
  return prisma;
}

describe('VacacionesPrisma', () => {
  it('crea con fechas YYYY-MM-DD convertidas a Date', async () => {
    const prisma = clienteFalso();
    const repositorio = new VacacionesPrisma(prisma as unknown as PrismaService);
    const resultado = await repositorio.crear({
      idUsuario: 5,
      fechaInicio: '2027-01-10',
      fechaTermina: '2027-01-12',
    });
    expect(prisma.vacaciones_emp.create).toHaveBeenCalledWith({
      data: {
        id_usuario: 5,
        fecha_solicitud: expect.any(Date),
        fecha_inicio: new Date('2027-01-10T00:00:00.000Z'),
        fecha_termina: new Date('2027-01-12T00:00:00.000Z'),
      },
    });
    expect(resultado).toMatchObject({
      id: 1,
      idUsuario: 5,
      fechaInicio: '2027-01-10',
    });
  });

  it('filtra por estado, usuario, fechas y pagina', async () => {
    const prisma = clienteFalso();
    const repositorio = new VacacionesPrisma(prisma as unknown as PrismaService);
    const resultado = await repositorio.listar({
      pagina: 2,
      porPagina: 10,
      idUsuario: 5,
      estado: 'aprobada',
      fechaInicioDesde: '2027-01-01',
      fechaInicioHasta: '2027-01-31',
    });
    expect(prisma.vacaciones_emp.findMany).toHaveBeenCalledWith({
      where: {
        id_usuario: 5,
        fecha_aprobacion: { not: null },
        fecha_revocacion: null,
        fecha_inicio: {
          gte: new Date('2027-01-01T00:00:00.000Z'),
          lte: new Date('2027-01-31T00:00:00.000Z'),
        },
      },
      orderBy: { id: 'desc' },
      skip: 10,
      take: 10,
    });
    expect(resultado).toEqual({ datos: [expect.objectContaining({ id: 1 })], total: 1 });
  });

  it('busca por id y devuelve null si no existe', async () => {
    const prisma = clienteFalso();
    const repositorio = new VacacionesPrisma(prisma as unknown as PrismaService);
    await expect(repositorio.buscarPorId(1)).resolves.toMatchObject({ id: 1 });
    prisma.vacaciones_emp.findUnique.mockResolvedValueOnce(null);
    await expect(repositorio.buscarPorId(404)).resolves.toBeNull();
  });

  it('edita solo pendiente y propia; devuelve null si no aplica', async () => {
    const prisma = clienteFalso();
    const repositorio = new VacacionesPrisma(prisma as unknown as PrismaService);
    await expect(
      repositorio.editar(1, { fechaInicio: '2027-01-11', fechaTermina: '2027-01-13' }, 5),
    ).resolves.toMatchObject({ id: 1 });
    expect(prisma.vacaciones_emp.updateMany).toHaveBeenCalledWith({
      where: { id: 1, id_usuario: 5, fecha_aprobacion: null, fecha_revocacion: null },
      data: {
        fecha_inicio: new Date('2027-01-11T00:00:00.000Z'),
        fecha_termina: new Date('2027-01-13T00:00:00.000Z'),
      },
    });
    prisma.vacaciones_emp.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      repositorio.editar(1, { fechaInicio: '2027-01-11', fechaTermina: '2027-01-13' }, 5),
    ).resolves.toBeNull();
  });

  it('aprueba solo pendiente y reporta conflictos', async () => {
    const prisma = clienteFalso();
    const repositorio = new VacacionesPrisma(prisma as unknown as PrismaService);
    await expect(repositorio.aprobar(1, 2)).resolves.toMatchObject({ tipo: 'ok' });
    expect(prisma.vacaciones_emp.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { fecha_aprobacion: expect.any(Date), id_usuario_aprueba: 2 },
    });
    prisma.vacaciones_emp.findUnique.mockResolvedValueOnce(null);
    await expect(repositorio.aprobar(404, 2)).resolves.toEqual({ tipo: 'no-encontrado' });
    prisma.vacaciones_emp.findUnique.mockResolvedValueOnce({
      ...fila,
      fecha_aprobacion: new Date(),
    });
    await expect(repositorio.aprobar(1, 2)).resolves.toMatchObject({ tipo: 'conflicto' });
  });

  it('revoca conservando la aprobación (ADR-002)', async () => {
    const prisma = clienteFalso();
    const repositorio = new VacacionesPrisma(prisma as unknown as PrismaService);
    await expect(repositorio.revocar(1, 2, 'Motivo')).resolves.toMatchObject({ tipo: 'ok' });
    expect(prisma.vacaciones_emp.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: {
        fecha_revocacion: expect.any(Date),
        id_usuario_revoca: 2,
        motivo_revocacion: 'Motivo',
      },
    });
    prisma.vacaciones_emp.findUnique.mockResolvedValueOnce(null);
    await expect(repositorio.revocar(404, 2, null)).resolves.toEqual({ tipo: 'no-encontrado' });
    prisma.vacaciones_emp.findUnique.mockResolvedValueOnce({
      ...fila,
      fecha_revocacion: new Date(),
    });
    await expect(repositorio.revocar(1, 2, null)).resolves.toMatchObject({ tipo: 'conflicto' });
  });

  it('haySolape ignora revocadas y excluye el id indicado', async () => {
    const prisma = clienteFalso();
    const repositorio = new VacacionesPrisma(prisma as unknown as PrismaService);
    await expect(repositorio.haySolape(5, '2027-01-10', '2027-01-12', 9)).resolves.toBe(true);
    expect(prisma.vacaciones_emp.count).toHaveBeenCalledWith({
      where: {
        id_usuario: 5,
        fecha_revocacion: null,
        fecha_inicio: { lte: new Date('2027-01-12T00:00:00.000Z') },
        fecha_termina: { gte: new Date('2027-01-10T00:00:00.000Z') },
        id: { not: 9 },
      },
    });
    prisma.vacaciones_emp.count.mockResolvedValueOnce(0);
    await expect(repositorio.haySolape(5, '2027-01-10', '2027-01-12')).resolves.toBe(false);
  });
});
