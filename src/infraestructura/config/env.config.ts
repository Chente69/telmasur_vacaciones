import { z } from 'zod';

const esquema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL es obligatoria'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET debe tener al menos 32 caracteres y coincidir con adminusuarios'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3002),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

function cargarEnv() {
  const resultado = esquema.safeParse(process.env);
  if (!resultado.success) {
    const detalles = resultado.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Configuración de entorno inválida: ${detalles}`);
  }
  return Object.freeze({
    ...resultado.data,
    CORS_ORIGINS: resultado.data.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean),
  });
}

export const env = cargarEnv();
