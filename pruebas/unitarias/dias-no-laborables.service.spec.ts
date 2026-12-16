import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RepositorioDiasNoLaborables } from '../../src/aplicacion/puertos/dias-no-laborables.port.js';
import { ServicioDiasNoLaborables } from '../../src/aplicacion/servicios/dias-no-laborables.service.js';
import type { DiaNoLaborable } from '../../src/dominio/dias-no-laborables/dia-no-laborable.js';
import {
  ErrorConflicto,
  ErrorNoEncontrado,
  ErrorProhibido,
} from '../../src/dominio/errores/errores.js';
import type { Principal } from '../../src/dominio/seguridad/principal.js';

const admin: Principal = { id: 2, roles: ['ADMIN'] };
const revisor: Principal = { id: 5, roles: ['REVISOR'] };
const dia: DiaNoLaborable = { id: 10, ano: 2026, mes: 12, dia: 25, tipoDia: 'F' };

function repositorioFalso() {
  return {
    listar: vi.fn(async () => [dia]),
    buscarPorId: vi.fn(async () => dia),
    crear: vi.fn(async () => dia),
    editar: vi.fn(async () => ({ ...dia, dia: 24 })),
    eliminar: vi.fn(async () => true),
    existe: vi.fn(async () => false),
  };
}

describe('ServicioDiasNoLaborables', () => {
  let repo: ReturnType<typeof repositorioFalso>;
  let servicio: ServicioDiasNoLaborables;

  beforeEach(() => {
    repo = repositorioFalso();
    servicio = new ServicioDiasNoLaborables(repo as unknown as RepositorioDiasNoLaborables);
  });

  it('permite lectura a ADMIN y REVISOR con filtros', async () => {
    await expect(servicio.listar({ ano: 2026, mes: 12 }, revisor)).resolves.toEqual({
      datos: [{ id: 10, ano: 2026, mes: 12, dia: 25, tipo_dia: 'F' }],
    });
    expect(repo.listar).toHaveBeenCalledWith({ ano: 2026, mes: 12 });
    await expect(servicio.detalle(10, admin)).resolves.toMatchObject({ id: 10 });
  });

  it('rechaza escritura de REVISOR', async () => {
    const datos = { ano: 2027, mes: 1, dia: 1, tipoDia: 'F' as const };
    await expect(servicio.crear(datos, revisor)).rejects.toBeInstanceOf(ErrorProhibido);
    await expect(servicio.editar(10, datos, revisor)).rejects.toBeInstanceOf(ErrorProhibido);
    await expect(servicio.eliminar(10, revisor)).rejects.toBeInstanceOf(ErrorProhibido);
  });

  it('valida mes/día y rechaza duplicados', async () => {
    const datos = { ano: 2027, mes: 1, dia: 32, tipoDia: 'F' as const };
    await expect(servicio.crear(datos, admin)).rejects.toMatchObject({ estatus: 422 });

    repo.existe.mockResolvedValueOnce(true);
    await expect(
      servicio.crear({ ...datos, dia: 1 }, admin),
    ).rejects.toBeInstanceOf(ErrorConflicto);
    expect(repo.crear).not.toHaveBeenCalled();
  });

  it('edita con exclusión del propio id y reporta 404', async () => {
    const datos = { ano: 2026, mes: 12, dia: 24, tipoDia: 'F' as const };
    await expect(servicio.editar(10, datos, admin)).resolves.toMatchObject({ dia: 24 });
    expect(repo.existe).toHaveBeenCalledWith(2026, 12, 24, 10);

    repo.buscarPorId.mockResolvedValueOnce(null);
    await expect(servicio.editar(999, datos, admin)).rejects.toBeInstanceOf(ErrorNoEncontrado);
  });

  it('elimina y reporta 404 si no existe', async () => {
    await expect(servicio.eliminar(10, admin)).resolves.toBeUndefined();
    repo.eliminar.mockResolvedValueOnce(false);
    await expect(servicio.eliminar(999, admin)).rejects.toBeInstanceOf(ErrorNoEncontrado);
  });
});
