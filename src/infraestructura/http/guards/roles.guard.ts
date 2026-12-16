import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorNoAutenticado, ErrorProhibido } from '../../../dominio/errores/errores.js';
import { tieneRol, type Rol } from '../../../dominio/seguridad/principal.js';
import type { PeticionAutenticada } from '../tipos.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const requeridos = this.reflector.getAllAndOverride<Rol[]>('roles', [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (requeridos === undefined || requeridos.length === 0) return true;

    const peticion = contexto.switchToHttp().getRequest<PeticionAutenticada>();
    if (peticion.principal === undefined) {
      throw new ErrorNoAutenticado('Sesión no establecida.');
    }
    if (!tieneRol(peticion.principal, requeridos)) {
      throw new ErrorProhibido('Rol no autorizado para esta operación.');
    }
    return true;
  }
}
