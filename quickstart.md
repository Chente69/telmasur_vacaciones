# Quickstart — adminvacaciones

Guía para levantar la API localmente (backend CRUD vacaciones).

## Prerrequisitos

- Node.js **26.14.0** y npm **12.2.3** (ver `package.json#engines`).
- PostgreSQL con BD `telmasur` accesible.
- `adminusuarios` disponible como referencia de auth (misma BD/`JWT_SECRET`).

## 1) Variables de entorno

Copiar `.env.example` a `.env` y ajustar valores (no commitear `.env`).

```env
DATABASE_URL="postgresql://postgres:adminpwd@localhost:5432/telmasur?schema=public"
JWT_SECRET="<mismo secreto HS256 usado por adminusuarios>"
PORT=3002
CORS_ORIGIN="http://localhost:5173"
```

Notas:
- `JWT_SECRET` es obligatorio (mínimo 32 caracteres) y debe coincidir con `adminusuarios`. El valor de `.env.example` es solo para desarrollo local; en producción usar un secreto gestionado.
- `CORS_ORIGIN` acepta uno o varios orígenes exactos separados por coma.

## 2) Instalar dependencias

```powershell
npm ci
```

## 3) Prisma

Generar cliente:

```powershell
npx prisma generate
```

Aplicar migraciones (entorno local/CI según corresponda):

```powershell
npx prisma migrate deploy
```

> **Importante (D1.1-dup):** antes de aplicar la migración que crea `UNIQUE(ano,mes,dia)` en `lone_schema.dias_no_laborables`, debe existir la limpieza del duplicado `(2026-12-25)` conservando id=10 (`F`) y eliminando id=7 (`S`). La migración del proyecto debe incluir este paso controlado/idempotente.

## 4) Ejecutar

Desarrollo:

```powershell
npm run start:dev
```

Producción (ejemplo):

```powershell
npm run build
npm run start:prod
```

## 5) Salud

- `GET http://localhost:3002/health/live`
- `GET http://localhost:3002/health/ready`

## 6) Contrato y pruebas

```powershell
npm run contrato
npm test
npm run test:e2e
npm run test:cov
npm audit --audit-level=high
npm ci --dry-run --no-audit --no-fund
```

Resultados esperados (2026-12-16): Spectral sin errores; 60 pruebas en 12 archivos; 6 pruebas E2E; cobertura global >=80% y dominio/aplicación >=90%; `npm audit --audit-level=high` sin altas/críticas.

`POST /api/v1/vacaciones/{id}/aprobar` y `POST /api/v1/vacaciones/{id}/revocar` responden **200** con el recurso actualizado. El cuerpo de revocar es opcional (`motivo_revocacion`).

## 7) Notas de seguridad

- Los endpoints de negocio requieren `Authorization: Bearer <JWT>` emitido por `adminusuarios`.
- Si el usuario tiene `debe_cambiar_contrasena=true`, la API responde 403 indicando cambio de contraseña en `adminusuarios`.
- No registrar ni exponer tokens/secretos.

## 8) Limitación de pruebas de integración

Los tests E2E usan repositorios en memoria y no mutan la BD real. La integración con Testcontainers queda pendiente de ejecutarse en CI con Docker disponible; en este entorno `docker info` falló. La validación contra BD real se realizó manualmente (migración aplicada, constraints verificados y smoke HTTP limpiado).
