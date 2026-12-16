import { z } from 'zod';
import { ErrorValidacion, type ErrorCampo } from '../../dominio/errores/errores.js';

/** Traduce los problemas de zod al formato `errores[]` del contrato RFC 9457. */
export function validar<T>(esquema: z.ZodType<T>, dato: unknown): T {
  const resultado = esquema.safeParse(dato);
  if (resultado.success) return resultado.data;

  const errores: ErrorCampo[] = resultado.error.issues.map((issue) => ({
    campo: issue.path.map(String).join('.') || 'cuerpo',
    mensaje: issue.message,
    codigo: issue.code,
  }));
  throw new ErrorValidacion('Uno o más campos son inválidos.', errores);
}
