import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import fastifyCors from '@fastify/cors';
import fastifyHelmet from '@fastify/helmet';
import pino from 'pino';
import { pinoHttp } from 'pino-http';
import { AppModule } from './app.module.js';
import { corsConfig } from './infraestructura/config/cors.config.js';
import { env } from './infraestructura/config/env.config.js';
import { ProblemFilter } from './infraestructura/http/filtros/problema/problem.filter.js';

const REDACTAR = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  'password',
  'contrasena',
  'jwt_secret',
  'token',
];

interface PeticionMiddleware extends IncomingMessage {
  correlationId?: string;
  ip?: string;
}

function valorCabecera(valor: string | string[] | undefined): string | undefined {
  return Array.isArray(valor) ? valor.join(', ') : valor;
}

async function bootstrap(): Promise<void> {
  const logger = pino({
    level: env.NODE_ENV === 'test' ? 'silent' : 'info',
    redact: { paths: REDACTAR, censor: '[REDACTED]' },
  });

  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter(), {
    bufferLogs: true,
    logger: false,
  });

  app.setGlobalPrefix('api/v1', { exclude: ['health/live', 'health/ready'] });
  app.useGlobalFilters(new ProblemFilter());

  await app.register(fastifyHelmet);
  await app.register(fastifyCors, corsConfig);

  app.use((req: PeticionMiddleware, res: ServerResponse, next: () => void) => {
    const correlationId = valorCabecera(req.headers['x-correlation-id']) ?? randomUUID();
    res.setHeader('X-Correlation-Id', correlationId);
    req.correlationId = correlationId;
    next();
  });

  app.use(
    pinoHttp({
      logger,
      redact: REDACTAR,
      genReqId: (req: PeticionMiddleware) => req.correlationId ?? randomUUID(),
      customProps: (req: PeticionMiddleware) => ({
        correlationId: req.correlationId,
        ip: req.ip ?? '',
      }),
    }),
  );

  app.enableShutdownHooks();
  await app.listen(env.PORT, '0.0.0.0');
  logger.info({ port: env.PORT }, 'API de vacaciones iniciada');
}

bootstrap().catch((error: unknown) => {
  console.error('Fallo al iniciar la API:', error);
  process.exitCode = 1;
});
