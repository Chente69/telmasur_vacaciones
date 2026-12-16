import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { Principal } from '../../../dominio/seguridad/principal.js';
import { ServicioDiasNoLaborables } from '../../../aplicacion/servicios/dias-no-laborables.service.js';
import {
  validarDia,
  validarListarDias,
} from '../../../aplicacion/dto/dias-no-laborables.dto.js';
import { validarId } from '../../../aplicacion/dto/vacaciones.dto.js';
import { PrincipalActual } from '../decoradores/principal.decorator.js';
import { Roles } from '../decoradores/roles.decorator.js';
import { AuthGuard } from '../guards/auth.guard.js';
import { RolesGuard } from '../guards/roles.guard.js';

@Controller('dias-no-laborables')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMIN', 'REVISOR')
export class DiasNoLaborablesControlador {
  constructor(private readonly servicio: ServicioDiasNoLaborables) {}

  @Get()
  async listar(@Query() consulta: unknown, @PrincipalActual() principal: Principal) {
    const filtros = validarListarDias(consulta);
    return this.servicio.listar({ ano: filtros.ano, mes: filtros.mes }, principal);
  }

  @Get(':id')
  async detalle(@Param('id') id: string, @PrincipalActual() principal: Principal) {
    return this.servicio.detalle(validarId(id), principal);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles('ADMIN')
  async crear(@Body() cuerpo: unknown, @PrincipalActual() principal: Principal) {
    const datos = validarDia(cuerpo);
    return this.servicio.crear(
      { ano: datos.ano, mes: datos.mes, dia: datos.dia, tipoDia: datos.tipo_dia },
      principal,
    );
  }

  @Patch(':id')
  @Roles('ADMIN')
  async editar(
    @Param('id') id: string,
    @Body() cuerpo: unknown,
    @PrincipalActual() principal: Principal,
  ) {
    const datos = validarDia(cuerpo);
    return this.servicio.editar(
      validarId(id),
      { ano: datos.ano, mes: datos.mes, dia: datos.dia, tipoDia: datos.tipo_dia },
      principal,
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('ADMIN')
  async eliminar(@Param('id') id: string, @PrincipalActual() principal: Principal) {
    await this.servicio.eliminar(validarId(id), principal);
  }
}
