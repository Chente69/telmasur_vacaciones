import type { Rol } from '../seguridad/principal.js';

export type EstadoVacacion = 'pendiente' | 'aprobada' | 'revocada';

/** Entidad de dominio. Las fechas de rango se guardan como YYYY-MM-DD. */
export type Vacacion = {
  readonly id: number;
  readonly idUsuario: number;
  readonly fechaSolicitud: Date;
  readonly fechaInicio: string;
  readonly fechaTermina: string;
  readonly fechaRevocacion: Date | null;
  readonly motivoRevocacion: string | null;
  readonly idUsuarioRevoca: number | null;
  readonly fechaAprobacion: Date | null;
  readonly idUsuarioAprueba: number | null;
};

/** Representación JSON del contrato (snake_case). */
export type VacacionRespuesta = {
  id: number;
  id_usuario: number;
  fecha_solicitud: string;
  fecha_inicio: string;
  fecha_termina: string;
  fecha_revocacion: string | null;
  motivo_revocacion: string | null;
  id_usuario_revoca: number | null;
  fecha_aprobacion: string | null;
  id_usuario_aprueba: number | null;
  estado: EstadoVacacion;
};

export function estadoDe(vacacion: Vacacion): EstadoVacacion {
  if (vacacion.fechaRevocacion !== null) return 'revocada';
  if (vacacion.fechaAprobacion !== null) return 'aprobada';
  return 'pendiente';
}

export function aRespuesta(vacacion: Vacacion): VacacionRespuesta {
  return {
    id: vacacion.id,
    id_usuario: vacacion.idUsuario,
    fecha_solicitud: vacacion.fechaSolicitud.toISOString(),
    fecha_inicio: vacacion.fechaInicio,
    fecha_termina: vacacion.fechaTermina,
    fecha_revocacion: vacacion.fechaRevocacion?.toISOString() ?? null,
    motivo_revocacion: vacacion.motivoRevocacion,
    id_usuario_revoca: vacacion.idUsuarioRevoca,
    fecha_aprobacion: vacacion.fechaAprobacion?.toISOString() ?? null,
    id_usuario_aprueba: vacacion.idUsuarioAprueba,
    estado: estadoDe(vacacion),
  };
}

export function rangoValido(inicio: string, termina: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(inicio) && /^\d{4}-\d{2}-\d{2}$/.test(termina) && inicio < termina;
}

export function solapa(
  inicio: string,
  termina: string,
  otroInicio: string,
  otroTermina: string,
): boolean {
  return inicio <= otroTermina && termina >= otroInicio;
}

export function puedeEditar(vacacion: Vacacion, principalId: number, rol: Rol): boolean {
  return rol === 'REVISOR' && vacacion.idUsuario === principalId && estadoDe(vacacion) === 'pendiente';
}
