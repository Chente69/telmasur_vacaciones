import { SetMetadata } from '@nestjs/common';
import type { Rol } from '../../../dominio/seguridad/principal.js';

export const CLAVE_ROLES = 'roles';
export const Roles = (...roles: Rol[]) => SetMetadata(CLAVE_ROLES, roles);
