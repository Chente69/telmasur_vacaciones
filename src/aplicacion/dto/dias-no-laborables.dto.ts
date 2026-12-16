import { z } from 'zod';
import { validar } from './validacion.js';

const esquemaDia = z
  .object({
    ano: z.number().int().min(1900).max(9999),
    mes: z.number().int().min(1).max(12),
    dia: z.number().int().min(1).max(31),
    tipo_dia: z.enum(['S', 'D', 'F']),
  })
  .strict();

export type DiaNoLaborableDto = z.output<typeof esquemaDia>;

export const esquemaListarDias = z.object({
  ano: z.coerce.number().int().min(1900).max(9999).optional(),
  mes: z.coerce.number().int().min(1).max(12).optional(),
});

export type ListarDiasDto = z.output<typeof esquemaListarDias>;

export function validarDia(dato: unknown): DiaNoLaborableDto {
  return validar(esquemaDia, dato);
}

export function validarListarDias(dato: unknown): ListarDiasDto {
  return validar(esquemaListarDias, dato);
}
