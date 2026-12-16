import { SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { JoseVerificador } from '../../src/infraestructura/seguridad/jose-verificador.js';
import { env } from '../../src/infraestructura/config/env.config.js';
import { ErrorNoAutenticado } from '../../src/dominio/errores/errores.js';

const clave = new TextEncoder().encode(env.JWT_SECRET);

async function token(datos: Record<string, unknown>, expiracion = '15m'): Promise<string> {
  return new SignJWT(datos)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiracion)
    .sign(clave);
}

describe('JoseVerificador', () => {
  const verificador = new JoseVerificador();

  it('acepta access token HS256 de adminusuarios con sub numérico', async () => {
    const firma = await token({ sub: '5', email: 'vicent969@gmail.com', tipo: 'acceso' });
    await expect(verificador.verificar(firma)).resolves.toEqual({ idUsuario: 5 });
  });

  it('rechaza token de otro tipo', async () => {
    const firma = await token({ sub: '5', tipo: 'refresco' });
    await expect(verificador.verificar(firma)).rejects.toMatchObject({ estatus: 401 });
  });

  it('rechaza sub no numérico', async () => {
    const firma = await token({ sub: 'abc', tipo: 'acceso' });
    await expect(verificador.verificar(firma)).rejects.toBeInstanceOf(ErrorNoAutenticado);
  });

  it('rechaza firma ajena, expirada y texto arbitrario', async () => {
    const ajena = await new SignJWT({ sub: '5', tipo: 'acceso' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(new TextEncoder().encode('otro-secreto-con-al-menos-32-caracteres'));
    await expect(verificador.verificar(ajena)).rejects.toBeInstanceOf(ErrorNoAutenticado);

    const expirada = await token({ sub: '5', tipo: 'acceso' }, '-1m');
    await expect(verificador.verificar(expirada)).rejects.toBeInstanceOf(ErrorNoAutenticado);
    await expect(verificador.verificar('no-es-jwt')).rejects.toBeInstanceOf(ErrorNoAutenticado);
  });
});
