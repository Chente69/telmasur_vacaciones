import { describe, expect, it, vi } from 'vitest';
import { IdentidadPrisma } from '../../src/infraestructura/persistencia/adaptadores/identidad.prisma.js';
import type { PrismaService } from '../../src/infraestructura/persistencia/prisma/prisma.service.js';

describe('IdentidadPrisma', () => {
  it('lee usuario y roles de admin_schema, descartando roles desconocidos', async () => {
    const prisma = {
      usuarios: {
        findUnique: vi.fn(async () => ({
          id: 5,
          esta_activo: true,
          debe_cambiar_contrasena: false,
          roles: [
            { role: { nombre: 'REVISOR' } },
            { role: { nombre: 'OTRO' } },
          ],
        })),
      },
    };
    const repositorio = new IdentidadPrisma(prisma as unknown as PrismaService);
    await expect(repositorio.buscarPorId(5)).resolves.toEqual({
      id: 5,
      estaActivo: true,
      debeCambiarContrasena: false,
      roles: ['REVISOR'],
    });
    expect(prisma.usuarios.findUnique).toHaveBeenCalledWith({
      where: { id: 5 },
      include: { roles: { include: { role: true } } },
    });
  });

  it('devuelve null si el usuario no existe', async () => {
    const prisma = {
      usuarios: { findUnique: vi.fn(async () => null) },
    };
    const repositorio = new IdentidadPrisma(prisma as unknown as PrismaService);
    await expect(repositorio.buscarPorId(404)).resolves.toBeNull();
  });
});
