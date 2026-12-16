import { BadRequestException, HttpException, Logger, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { ArgumentsHost } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ErrorNegocio } from '../../src/dominio/errores/errores.js';
import { ProblemFilter } from '../../src/infraestructura/http/filtros/problema/problem.filter.js';

function host(reply: FastifyReply): ArgumentsHost {
  return {
    switchToHttp: () => ({
      getResponse: () => reply,
      getRequest: () => ({ method: 'POST', url: '/api/v1/vacaciones/1/aprobar' } as FastifyRequest),
    }),
  } as ArgumentsHost;
}

describe('ProblemFilter', () => {
  function respuestaFalsa() {
    return {
      status: vi.fn().mockReturnThis(),
      header: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
    };
  }

  it('serializa errores de negocio como application/problem+json', () => {
    const respuesta = respuestaFalsa();
    const filtro = new ProblemFilter();

    filtro.catch(new ErrorNegocio(409, 'La solicitud ya fue revocada.', 'conflicto'), host(respuesta as unknown as FastifyReply));

    expect(respuesta.status).toHaveBeenCalledWith(409);
    expect(respuesta.header).toHaveBeenCalledWith('Content-Type', 'application/problem+json; charset=utf-8');
    expect(respuesta.send).toHaveBeenCalledWith({
      type: 'https://telmasur.example/problemas/conflicto',
      title: 'Conflicto de negocio',
      status: 409,
      detail: 'La solicitud ya fue revocada.',
      instance: '/api/v1/vacaciones/1/aprobar',
    });
  });

  it('mapea HttpException con mensaje simple, arreglo y errores[]', () => {
    const respuesta = respuestaFalsa();
    const filtro = new ProblemFilter();

    filtro.catch(new NotFoundException('No encontrado.'), host(respuesta as unknown as FastifyReply));
    expect(respuesta.send).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 404, detail: 'No encontrado.', type: expect.stringContaining('no-encontrado') }),
    );

    filtro.catch(new BadRequestException(['a', 'b']), host(respuesta as unknown as FastifyReply));
    expect(respuesta.send).toHaveBeenLastCalledWith(expect.objectContaining({ status: 400, detail: 'a; b' }));

    const errores = [{ campo: 'dia', mensaje: 'inválido', codigo: 'rango_invalido' }];
    filtro.catch(
      new UnprocessableEntityException({ message: 'Validación', errores }),
      host(respuesta as unknown as FastifyReply),
    );
    expect(respuesta.send).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 422, detail: 'Validación', errores }),
    );

    filtro.catch(new HttpException('conflicto', 409), host(respuesta as unknown as FastifyReply));
    expect(respuesta.send).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 409, detail: 'conflicto', type: expect.stringContaining('conflicto') }),
    );
  });

  it('convierte excepciones desconocidas en 500 sin filtrar detalles', () => {
    const registro = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const respuesta = respuestaFalsa();
    new ProblemFilter().catch(new Error('secreto'), host(respuesta as unknown as FastifyReply));
    expect(registro).toHaveBeenCalled();
    registro.mockRestore();
    expect(respuesta.status).toHaveBeenCalledWith(500);
    expect(respuesta.send).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 500, detail: 'Error interno del servidor.' }),
    );
  });
});
