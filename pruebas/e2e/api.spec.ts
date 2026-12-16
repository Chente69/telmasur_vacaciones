import { Test, type TestingModule } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AuthModule } from '../../src/infraestructura/modulos/auth.module.js';
import { VacacionesModule } from '../../src/infraestructura/modulos/vacaciones.module.js';
import { DiasNoLaborablesModule } from '../../src/infraestructura/modulos/dias-no-laborables.module.js';
import { ProblemFilter } from '../../src/infraestructura/http/filtros/problema/problem.filter.js';
import { SaludControlador } from '../../src/infraestructura/http/controladores/salud.controlador.js';
import { PrismaService } from '../../src/infraestructura/persistencia/prisma/prisma.service.js';
import { REPOSITORIO_IDENTIDAD } from '../../src/aplicacion/puertos/identidad.port.js';
import { VERIFICADOR_JWT } from '../../src/aplicacion/puertos/verificador-jwt.port.js';
import {
  REPOSITORIO_VACACIONES,
  type DatosCrearVacacion,
  type DatosEditarVacacion,
  type FiltrosVacaciones,
  type RepositorioVacaciones,
  type ResultadoTransicion,
} from '../../src/aplicacion/puertos/vacaciones.port.js';
import {
  REPOSITORIO_DIAS_NO_LABORABLES,
  type DatosDiaNoLaborable,
  type FiltrosDiasNoLaborables,
  type RepositorioDiasNoLaborables,
} from '../../src/aplicacion/puertos/dias-no-laborables.port.js';
import { ErrorConflicto, ErrorNoAutenticado } from '../../src/dominio/errores/errores.js';
import {
  estadoDe,
  solapa,
  type Vacacion,
} from '../../src/dominio/vacaciones/vacacion.js';
import type { DiaNoLaborable, TipoDia } from '../../src/dominio/dias-no-laborables/dia-no-laborable.js';
import type { RegistroIdentidad } from '../../src/aplicacion/puertos/identidad.port.js';

class VacacionesMemoria implements RepositorioVacaciones {
  private datos: Vacacion[] = [];
  private siguiente = 1;

  reiniciar(): void {
    this.datos = [];
    this.siguiente = 1;
  }

  async crear(datos: DatosCrearVacacion): Promise<Vacacion> {
    const fila: Vacacion = {
      id: this.siguiente++,
      idUsuario: datos.idUsuario,
      fechaSolicitud: new Date('2026-12-16T10:00:00.000Z'),
      fechaInicio: datos.fechaInicio,
      fechaTermina: datos.fechaTermina,
      fechaRevocacion: null,
      motivoRevocacion: null,
      idUsuarioRevoca: null,
      fechaAprobacion: null,
      idUsuarioAprueba: null,
    };
    this.datos.push(fila);
    return fila;
  }

  async listar(filtros: FiltrosVacaciones): Promise<{ datos: Vacacion[]; total: number }> {
    const filtradas = this.datos.filter((fila) => {
      if (filtros.idUsuario !== undefined && fila.idUsuario !== filtros.idUsuario) return false;
      if (filtros.estado !== undefined && estadoDe(fila) !== filtros.estado) return false;
      if (filtros.fechaInicioDesde !== undefined && fila.fechaInicio < filtros.fechaInicioDesde) return false;
      if (filtros.fechaInicioHasta !== undefined && fila.fechaInicio > filtros.fechaInicioHasta) return false;
      return true;
    });
    const desde = (filtros.pagina - 1) * filtros.porPagina;
    return { datos: filtradas.slice(desde, desde + filtros.porPagina), total: filtradas.length };
  }

  async buscarPorId(id: number): Promise<Vacacion | null> {
    return this.datos.find((fila) => fila.id === id) ?? null;
  }

  async editar(
    id: number,
    datos: DatosEditarVacacion,
    idUsuario: number,
  ): Promise<Vacacion | null> {
    const fila = this.datos.find((actual) => actual.id === id);
    if (fila === undefined || fila.idUsuario !== idUsuario || estadoDe(fila) !== 'pendiente') {
      return null;
    }
    fila.fechaInicio = datos.fechaInicio;
    fila.fechaTermina = datos.fechaTermina;
    return fila;
  }

  async aprobar(id: number, idActor: number): Promise<ResultadoTransicion> {
    const fila = this.datos.find((actual) => actual.id === id);
    if (fila === undefined) return { tipo: 'no-encontrado' };
    if (estadoDe(fila) !== 'pendiente') return { tipo: 'conflicto', vacacion: fila };
    fila.fechaAprobacion = new Date('2026-12-16T11:00:00.000Z');
    fila.idUsuarioAprueba = idActor;
    return { tipo: 'ok', vacacion: fila };
  }

