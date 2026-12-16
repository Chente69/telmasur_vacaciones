import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RepositorioVacaciones } from '../../src/aplicacion/puertos/vacaciones.port.js';
import { ServicioVacaciones } from '../../src/aplicacion/servicios/vacaciones.service.js';
import {
  ErrorConflicto,
  ErrorNoEncontrado,
  ErrorProhibido,
  ErrorValidacion,
} from '../../src/dominio/errores/errores.js';
import type { Principal } from '../../src/dominio/seguridad/principal.js';
import type { Vacacion } from '../../src/dominio/vacaciones/vacacion.js';

const admin: Principal = { id: 2, roles: ['ADMIN'] };
const revisor: Principal = { id: 5, roles: ['REVISOR'] };

function vacacion(cambios: Partial<Vacacion> = {}): Vacacion {
  return {
    id: 1,
    idUsuario: 5,
    fechaSolicitud: new Date('2026-12-16T10:00:00.000Z'),
    fechaInicio: '2027-01-10',
    fechaTermina: '2027-01-12',
    fechaRevocacion: null,
    motivoRevocacion: null,
    idUsuarioRevoca: null,
    fechaAprobacion: null,
    idUsuarioAprueba: null,
    ...cambios,
  };
}

function repositorioFalso() {
  return {
    crear: vi.fn(async (datos: { idUsuario: number; fechaInicio: string; fechaTermina: string }) =>
      vacacion({ idUsuario: datos.idUsuario, fechaInicio: datos.fechaInicio, fechaTermina: datos.fechaTermina }),
    ),
    listar: vi.fn(async () => ({ datos: [vacacion()], total: 1 })),
    buscarPorId: vi.fn(async () => vacacion()),
    editar: vi.fn(async (id: number, datos: { fechaInicio: string; fechaTermina: string }) =>
      vacacion({ id, ...datos }),
    ),
    aprobar: vi.fn(async (id: number, idActor: number) => ({
      tipo: 'ok' as const,
      vacacion: vacacion({
        id,
        fechaAprobacion: new Date('2026-12-16T11:00:00.000Z'),
        idUsuarioAprueba: idActor,
      }),
    })),
    revocar: vi.fn(async (id: number, idActor: number, motivo: string | null) => ({
      tipo: 'ok' as const,
      vacacion: vacacion({
        id,
        fechaAprobacion: new Date('2026-12-16T11:00:00.000Z'),
        idUsuarioAprueba: 2,
        fechaRevocacion: new Date('2026-12-16T12:00:00.000Z'),
        idUsuarioRevoca: idActor,
        motivoRevocacion: motivo,
      }),
    })),
    haySolape: vi.fn(async () => false),
  };
}

