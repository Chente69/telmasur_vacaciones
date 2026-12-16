import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ErrorNoAutenticado } from '../../../dominio/errores/errores.js';
import { ServicioAutenticacion } from '../../../aplicacion/seguridad/servicio-autenticacion.js';
import type { PeticionAutenticada } from '../tipos.js';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly autenticacion: ServicioAutenticacion) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const peticion = contexto.switchToHttp().getRequest<PeticionAutenticada>();
    const cabecera = peticion.headers.authorization;

    if (typeof cabecera !== 'string' || !cabecera.startsWith('Bearer ')) {
      throw new ErrorNoAutenticado('Se requiere un token Bearer.');
    }
    const token = cabecera.slice(7).trim();
    if (token.length === 0) throw new ErrorNoAutenticado('Token Bearer vacío.');

    peticion.principal = await this.autenticacion.autenticar(token);
    return true;
  }
}