  async revocar(id: number, idActor: number, motivo: string | null): Promise<ResultadoTransicion> {
    const fila = this.datos.find((actual) => actual.id === id);
    if (fila === undefined) return { tipo: 'no-encontrado' };
    if (estadoDe(fila) === 'revocada') return { tipo: 'conflicto', vacacion: fila };
    fila.fechaRevocacion = new Date('2026-12-16T12:00:00.000Z');
    fila.idUsuarioRevoca = idActor;
    fila.motivoRevocacion = motivo;
    return { tipo: 'ok', vacacion: fila };
  }

  async haySolape(
    idUsuario: number,
    inicio: string,
    termina: string,
    excluirId?: number,
  ): Promise<boolean> {
    return this.datos.some(
      (fila) =>
        fila.idUsuario === idUsuario &&
        fila.id !== excluirId &&
        estadoDe(fila) !== 'revocada' &&
        solapa(inicio, termina, fila.fechaInicio, fila.fechaTermina),
    );
  }
}

class DiasMemoria implements RepositorioDiasNoLaborables {
  private datos: DiaNoLaborable[] = [];
  private siguiente = 11;

  reiniciar(): void {
    this.datos = [{ id: 10, ano: 2026, mes: 12, dia: 25, tipoDia: 'F' }];
    this.siguiente = 11;
  }

  async listar(filtros: FiltrosDiasNoLaborables): Promise<DiaNoLaborable[]> {
    return this.datos.filter(
      (fila) =>
        (filtros.ano === undefined || fila.ano === filtros.ano) &&
        (filtros.mes === undefined || fila.mes === filtros.mes),
    );
  }

  async buscarPorId(id: number): Promise<DiaNoLaborable | null> {
    return this.datos.find((fila) => fila.id === id) ?? null;
  }

  async crear(datos: DatosDiaNoLaborable): Promise<DiaNoLaborable> {
    if (await this.existe(datos.ano, datos.mes, datos.dia)) {
      throw new ErrorConflicto('Ya existe un día no laborable para esa fecha.');
    }
    const fila: DiaNoLaborable = { id: this.siguiente++, ...datos };
    this.datos.push(fila);
    return fila;
  }

  async editar(id: number, datos: DatosDiaNoLaborable): Promise<DiaNoLaborable | null> {
    const fila = this.datos.find((actual) => actual.id === id);
    if (fila === undefined) return null;
    Object.assign(fila, datos);
    return fila;
  }

  async eliminar(id: number): Promise<boolean> {
    const indice = this.datos.findIndex((fila) => fila.id === id);
    if (indice < 0) return false;
    this.datos.splice(indice, 1);
    return true;
  }

  async existe(ano: number, mes: number, dia: number, excluirId?: number): Promise<boolean> {
    return this.datos.some(
      (fila) =>
        fila.ano === ano &&
        fila.mes === mes &&
        fila.dia === dia &&
        fila.id !== excluirId,
    );
  }
}

const vacaciones = new VacacionesMemoria();
const dias = new DiasMemoria();

const identificaciones: Record<number, RegistroIdentidad> = {
  2: { id: 2, estaActivo: true, debeCambiarContrasena: false, roles: ['ADMIN'] },
  5: { id: 5, estaActivo: true, debeCambiarContrasena: false, roles: ['REVISOR'] },
  6: { id: 6, estaActivo: false, debeCambiarContrasena: false, roles: ['REVISOR'] },
  7: { id: 7, estaActivo: true, debeCambiarContrasena: true, roles: ['REVISOR'] },
};

type Respuesta = {
  status: number;
  cuerpo: unknown;
  cabeceras: Record<string, string | string[] | undefined>;
};

