export const ROLES = ['ADMIN', 'REVISOR'] as const;
export type Rol = (typeof ROLES)[number];

export type Principal = {
  readonly id: number;
  readonly roles: readonly Rol[];
};

export function tieneRol(principal: Principal, requeridos: readonly Rol[]): boolean {
  return requeridos.some((rol) => principal.roles.includes(rol));
}
