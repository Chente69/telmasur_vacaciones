import type { Rol } from '../../dominio/seguridad/principal.js';

export type RegistroIdentidad = {
  readonly id: number;
  readonly estaActivo: boolean;
  readonly debeCambiarContrasena: boolean;
  readonly roles: readonly Rol[];
};

export const REPOSITORIO_IDENTIDAD = Symbol('RepositorioIdentidad');

export interface RepositorioIdentidad {
  buscarPorId(id: number): Promise<RegistroIdentidad | null>;
}