describe('ServicioVacaciones', () => {
  let repo: ReturnType<typeof repositorioFalso>;
  let servicio: ServicioVacaciones;

  beforeEach(() => {
    repo = repositorioFalso();
    servicio = new ServicioVacaciones(repo as unknown as RepositorioVacaciones);
  });

  const fechas = { fechaInicio: '2027-01-10', fechaTermina: '2027-01-12' };

  it('crea como REVISOR fijando el usuario del token y estado pendiente', async () => {
    const resultado = await servicio.crear(fechas, revisor);
    expect(repo.crear).toHaveBeenCalledWith({ idUsuario: 5, ...fechas });
    expect(repo.haySolape).toHaveBeenCalledWith(5, fechas.fechaInicio, fechas.fechaTermina, undefined);
    expect(resultado.estado).toBe('pendiente');
    expect(resultado.id_usuario).toBe(5);
  });

  it('rechaza creación por ADMIN', async () => {
    await expect(servicio.crear(fechas, admin)).rejects.toBeInstanceOf(ErrorProhibido);
    expect(repo.crear).not.toHaveBeenCalled();
  });

  it('rechaza rango inválido con 422 y detalle de campo', async () => {
    await expect(
      servicio.crear({ fechaInicio: '2027-01-12', fechaTermina: '2027-01-10' }, revisor),
    ).rejects.toMatchObject({
      estatus: 422,
      errores: [{ campo: 'fecha_termina', codigo: 'rango_invalido' }],
    } satisfies Partial<ErrorValidacion>);
  });

  it('rechaza solape con solicitud propia pendiente/aprobada', async () => {
    repo.haySolape.mockResolvedValueOnce(true);
    await expect(servicio.crear(fechas, revisor)).rejects.toBeInstanceOf(ErrorConflicto);
    expect(repo.crear).not.toHaveBeenCalled();
  });

  it('REVISOR lista solo propias; ADMIN lista todas', async () => {
    await servicio.listar({ pagina: 2, porPagina: 10 }, revisor);
    expect(repo.listar).toHaveBeenCalledWith(
      expect.objectContaining({ idUsuario: 5, pagina: 2, porPagina: 10 }),
    );

    await servicio.listar({ pagina: 1, porPagina: 20, idUsuario: 9 }, admin);
    expect(repo.listar).toHaveBeenLastCalledWith(
      expect.objectContaining({ idUsuario: 9, pagina: 1, porPagina: 20 }),
    );
  });

  it('REVISOR no ve detalle ajeno (404); ADMIN ve cualquiera', async () => {
    repo.buscarPorId.mockResolvedValueOnce(vacacion({ idUsuario: 99 }));
    await expect(servicio.detalle(1, revisor)).rejects.toBeInstanceOf(ErrorNoEncontrado);
    await expect(servicio.detalle(1, admin)).resolves.toMatchObject({ id: 1 });
  });

  it('edita solo solicitud propia y pendiente, excluyéndola del solape', async () => {
    await expect(servicio.editar(1, fechas, admin)).rejects.toBeInstanceOf(ErrorProhibido);

    repo.buscarPorId.mockResolvedValueOnce(vacacion({ idUsuario: 99 }));
    await expect(servicio.editar(1, fechas, revisor)).rejects.toBeInstanceOf(ErrorNoEncontrado);

    repo.buscarPorId.mockResolvedValueOnce(
      vacacion({ fechaAprobacion: new Date('2026-12-16T11:00:00.000Z') }),
    );
    await expect(servicio.editar(1, fechas, revisor)).rejects.toBeInstanceOf(ErrorConflicto);

    const resultado = await servicio.editar(1, fechas, revisor);
    expect(repo.haySolape).toHaveBeenCalledWith(5, fechas.fechaInicio, fechas.fechaTermina, 1);
    expect(resultado.fecha_termina).toBe(fechas.fechaTermina);
  });

  it('aprueba solo ADMIN y solo pendiente', async () => {
    await expect(servicio.aprobar(1, revisor)).rejects.toBeInstanceOf(ErrorProhibido);
    const aprobada = await servicio.aprobar(1, admin);
    expect(aprobada.estado).toBe('aprobada');
    expect(aprobada.id_usuario_aprueba).toBe(2);

    repo.aprobar.mockResolvedValueOnce({ tipo: 'no-encontrado' });
    await expect(servicio.aprobar(404, admin)).rejects.toBeInstanceOf(ErrorNoEncontrado);
    repo.aprobar.mockResolvedValueOnce({ tipo: 'conflicto', vacacion: vacacion() });
    await expect(servicio.aprobar(1, admin)).rejects.toBeInstanceOf(ErrorConflicto);
  });

  it('revoca solo ADMIN, conserva aprobación y rechaza revocada', async () => {
    await expect(servicio.revocar(1, null, revisor)).rejects.toBeInstanceOf(ErrorProhibido);
    const revocada = await servicio.revocar(1, 'Motivo', admin);
    expect(revocada.estado).toBe('revocada');
    expect(revocada.motivo_revocacion).toBe('Motivo');
    expect(revocada.fecha_aprobacion).not.toBeNull();
    expect(revocada.id_usuario_aprueba).toBe(2);

    repo.revocar.mockResolvedValueOnce({ tipo: 'conflicto', vacacion: vacacion() });
    await expect(servicio.revocar(1, null, admin)).rejects.toBeInstanceOf(ErrorConflicto);
    repo.revocar.mockResolvedValueOnce({ tipo: 'no-encontrado' });
    await expect(servicio.revocar(404, null, admin)).rejects.toBeInstanceOf(ErrorNoEncontrado);
  });
});