describe('API /api/v1 (E2E en proceso)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    const modulo: TestingModule = await Test.createTestingModule({
      imports: [AuthModule, VacacionesModule, DiasNoLaborablesModule],
      controllers: [SaludControlador],
      providers: [
        {
          provide: PrismaService,
          useValue: { $queryRaw: async () => [{ '?column?': 1 }] },
        },
      ],
    })
      .overrideProvider(VERIFICADOR_JWT)
      .useValue({
        verificar: async (token: string) => {
          if (token === 'invalido') throw new ErrorNoAutenticado('Token inválido.');
          const id = Number(token.replace('u-', ''));
          if (!Number.isInteger(id) || id <= 0) throw new ErrorNoAutenticado('Token inválido.');
          return { idUsuario: id };
        },
      })
      .overrideProvider(REPOSITORIO_IDENTIDAD)
      .useValue({ buscarPorId: async (id: number) => identificaciones[id] ?? null })
      .overrideProvider(REPOSITORIO_VACACIONES)
      .useValue(vacaciones)
      .overrideProvider(REPOSITORIO_DIAS_NO_LABORABLES)
      .useValue(dias)
      .compile();

    app = modulo.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    app.useGlobalFilters(new ProblemFilter());
    app.setGlobalPrefix('api/v1', { exclude: ['health/live', 'health/ready'] });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    vacaciones.reiniciar();
    dias.reiniciar();
  });

  async function llamar(
    metodo: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    url: string,
    opciones: { usuario?: number | 'invalido'; cuerpo?: unknown } = {},
  ): Promise<Respuesta> {
    const respuesta = await app.getHttpAdapter().getInstance().inject({
      method: metodo,
      url,
      headers: {
        ...(opciones.usuario !== undefined
          ? { authorization: `Bearer ${opciones.usuario === 'invalido' ? 'invalido' : `u-${opciones.usuario}`}` }
          : {}),
        ...(opciones.cuerpo !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      payload: opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo),
    });
    let cuerpo: unknown;
    try {
      cuerpo = JSON.parse(respuesta.body);
    } catch {
      cuerpo = respuesta.body;
    }
    return { status: respuesta.statusCode, cuerpo, cabeceras: respuesta.headers };
  }

  it('health live/ready son públicos', async () => {
    const vivo = await llamar('GET', '/health/live');
    expect(vivo.status).toBe(200);
    expect(vivo.cuerpo).toEqual({ estado: 'vivo' });

    const listo = await llamar('GET', '/health/ready');
    expect(listo.status).toBe(200);
    expect(listo.cuerpo).toEqual({ estado: 'listo', base_datos: 'ok' });
  });

  it('401/403: exige token activo y contraseña cambiada', async () => {
    const sinToken = await llamar('GET', '/api/v1/vacaciones');
    expect(sinToken.status).toBe(401);
    expect(sinToken.cabeceras['content-type']).toContain('application/problem+json');

    const invalido = await llamar('GET', '/api/v1/vacaciones', { usuario: 'invalido' });
    expect(invalido.status).toBe(401);

    const inactivo = await llamar('GET', '/api/v1/vacaciones', { usuario: 6 });
    expect(inactivo.status).toBe(401);

    const pendienteCambio = await llamar('GET', '/api/v1/vacaciones', { usuario: 7 });
    expect(pendienteCambio.status).toBe(403);
    expect(pendienteCambio.cuerpo).toMatchObject({ detail: expect.stringContaining('adminusuarios') });
  });

  it('flujo completo de vacaciones con permisos y estados derivados', async () => {
    const creada = await llamar('POST', '/api/v1/vacaciones', {
      usuario: 5,
      cuerpo: { fecha_inicio: '2027-01-10', fecha_termina: '2027-01-12' },
    });
    expect(creada.status).toBe(201);
    const id = (creada.cuerpo as { id: number }).id;
    expect(creada.cuerpo).toMatchObject({ id_usuario: 5, estado: 'pendiente' });

    const solape = await llamar('POST', '/api/v1/vacaciones', {
      usuario: 5,
      cuerpo: { fecha_inicio: '2027-01-11', fecha_termina: '2027-01-13' },
    });
    expect(solape.status).toBe(409);

    expect(
      (await llamar('POST', '/api/v1/vacaciones', {
        usuario: 2,
        cuerpo: { fecha_inicio: '2027-02-01', fecha_termina: '2027-02-02' },
      })).status,
    ).toBe(403);

    expect((await llamar('POST', `/api/v1/vacaciones/${id}/aprobar`, { usuario: 5 })).status).toBe(403);
    expect(
      (await llamar('PATCH', `/api/v1/vacaciones/${id}`, {
        usuario: 2,
        cuerpo: { fecha_inicio: '2027-01-10', fecha_termina: '2027-01-14' },
      })).status,
    ).toBe(403);
    expect((await llamar('DELETE', `/api/v1/vacaciones/${id}`, { usuario: 5 })).status).toBe(404);

    const aprobada = await llamar('POST', `/api/v1/vacaciones/${id}/aprobar`, { usuario: 2 });
    expect(aprobada.status).toBe(200);
    expect(aprobada.cuerpo).toMatchObject({ estado: 'aprobada', id_usuario_aprueba: 2 });

    expect(
      (await llamar('PATCH', `/api/v1/vacaciones/${id}`, {
        usuario: 5,
        cuerpo: { fecha_inicio: '2027-01-10', fecha_termina: '2027-01-14' },
      })).status,
    ).toBe(409);

    const revocada = await llamar('POST', `/api/v1/vacaciones/${id}/revocar`, {
      usuario: 2,
      cuerpo: { motivo_revocacion: 'Prueba E2E' },
    });
    expect(revocada.status).toBe(200);
    expect(revocada.cuerpo).toMatchObject({
      estado: 'revocada',
      motivo_revocacion: 'Prueba E2E',
      id_usuario_revoca: 2,
    });
    expect((revocada.cuerpo as { fecha_aprobacion: string | null }).fecha_aprobacion).not.toBeNull();

    expect((await llamar('POST', `/api/v1/vacaciones/${id}/revocar`, { usuario: 2 })).status).toBe(409);
    expect((await llamar('POST', `/api/v1/vacaciones/${id}/aprobar`, { usuario: 2 })).status).toBe(409);

    const filtradas = await llamar('GET', '/api/v1/vacaciones?estado=revocada', { usuario: 2 });
    expect(filtradas.status).toBe(200);
    expect(filtradas.cuerpo).toMatchObject({ meta: { total: 1 } });

    const ajena = await llamar('GET', '/api/v1/vacaciones/999', { usuario: 5 });
    expect(ajena.status).toBe(404);
  });

  it('422: valida DTOs, rangos y motivos', async () => {
    const rango = await llamar('POST', '/api/v1/vacaciones', {
      usuario: 5,
      cuerpo: { fecha_inicio: '2027-01-12', fecha_termina: '2027-01-10' },
    });
    expect(rango.status).toBe(422);
    expect(rango.cuerpo).toMatchObject({
      errores: expect.arrayContaining([expect.objectContaining({ campo: 'fecha_termina' })]),
    });

    const idInvalido = await llamar('GET', '/api/v1/vacaciones/no-numero', { usuario: 5 });
    expect(idInvalido.status).toBe(422);

    const creada = await llamar('POST', '/api/v1/vacaciones', {
      usuario: 5,
      cuerpo: { fecha_inicio: '2027-03-01', fecha_termina: '2027-03-02' },
    });
    const id = (creada.cuerpo as { id: number }).id;
    const motivo = await llamar('POST', `/api/v1/vacaciones/${id}/revocar`, {
      usuario: 2,
      cuerpo: { motivo_revocacion: 'x'.repeat(201) },
    });
    expect(motivo.status).toBe(422);
  });

  it('el catálogo de días no laborables no bloquea vacaciones', async () => {
    const creada = await llamar('POST', '/api/v1/vacaciones', {
      usuario: 5,
      cuerpo: { fecha_inicio: '2026-12-25', fecha_termina: '2026-12-26' },
    });
    expect(creada.status).toBe(201);
  });

  it('días no laborables: lectura REVISOR, escritura ADMIN, unicidad y 204', async () => {
    const lista = await llamar('GET', '/api/v1/dias-no-laborables?ano=2026&mes=12', { usuario: 5 });
    expect(lista.status).toBe(200);
    expect(lista.cuerpo).toMatchObject({ datos: [{ ano: 2026, mes: 12, dia: 25, tipo_dia: 'F' }] });

    expect(
      (await llamar('POST', '/api/v1/dias-no-laborables', {
        usuario: 5,
        cuerpo: { ano: 2027, mes: 1, dia: 1, tipo_dia: 'F' },
      })).status,
    ).toBe(403);

    expect(
      (await llamar('POST', '/api/v1/dias-no-laborables', {
        usuario: 2,
        cuerpo: { ano: 2026, mes: 12, dia: 25, tipo_dia: 'F' },
      })).status,
    ).toBe(409);

    const creado = await llamar('POST', '/api/v1/dias-no-laborables', {
      usuario: 2,
      cuerpo: { ano: 2027, mes: 1, dia: 1, tipo_dia: 'F' },
    });
    expect(creado.status).toBe(201);
    const id = (creado.cuerpo as { id: number }).id;

    const editado = await llamar('PATCH', `/api/v1/dias-no-laborables/${id}`, {
      usuario: 2,
      cuerpo: { ano: 2027, mes: 1, dia: 2, tipo_dia: 'D' as TipoDia },
    });
    expect(editado.status).toBe(200);
    expect(editado.cuerpo).toMatchObject({ dia: 2, tipo_dia: 'D' });

    expect((await llamar('DELETE', `/api/v1/dias-no-laborables/${id}`, { usuario: 2 })).status).toBe(204);
    expect((await llamar('GET', `/api/v1/dias-no-laborables/${id}`, { usuario: 5 })).status).toBe(404);
  });
});
