import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ErrorNegocio, type ErrorCampo } from '../../../../dominio/errores/errores.js';
import { tituloPorEstado, type Problema } from './tipos.js';

@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemFilter.name);

  catch(excepcion: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const respuesta = ctx.getResponse<FastifyReply>();
    const peticion = ctx.getRequest<FastifyRequest>();

    let estatus = HttpStatus.INTERNAL_SERVER_ERROR;
    let detalle = 'Error interno del servidor.';
    let slug = 'error-interno';
    let errores: ErrorCampo[] | undefined;

    if (excepcion instanceof ErrorNegocio) {
      estatus = excepcion.estatus;
      detalle = excepcion.detalle;
      slug = excepcion.slug;
      errores = excepcion.errores;
    } else if (excepcion instanceof HttpException) {
      estatus = excepcion.getStatus();
      const cuerpo = excepcion.getResponse();
      detalle =
        typeof cuerpo === 'string'
          ? cuerpo
          : typeof cuerpo === 'object' && cuerpo !== null && 'message' in cuerpo
            ? Array.isArray(cuerpo.message)
              ? cuerpo.message.join('; ')
              : String(cuerpo.message)
            : excepcion.message;
      slug = this.slugParaHttp(estatus);
      if (typeof cuerpo === 'object' && cuerpo !== null && 'errores' in cuerpo) {
        errores = cuerpo.errores as ErrorCampo[];
      }
    }

    const problema: Problema = {
      type: `https://telmasur.example/problemas/${slug}`,
      title: tituloPorEstado(estatus),
      status: estatus,
      detail: detalle,
      instance: peticion.url.split('?')[0] ?? '/',
    };
    if (errores !== undefined) problema.errores = errores;

    if (estatus >= 500) {
      this.logger.error(
        `${peticion.method} ${peticion.url} -> ${estatus}`,
        excepcion instanceof Error ? excepcion.stack : String(excepcion),
      );
    }

    respuesta
      .status(estatus)
      .header('Content-Type', 'application/problem+json; charset=utf-8')
      .send(problema);
  }

  private slugParaHttp(estatus: number): string {
    const mapa: Record<number, string> = {
      400: 'solicitud-invalida',
      401: 'no-autenticado',
      403: 'prohibido',
      404: 'no-encontrado',
      409: 'conflicto',
      422: 'validacion-fallida',
    };
    return mapa[estatus] ?? 'error-interno';
  }
}
