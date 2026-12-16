import { jwtVerify } from 'jose';
import { ErrorNoAutenticado } from '../../dominio/errores/errores.js';
import type { ClaimsAcceso, VerificadorJwt } from '../../aplicacion/puertos/verificador-jwt.port.js';
import { env } from '../config/env.config.js';

/** Valida localmente los JWT emitidos por adminusuarios (HS256, mismo secreto). */
export class JoseVerificador implements VerificadorJwt {
  private readonly clave = new TextEncoder().encode(env.JWT_SECRET);

  async verificar(token: string): Promise<ClaimsAcceso> {
    try {
      const { payload } = await jwtVerify(token, this.clave, { algorithms: ['HS256'] });
      if (payload.tipo !== 'acceso') {
        throw new ErrorNoAutenticado('El token no es de acceso.');
      }
      const idUsuario = Number(payload.sub);
      if (!Number.isInteger(idUsuario) || idUsuario <= 0) {
        throw new ErrorNoAutenticado('El token no identifica un usuario válido.');
      }
      return { idUsuario };
    } catch (error) {
      if (error instanceof ErrorNoAutenticado) throw error;
      throw new ErrorNoAutenticado('Token de acceso inválido o vencido.');
    }
  }
}
