import { Module } from '@nestjs/common';
import { PrismaModule } from './infraestructura/persistencia/prisma/prisma.module.js';
import { SaludControlador } from './infraestructura/http/controladores/salud.controlador.js';
import { AuthModule } from './infraestructura/modulos/auth.module.js';
import { VacacionesModule } from './infraestructura/modulos/vacaciones.module.js';
import { DiasNoLaborablesModule } from './infraestructura/modulos/dias-no-laborables.module.js';

@Module({
  imports: [PrismaModule, AuthModule, VacacionesModule, DiasNoLaborablesModule],
  controllers: [SaludControlador],
})
export class AppModule {}
