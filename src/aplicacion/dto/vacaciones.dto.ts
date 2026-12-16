import { z } from 'zod';
import { rangoValido } from '../../dominio/vacaciones/vacacion.js';
import { validar } from './validacion.js';

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Debe tener formato YYYY-MM-DD.');

const esquemaRango = z
  .object({
    fecha_inicio: fecha,
    fecha_termina: fecha,
  })
  .strict()
  .refine((datos) => rangoValido(datos.fecha_inicio, datos.fecha_termina), {
    path: ['fecha_termina'],
    message: 'fecha_termina debe ser mayor que fecha_inicio.',
  });

export type CrearVacacionDto = z.output<typeof esquemaRango>;
export type EditarVacacionDto = z.output<typeof esquemaRango>;

export const esquemaRevocar = z
  .object({
    motivo_revocacion: z.string().max(200, 'Máximo 200 caracteres.').nullish(),
  })
  .strict();

export type RevocarVacacionDto = z.output<typeof esquemaRevocar>;

export const esquemaListarVacaciones = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  por_pagina: z.coerce.number().int().min(1).max(100).default(20),
  id_usuario: z.coerce.number().int().min(1).optional(),
  estado: z.enum(['pendiente', 'aprobada', 'revocada']).optional(),
  fecha_inicio_desde: fecha.optional(),
  fecha_inicio_hasta: fecha.optional(),
});

export type ListarVacacionesDto = z.output<typeof esquemaListarVacaciones>;

export const esquemaId = z.coerce.number().int().min(1);

export function validarCrearVacacion(dato: unknown): CrearVacacionDto {
  return validar(esquemaRango, dato);
}

export function validarEditarVacacion(dato: unknown): EditarVacacionDto {
  return validar(esquemaRango, dato);
}

export function validarRevocarVacacion(dato: unknown): RevocarVacacionDto {
  return validar(esquemaRevocar, dato ?? {});
}

export function validarListarVacaciones(dato: unknown): ListarVacacionesDto {
  return validar(esquemaListarVacaciones, dato);
}

export function validarId(dato: unknown): number {
  return validar(esquemaId, dato);
}
