import { describe, expect, it } from 'vitest';
import {
  aRespuesta as diaARespuesta,
  diaValido,
} from '../../src/dominio/dias-no-laborables/dia-no-laborable.js';
import {
  aRespuesta,
  estadoDe,
  puedeEditar,
  rangoValido,
  solapa,
  type Vacacion,
} from '../../src/dominio/vacaciones/vacacion.js';

const pendiente: Vacacion = {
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
};

describe('reglas puras de dominio', () => {
  it('diaValido acepta 1..31 y rechaza valores fuera de rango', () => {
    expect(diaValido(2026, 12, 1)).toBe(true);
    expect(diaValido(2026, 12, 31)).toBe(true);
    expect(diaValido(2026, 12, 0)).toBe(false);
    expect(diaValido(2026, 12, 32)).toBe(false);
  });

  it('aRespuesta del catálogo usa tipo_dia en snake_case', () => {
    expect(diaARespuesta({ id: 9, ano: 2026, mes: 12, dia: 25, tipoDia: 'F' })).toEqual({
      id: 9,
      ano: 2026,
      mes: 12,
      dia: 25,
      tipo_dia: 'F',
    });
  });

  it('estadoDe prioriza revocación sobre aprobación', () => {
    expect(estadoDe(pendiente)).toBe('pendiente');
    expect(estadoDe({ ...pendiente, fechaAprobacion: new Date() })).toBe('aprobada');
    expect(
      estadoDe({
        ...pendiente,
        fechaAprobacion: new Date(),
        fechaRevocacion: new Date(),
      }),
    ).toBe('revocada');
  });

  it('aRespuesta conserva la aprobación al revocar', () => {
    const respuesta = aRespuesta({
      ...pendiente,
      fechaAprobacion: new Date('2026-12-16T11:00:00.000Z'),
      idUsuarioAprueba: 2,
      fechaRevocacion: new Date('2026-12-16T12:00:00.000Z'),
      idUsuarioRevoca: 3,
      motivoRevocacion: 'Motivo',
    });
    expect(respuesta).toMatchObject({
      estado: 'revocada',
      id_usuario_aprueba: 2,
      id_usuario_revoca: 3,
      motivo_revocacion: 'Motivo',
      fecha_aprobacion: '2026-12-16T11:00:00.000Z',
      fecha_revocacion: '2026-12-16T12:00:00.000Z',
    });
  });

  it('rangoValido exige formato y fecha_termina mayor', () => {
    expect(rangoValido('2027-01-10', '2027-01-12')).toBe(true);
    expect(rangoValido('2027-01-12', '2027-01-10')).toBe(false);
    expect(rangoValido('10/01/2027', '12/01/2027')).toBe(false);
  });

  it('solapa detecta intervalos que se tocan', () => {
    expect(solapa('2027-01-10', '2027-01-12', '2027-01-12', '2027-01-14')).toBe(true);
    expect(solapa('2027-01-10', '2027-01-12', '2027-01-13', '2027-01-14')).toBe(false);
  });

  it('puedeEditar exige REVISOR, propiedad y pendiente', () => {
    expect(puedeEditar(pendiente, 5, 'REVISOR')).toBe(true);
    expect(puedeEditar(pendiente, 2, 'REVISOR')).toBe(false);
    expect(puedeEditar(pendiente, 5, 'ADMIN')).toBe(false);
    expect(
      puedeEditar({ ...pendiente, fechaAprobacion: new Date() }, 5, 'REVISOR'),
    ).toBe(false);
  });
});
