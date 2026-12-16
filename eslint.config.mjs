// @ts-check
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'coverage/**', 'node_modules/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.node },
      sourceType: 'module',
    },
  },
  {
    files: ['src/dominio/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@nestjs/*', '@prisma/*', 'fastify', 'pg', 'pino', 'pino-http', 'jose', 'zod'],
              message: 'El dominio no importa infraestructura ni frameworks.',
            },
            {
              group: ['**/aplicacion/**', '**/infraestructura/**'],
              message: 'El dominio no importa capas exteriores.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/aplicacion/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@nestjs/*', '@prisma/*', 'fastify', 'pg', 'pino', 'pino-http'], message: 'La aplicación no importa frameworks ni infraestructura.' },
            { group: ['**/infraestructura/**'], message: 'La aplicación no importa la capa de infraestructura.' },
          ],
        },
      ],
    },
  },
);
