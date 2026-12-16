import { ErrorNoAutenticado, ErrorProhibido } from '../../dominio/errores/errores.js';
import type { Principal } from '../../dominio/seguridad/principal.js';
import type { RegistroIdentidad, RepositorioIdentidad } from '../puertos/identidad.port.js';
import type { ClaimsAcceso, VerificadorJwt } from '../puertos/verificador-jwt.port.js';

/** Servicio de aplicación puro: no conoce NestJS, Fastify ni Prisma. */
export class ServicioAutenticacion {
  constructor(
    private readonly verificador: VerificadorJwt,
    private readonly identidad: RepositorioIdentidad,
  ) {}

  async autenticar(token: string): Promise<Principal> {
    const claims: ClaimsAcceso = await this.verificador.verificar(token);
    const registro: RegistroIdentidad | null = await this.identidad.buscarPorId(claims.idUsuario);

    if (registro === null || !registro.estaActivo) {
      throw new ErrorNoAutenticado('El usuario no existe o está inactivo.');
    }
    if (registro.debeCambiarContrasena) {
      throw new ErrorProhibido(
        'Debe cambiar su contraseña en adminusuarios antes de utilizar esta API.',
      );
    }

    return { id: registro.id, roles: registro.roles };
  }
}
