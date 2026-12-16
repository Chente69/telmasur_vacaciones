import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { ServicioAutenticacion } from '../../src/aplicacion/seguridad/servicio-autenticacion.js';
import {
  ErrorNoAutenticado,
  ErrorProhibido,
} from '../../src/dominio/errores/errores.js';
import type { Principal } from '../../src/dominio/seguridad/principal.js';
import { AuthGuard } from '../../src/infraestructura/http/guards/auth.guard.js';
import { RolesGuard } from '../../src/infraestructura/http/guards/roles.guard.js';
import { CLAVE_ROLES } from '../../src/infraestructura/http/decoradores/roles.decorator.js';
import type { PeticionAutenticada } from '../../src/infraestructura/http/tipos.js';

function contexto(peticion: Partial<PeticionAutenticada>, objetivo: object = {}): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => peticion }),
    getHandler: () => objetivo,
    getClass: () => objetivo,
  } as unknown as ExecutionContext;
}

describe('AuthGuard', () => {
  const principal: Principal = { id: 5, roles: ['REVISOR'] };
  const autenticacion = {
    autenticar: async () => principal,
  } as unknown as ServicioAutenticacion;

  it('rechaza peticiones sin Bearer', async () => {
    const guard = new AuthGuard(autenticacion);
    await expect(guard.canActivate(contexto({ headers: {} }))).rejects.toBeInstanceOf(
      ErrorNoAutenticado,
    );
    await expect(
      guard.canActivate(contexto({ headers: { authorization: 'Bearer ' } })),
    ).rejects.toBeInstanceOf(ErrorNoAutenticado);
  });

  it('autentica y adjunta el principal a la petición', async () => {
    const peticion: Partial<PeticionAutenticada> = {
      headers: { authorization: 'Bearer token-valido' },
    };
    const guard = new AuthGuard(autenticacion);
    await expect(guard.canActivate(contexto(peticion))).resolves.toBe(true);
    expect(peticion.principal).toEqual(principal);
  });
});

describe('RolesGuard', () => {
  const reflector = new Reflector();

  it('permite pasar si no hay roles declarados', () => {
    expect(new RolesGuard(reflector).canActivate(contexto({}))).toBe(true);
  });

  it('exige sesión y rol', () => {
    const objetivo = {};
    Reflect.defineMetadata(CLAVE_ROLES, ['ADMIN'], objetivo);
    const guard = new RolesGuard(reflector);

    expect(() => guard.canActivate(contexto({}, objetivo))).toThrow(ErrorNoAutenticado);
    expect(() =>
      guard.canActivate(contexto({ principal: { id: 5, roles: ['REVISOR'] } }, objetivo)),
    ).toThrow(ErrorProhibido);
    expect(
      guard.canActivate(contexto({ principal: { id: 2, roles: ['ADMIN'] } }, objetivo)),
    ).toBe(true);
    expect(
      guard.canActivate(
        contexto({ principal: { id: 2, roles: ['ADMIN', 'REVISOR'] } }, objetivo),
      ),
    ).toBe(true);
  });
});
