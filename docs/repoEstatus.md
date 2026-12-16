# Estado del repositorio telmasur_vacaciones

## Branches en GitHub

| Branch | Estado | Comentario |
|--------|--------|------------|
| `main` | ✅ Pushado | Rama por defecto con el `README.md` inicial |
| `feature/vaca_backend_main` | ✅ Pushado | Lista para recibir el código backend |
| `feature/vaca_frontend_main` | ✅ Pushado | Rama **vacía** desde `main`, lista para el proyecto frontend |

## URLs en GitHub
- `feature/vaca_backend_main`: `https://github.com/Chente69/telmasur_vacaciones/feature/vaca_backend_main`
- `feature/vaca_frontend_main`: `https://github.com/Chente69/telmasur_vacaciones/feature/vaca_frontend_main`

## Hechos confirmados
- `main` es la rama por defecta con el commit inicial de README ✓
- `feature/vaca_frontend_main` se creó **vacía desde `main`** (solo el contenido histórico de `main`, sin código adicional) ✓
- Ambos branches están visibles en GitHub ✓

## Siguientes pasos
1. **Backend**: En `feature/vaca_backend_main`, añade las fuentes del backend NestJS (evita `node_modules/`, `.env`, `dist/`).
2. **Frontend**: En `feature/vaca_frontend_main`, añade el proyecto frontend cuando esté listo.

## Comandos usados
```bash
git init
git remote add origin https://github.com/Chente69/telmasur_vacaciones.git
echo "# telmasur_vacaciones" > README.md
git add README.md && git commit -m "chore: initial commit with README"
git branch -M main
git push -u origin main
git checkout -b feature/vaca_backend_main
git push -u origin feature/vaca_backend_main
git checkout main
git checkout -b feature/vaca_frontend_main
git push -u origin feature/vaca_frontend_main
```