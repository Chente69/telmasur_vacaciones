import { describe, expect, it, vi } from 'vitest';
import type { RepositorioIdentidad } from '../../src/aplicacion/puertos/identidad.port.js';
import type { VerificadorJwt } from '../../src/aplicacion/puertos/verificador-jwt.port.js';
import { ServicioAutenticacion } from '../../src/aplicacion/seguridad/servicio-autenticacion.js';
import {
  ErrorNoAutenticado,
  ErrorProhibido,
} from '../../src/dominio/errores/errores.js';

function servicio(identidad: Partial<RepositorioIdentidad>, idUsuario = 5) {
  const verificador: VerificadorJwt = {
    verificar: vi.fn(async () => ({ idUsuario })),
  };
  return {
    verificador,
    servicio: new ServicioAutenticacion(
      verificador,
      identidad as RepositorioIdentidad,
    ),
  };
}

describe('ServicioAutenticacion', () => {
  it('resuelve principal con roles desde el repositorio de identidad', async () => {
    const { servicio: autenticacion } = servicio({
      buscarPorId: vi.fn(async () => ({
        id: 5,
        estaActivo: true,
        debeCambiarContrasena: false,
        roles: ['REVISOR'] as const,
      })),
    });
    await expect(autenticacion.autenticar('token')).resolves.toEqual({
      id: 5,
      roles: ['REVISOR'],
    });
  });

  it('rechaza usuario inexistente o inactivo con 401', async () => {
    const inexistente = servicio({ buscarPorId: vi.fn(async () => null) });
    await expect(inexistente.servicio.autenticar('token')).rejects.toBeInstanceOf(
      ErrorNoAutenticado,
    );

    const inactivo = servicio({
      buscarPorId: vi.fn(async () => ({
        id: 5,
        estaActivo: false,
        debeCambiarContrasena: false,
        roles: ['REVISOR'] as const,
      })),
    });
    await expect(inactivo.servicio.autenticar('token')).rejects.toMatchObject({ estatus: 401 });
  });

  it('exige cambio de contraseña en adminusuarios con 403', async () => {
    const { servicio: autenticacion } = servicio({
      buscarPorId: vi.fn(async () => ({
        id: 5,
        estaActivo: true,
        debeCambiarContrasena: true,
        roles: ['REVISOR'] as const,
      })),
    });
    await expect(autenticacion.autenticar('token')).rejects.toMatchObject({
      estatus: 403,
      detalle: expect.stringContaining('adminusuarios'),
    } satisfies Partial<ErrorProhibido>);
  });

  it('propaga error del verificador', async () => {
    const verificador: VerificadorJwt = {
      verificar: vi.fn(async () => {
        throw new ErrorNoAutenticado('Token inválido.');
      }),
    };
    const autenticacion = new ServicioAutenticacion(
      verificador,
      { buscarPorId: vi.fn(async () => null) } as unknown as RepositorioIdentidad,
    );
    await expect(autenticacion.autenticar('token')).rejects.toBeInstanceOf(ErrorNoAutenticado);
  });
});
