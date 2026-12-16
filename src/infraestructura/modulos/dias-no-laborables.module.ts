import { Module } from '@nestjs/common';
import { ServicioDiasNoLaborables } from '../../aplicacion/servicios/dias-no-laborables.service.js';
import { REPOSITORIO_DIAS_NO_LABORABLES } from '../../aplicacion/puertos/dias-no-laborables.port.js';
import type { RepositorioDiasNoLaborables } from '../../aplicacion/puertos/dias-no-laborables.port.js';
import { DiasNoLaborablesPrisma } from '../persistencia/adaptadores/dias-no-laborables.prisma.js';
import { DiasNoLaborablesControlador } from '../http/controladores/dias-no-laborables.controlador.js';
import { AuthModule } from './auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [DiasNoLaborablesControlador],
  providers: [
    { provide: REPOSITORIO_DIAS_NO_LABORABLES, useClass: DiasNoLaborablesPrisma },
    {
      provide: ServicioDiasNoLaborables,
      useFactory: (repositorio: RepositorioDiasNoLaborables) =>
        new ServicioDiasNoLaborables(repositorio),
      inject: [REPOSITORIO_DIAS_NO_LABORABLES],
    },
  ],
})
export class DiasNoLaborablesModule {}
