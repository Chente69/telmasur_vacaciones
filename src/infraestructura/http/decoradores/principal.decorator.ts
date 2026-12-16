import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Principal } from '../../../dominio/seguridad/principal.js';
import type { PeticionAutenticada } from '../tipos.js';

export const PrincipalActual = createParamDecorator(
  (_dato: unknown, contexto: ExecutionContext): Principal =>
    contexto.switchToHttp().getRequest<PeticionAutenticada>().principal,
);
