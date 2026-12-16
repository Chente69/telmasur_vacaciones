import {
  Body,
  Controller,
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
import { ServicioVacaciones } from '../../../aplicacion/servicios/vacaciones.service.js';
import {
  validarCrearVacacion,
  validarEditarVacacion,
  validarId,
  validarListarVacaciones,
  validarRevocarVacacion,
} from '../../../aplicacion/dto/vacaciones.dto.js';
import { PrincipalActual } from '../decoradores/principal.decorator.js';
import { Roles } from '../decoradores/roles.decorator.js';
import { AuthGuard } from '../guards/auth.guard.js';
import { RolesGuard } from '../guards/roles.guard.js';

@Controller('vacaciones')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMIN', 'REVISOR')
export class VacacionesControlador {
  constructor(private readonly servicio: ServicioVacaciones) {}

  @Get()
  async listar(@Query() consulta: unknown, @PrincipalActual() principal: Principal) {
    const filtros = validarListarVacaciones(consulta);
    return this.servicio.listar(
      {
        pagina: filtros.pagina,
        porPagina: filtros.por_pagina,
        idUsuario: filtros.id_usuario,
        estado: filtros.estado,
        fechaInicioDesde: filtros.fecha_inicio_desde,
        fechaInicioHasta: filtros.fecha_inicio_hasta,
      },
      principal,
    );
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles('REVISOR')
  async crear(@Body() cuerpo: unknown, @PrincipalActual() principal: Principal) {
    const datos = validarCrearVacacion(cuerpo);
    return this.servicio.crear(
      { fechaInicio: datos.fecha_inicio, fechaTermina: datos.fecha_termina },
      principal,
    );
  }

  @Get(':id')
  async detalle(@Param('id') id: string, @PrincipalActual() principal: Principal) {
    return this.servicio.detalle(validarId(id), principal);
  }

  @Patch(':id')
  @Roles('REVISOR')
  async editar(
    @Param('id') id: string,
    @Body() cuerpo: unknown,
    @PrincipalActual() principal: Principal,
  ) {
    const datos = validarEditarVacacion(cuerpo);
    return this.servicio.editar(
      validarId(id),
      { fechaInicio: datos.fecha_inicio, fechaTermina: datos.fecha_termina },
      principal,
    );
  }

  @Post(':id/aprobar')
  @HttpCode(HttpStatus.OK)
  @Roles('ADMIN')
  async aprobar(@Param('id') id: string, @PrincipalActual() principal: Principal) {
    return this.servicio.aprobar(validarId(id), principal);
  }

  @Post(':id/revocar')
  @HttpCode(HttpStatus.OK)
  @Roles('ADMIN')
  async revocar(
    @Param('id') id: string,
    @Body() cuerpo: unknown,
    @PrincipalActual() principal: Principal,
  ) {
    const datos = validarRevocarVacacion(cuerpo);
    return this.servicio.revocar(validarId(id), datos.motivo_revocacion ?? null, principal);
  }
}
