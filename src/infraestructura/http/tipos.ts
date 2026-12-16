import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../dominio/seguridad/principal.js';

export interface PeticionAutenticada extends FastifyRequest {
  principal: Principal;
}
