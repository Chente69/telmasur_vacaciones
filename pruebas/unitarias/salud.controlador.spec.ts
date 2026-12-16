import { describe, expect, it, vi } from 'vitest';
import type { FastifyReply } from 'fastify';
import { SaludControlador } from '../../src/infraestructura/http/controladores/salud.controlador.js';
import type { PrismaService } from '../../src/infraestructura/persistencia/prisma/prisma.service.js';

function crearReply() {
  const reply = {
    status: vi.fn().mockReturnThis(),
    header: vi.fn().mockReturnThis(),
  };
  return reply as unknown as FastifyReply & {
    status: ReturnType<typeof vi.fn>;
    header: ReturnType<typeof vi.fn>;
  };
}

describe('SaludControlador', () => {
  it('vivo responde estado vivo', () => {
    const controlador = new SaludControlador({} as PrismaService);
    expect(controlador.vivo()).toEqual({ estado: 'vivo' });
  });

  it('listo responde ok cuando la base de datos responde', async () => {
    const prisma = { $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]) } as unknown as PrismaService;
    const controlador = new SaludControlador(prisma);
    const reply = crearReply();

    await expect(controlador.listo(reply)).resolves.toEqual({ estado: 'listo', base_datos: 'ok' });
    expect(reply.status).not.toHaveBeenCalled();
  });

  it('listo responde 503 problem+json cuando la base de datos falla', async () => {
    const prisma = { $queryRaw: vi.fn().mockRejectedValue(new Error('sin db')) } as unknown as PrismaService;
    const controlador = new SaludControlador(prisma);
    const reply = crearReply();

    const resultado = (await controlador.listo(reply)) as Record<string, unknown>;
    expect(reply.status).toHaveBeenCalledWith(503);
    expect(reply.header).toHaveBeenCalledWith('Content-Type', 'application/problem+json; charset=utf-8');
    expect(resultado).toMatchObject({
      type: 'https://telmasur.example/problemas/servicio-no-disponible',
      status: 503,
      instance: '/health/ready',
    });
  });
});
