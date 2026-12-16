import { Controller, Get, HttpCode, HttpStatus, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { PrismaService } from '../../persistencia/prisma/prisma.service.js';

@Controller('health')
export class SaludControlador {
  constructor(private readonly prisma: PrismaService) {}

  @Get('live')
  @HttpCode(HttpStatus.OK)
  vivo(): { estado: string } {
    return { estado: 'vivo' };
  }

  @Get('ready')
  async listo(
    @Res({ passthrough: true }) res: FastifyReply,
  ): Promise<{ estado: string; base_datos: string } | Record<string, unknown>> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { estado: 'listo', base_datos: 'ok' };
    } catch {
      res.status(HttpStatus.SERVICE_UNAVAILABLE);
      res.header('Content-Type', 'application/problem+json; charset=utf-8');
      return {
        type: 'https://telmasur.example/problemas/servicio-no-disponible',
        title: 'Servicio no disponible',
        status: HttpStatus.SERVICE_UNAVAILABLE,
        detail: 'La dependencia de datos no responde.',
        instance: '/health/ready',
      };
    }
  }
}
