import { Module } from '@nestjs/common';
import { ServicioVacaciones } from '../../aplicacion/servicios/vacaciones.service.js';
import { REPOSITORIO_VACACIONES } from '../../aplicacion/puertos/vacaciones.port.js';
import type { RepositorioVacaciones } from '../../aplicacion/puertos/vacaciones.port.js';
import { VacacionesPrisma } from '../persistencia/adaptadores/vacaciones.prisma.js';
import { VacacionesControlador } from '../http/controladores/vacaciones.controlador.js';
import { AuthModule } from './auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [VacacionesControlador],
  providers: [
    { provide: REPOSITORIO_VACACIONES, useClass: VacacionesPrisma },
    {
      provide: ServicioVacaciones,
      useFactory: (repositorio: RepositorioVacaciones) => new ServicioVacaciones(repositorio),
      inject: [REPOSITORIO_VACACIONES],
    },
  ],
})
export class VacacionesModule {}
