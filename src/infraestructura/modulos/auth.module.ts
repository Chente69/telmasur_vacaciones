import { Module } from '@nestjs/common';
import { ServicioAutenticacion } from '../../aplicacion/seguridad/servicio-autenticacion.js';
import {
  REPOSITORIO_IDENTIDAD,
} from '../../aplicacion/puertos/identidad.port.js';
import { VERIFICADOR_JWT } from '../../aplicacion/puertos/verificador-jwt.port.js';
import type { RepositorioIdentidad } from '../../aplicacion/puertos/identidad.port.js';
import type { VerificadorJwt } from '../../aplicacion/puertos/verificador-jwt.port.js';
import { IdentidadPrisma } from '../persistencia/adaptadores/identidad.prisma.js';
import { JoseVerificador } from '../seguridad/jose-verificador.js';
import { AuthGuard } from '../http/guards/auth.guard.js';
import { RolesGuard } from '../http/guards/roles.guard.js';

@Module({
  providers: [
    { provide: VERIFICADOR_JWT, useClass: JoseVerificador },
    { provide: REPOSITORIO_IDENTIDAD, useClass: IdentidadPrisma },
    {
      provide: ServicioAutenticacion,
      useFactory: (verificador: VerificadorJwt, identidad: RepositorioIdentidad) =>
        new ServicioAutenticacion(verificador, identidad),
      inject: [VERIFICADOR_JWT, REPOSITORIO_IDENTIDAD],
    },
    AuthGuard,
    RolesGuard,
  ],
  exports: [ServicioAutenticacion, AuthGuard, RolesGuard],
})
export class AuthModule {}
