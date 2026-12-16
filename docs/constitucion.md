# Constitución del proyecto

**API de  administración de vacaciones de empleados registrados como usuarios 
en el modulo de adminstracion de autenticación y atorizacion: adminusuarios— `admivacaciones`**

| Campo | Valor                                                                                   |
|---|-----------------------------------------------------------------------------------------|
| Versión | 1.1.1                                                                                   |
| Estado | Modelamiento                                                                            |
| Fecha | 2026-12-15                                                                              |
| Ámbito | Todo el código, la documentación, la configuración y la infraestructura del repositorio |
| Autoridad | Prevalece sobre cualquier otra práctica, guía o preferencia individual                  |
| Idioma del documento | Español                                                                                 |

---

## Preámbulo

Este documento fija los principios no negociables del proyecto. No describe *cómo* se implementa cada funcionalidad —eso corresponde a `spec.md`, `plan.md` y `tasks.md`— sino las reglas que toda implementación debe respetar para ser aceptada.

Cada principio se compone de cuatro partes:

1. **Regla**: la obligación concreta.
2. **Justificación**: por qué existe.
3. **Aplicación**: cómo se materializa en el día a día.
4. **Verificación**: el mecanismo objetivo que demuestra su cumplimiento.

Un principio solo puede incumplirse mediante una **enmienda** a este documento (sección *Gobernanza*) o una **excepción registrada** en un ADR con fecha de caducidad (sección *Excepciones*). La conveniencia, la prisa o la costumbre no son motivos válidos.

### Contexto técnico fijado

| Elemento | Valor                                                                                                                                                      |
|---|------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Runtime | Node.js 26.14.0 (LTS), npm 12.2.3                                                                                                                          |
| Framework HTTP | NestJS 11.2.12 + `@nestjs/platform-fastify` 11.2.12                                                                                                        |
| ORM | Prisma 7.10.1 exacto (`prisma` + `@prisma/client`)                                                                                                         |
| Base de datos | PostgreSQL `telmasur`, esquemas `lone_schema`  , `admin_schema`                                                                                            |
| Tablas existentes | `lone_schema.dias_no_laborables`,`lone_schema.vacaciones_emp`,`admin_schema.roles`, `admin_schema.usuarios`, `admin_schema.roles_usuario`, `admin_schema.tokens_renovacion`, `admin_schema.tokens_restablecimiento` |
| Driver | `pg` 8.23.1                                                                                                                                                |
| Gestor de paquetes | npm con `package-lock.json` versionado                                                                                                                     |

Las versiones del runtime y de las dependencias de ejecución se fijan de forma exacta (`engines`, `.nvmrc` y versiones sin rango en `package.json`). Las actualizaciones pasan por el principio 6.

---

## Principio 1 — Arquitectura por capas y regla de dependencia

### Regla

El sistema se organiza en capas con una única dirección de dependencia permitida:

```
http → servicios → puertos ← adaptadores de persistencia → Prisma → PostgreSQL
```

- El **dominio** (entidades, objetos de valor, errores de negocio) no importa nada del resto del sistema: ni framework, ni ORM, ni HTTP, ni utilidades de infraestructura.
- Los **servicios de aplicación** dependen de **puertos** (interfaces), nunca de implementaciones concretas.
- La **capa de persistencia** implementa los puertos y es la única que conoce Prisma y el esquema SQL.
- La **capa HTTP** (controladores, DTO, guards, filtros) es la única que conoce Fastify, códigos de estado y formatos de transporte.
- Los tipos generados por Prisma **nunca** cruzan un puerto; los mapeadores traducen fila ⇄ entidad.
- Ninguna capa accede a la base de datos por fuera de un repositorio.

### Justificación

La regla permite sustituir el ORM, el framework HTTP o el transporte sin reescribir las reglas de negocio, y permite probar los casos de uso sin base de datos ni servidor.

### Aplicación

- Inyección de dependencias por constructor sobre interfaces declaradas en `aplicacion/puertos`.
- DTO de entrada HTTP validados antes de llegar al servicio; las entidades de dominio no se serializan directamente como respuesta.
- Las transacciones se expresan como una unidad de trabajo (`UnidadDeTrabajo`) y no como llamadas sueltas al cliente Prisma desde los servicios.

### Verificación

- Reglas de lint de importación restringida que fallan si `dominio` o `aplicacion` importan `@nestjs/*`, `@prisma/*`, `fastify` o `infraestructura/*`.
- Revisión de código obligatoria con esta lista de comprobación.
- Las pruebas unitarias de servicios se ejecutan sin contenedor de base de datos; si necesitan uno, la dependencia está mal dirigida.

---

## Principio 2 — API-first: el contrato OpenAPI es la fuente de verdad

### Regla

`contracts/openapi.yaml` (OpenAPI 3.1) es la definición normativa de la API v1. La ruta es relativa a la raíz del repositorio.

- El contrato se escribe y aprueba **antes** de implementar el endpoint.
- Todo cambio de comportamiento observable exige actualizar el contrato en la misma entrega.
- Un endpoint implementado que no figura en el contrato, o que difiere de él, es un defecto.
- Los cambios incompatibles exigen una nueva versión de ruta (`/api/v2`) y un periodo de convivencia documentado; no se rompe `/api/v1` en producción.
- Los errores se expresan como `application/problem+json` según RFC 9457.

### Justificación

El contrato permite generar clientes, validar en CI y evitar que la documentación se degrade. Es el acuerdo entre backend, frontend y operaciones.

### Aplicación

- Cada operación declara: parámetros, cuerpo, respuestas (incluidos 400/401/403/404/409/422/429/500), ejemplos y requisitos de seguridad.
- Los esquemas de validación de entrada derivan del mismo modelo que el contrato (una sola definición de forma y restricciones).
- La documentación interactiva se publica desde el propio contrato, nunca se mantiene a mano por separado.

### Verificación

- Lint de contrato (Spectral) sin errores ni advertencias bloqueantes en CI.
- Pruebas de contrato que comparan respuestas reales contra el esquema declarado.
- Puerta de revisión: ningún `tasks.md` con endpoint sin operación correspondiente en el contrato.

---

## Principio 3 — Seguridad por defecto

### Regla

La seguridad no es una fase final; es una propiedad de cada entrega. Como mínimo:

Este aplicativo usara la seguridad definida y expuesta en los endpoint del proyecto adminusario 
el cual se encontrara en ejecucion de manera paralela e esta aplicacion y los datos de usuario y clave seran suministrados desde el fronend
a travez de una forma de login, de manera que la seguridad se gestiona desde el módulo adminusario

**Secretos y transporte**
- Los secretos provienen exclusivamente de variables de entorno validadas al arrancar; nunca del repositorio.
- `.env.example` documenta nombres y formato, jamás valores reales.
- TLS obligatorio en todos los entornos salvo desarrollo local.
- Registro de eventos de seguridad (inicio fallido, bloqueo, restablecimiento solicitado, borrado) con redacción de secretos.

### Justificación

La aplicación emplean la administra identidades y credenciales que se encuentran en el modulo adminusario: una brecha tiene impacto directo sobre todos los sistemas que confían en ella.

### Aplicación

- Lista de comprobación `specs/001-vacaciones_emp/checklists/admonvacaciones.md` obligatoria en cada rebanada que toque creacion, actualizacion, lectura,y borrado de registro de vacaciones.
- Los riesgos aceptados (por ejemplo, ausencia de tabla de auditoría en v1) se documentan con su mitigación.

### Verificación

- Pruebas automatizadas de: creacion, actualizacion, lectura,y borrado de registro de vacaciones
- Pruebas de autorización que cubren cada operacion CRUD.
- Puerta SCA del principio 6 y análisis de dependencias en CI.

---

## Principio 4 — Migraciones versionadas y solo aditivas

### Regla

- Todo cambio de esquema se entrega como **migración versionada** en `prisma/migrations`, revisada y aplicada por el pipeline. Prohibido el DDL manual en entornos compartidos o productivos.
- Las migraciones son **forward-only**: no se edita una migración ya aplicada; se corrige con una nueva.
- Solo se permiten cambios **aditivos**: nuevas tablas, nuevas columnas anulables o con valor por defecto, nuevos índices, nuevas claves foráneas compatibles, nuevos valores de catálogo.
- Cambios destructivos o de riesgo (eliminar o renombrar columnas, estrechar tipos, añadir `NOT NULL` sin valor por defecto, reescribir datos) requieren **ADR aprobado**, plan de respaldo y migración en dos pasos con relleno previo.
- Las tablas y columnas existentes de `lone_schema` (`vacaciones_emp` ) y de se respetan; cualquier alteración sobre ellas pasa por ADR.
- Los objetos nuevos se nombran en español y en `snake_case` (`tokens_renovacion`, `tokens_restablecimiento`, `debe_cambiar_contrasena`, `intentos_fallidos`, `bloqueado_hasta`).

### Justificación

El esquema es compartido y contiene datos reales. Una migración mal secuenciada puede provocar pérdida de datos o una caída irrecuperable.

### Aplicación

- Cada migración incluye su propósito, el riesgo, el plan de reversa lógica (no `DROP`) y la verificación posterior.
- El despliegue aplica migraciones antes de arrancar la nueva versión y solo si son compatibles con la versión anterior en ejecución.
- La introspección del esquema real se versiona y se compara con la base para detectar desviaciones.

### Verificación

- CI ejecuta la cadena completa de migraciones sobre una base limpia y sobre una copia con datos.
- Detección de *drift* entre el esquema versionado y la base de datos falla la construcción.
- Ensayo de migración (`migration dry-run`) como puerta de liberación.

---

## Principio 5 — Pruebas obligatorias y umbrales de cobertura

### Regla

- Ninguna funcionalidad se considera terminada sin pruebas automatizadas.
- Pirámide mínima:
  - **Unitarias**: dominio y servicios, sin E/S.
  - **Integración**: repositorios y transacciones contra un PostgreSQL real en contenedor (`@testcontainers/postgresql`).
  - **Extremo a extremo y contrato**: HTTP completo, incluida cookie, CSRF y códigos de error.
- Cobertura mínima: **90 %** de líneas y ramas en `dominio` y `aplicacion`; **80 %** en el total del proyecto.
- Cada requisito funcional (`RF-xxx`) tiene al menos una prueba de aceptación que lo verifica.
- Toda corrección de defecto incorpora una prueba de regresión que falla antes del arreglo.
- Las pruebas no usan servicios externos reales: correo simulado (Mailpit o doble de prueba), base efímera, relojes y generadores de aleatoriedad inyectables.

### Justificación

Las pruebas son el único mecanismo que demuestra que las reglas de seguridad y de negocio siguen vigentes después de cada cambio.

### Aplicación

- Nombres de prueba en español y descriptivos del comportamiento esperado.
- Datos de prueba construidos por fábricas explícitas; sin dependencias ocultas entre pruebas.
- Los umbrales se configuran en el runner y se aplican por carpeta, no solo de forma global.

### Verificación

- CI bloquea la integración si falla cualquier prueba o si no se alcanza un umbral.
- `trazabilidad.md` demuestra que ningún `RF` queda sin prueba.
- Informe de cobertura adjunto a cada liberación.

---

## Principio 6 — Puertas de composición de dependencias (SCA)

### Regla

- Instalación reproducible con `npm ci`; `package-lock.json` siempre versionado.
- Prohibido fusionar con vulnerabilidades **altas o críticas** conocidas: `npm audit --audit-level=high` y OSV Scanner deben pasar.
- Toda dependencia nueva exige: justificación funcional, licencia permitida (MIT-0, MIT, Apache-2.0, BSD, ISC), cero avisos conocidos en la versión elegida y señal de mantenimiento activo.
- Dependencias de ejecución con versión exacta; sin rangos flotantes en producción.
- No se admiten dependencias sin mantenimiento, con licencias copyleft incompatibles o con scripts de instalación no revisados.
- Actualizaciones automatizadas (Renovate o equivalente) con revisión humana y plazos de remediación: críticas en 48 h, altas en 7 días, medias en 30 días.
- Cada liberación genera un SBOM.

### Justificación

La mayor parte del código ejecutado es de terceros. Una dependencia vulnerable anula cualquier control propio.

### Aplicación

- Antes de agregar un paquete se registra la verificación de versión, licencia y avisos en `research.md` o en el ADR correspondiente.
- Se evitan paquetes con etiqueta `latest` que apunte a versiones preliminares o *release candidates*.
- Las dependencias de desarrollo también están sujetas a revisión, con criterio proporcional al riesgo.

### Verificación

- Pasos de CI obligatorios: `npm ci`, `npm audit --audit-level=high`, escaneo OSV y verificación de licencias.
- El SBOM se archiva con cada liberación.
- Sin excepciones sin ADR y sin fecha de caducidad.

---

## Principio 7 — Observabilidad y errores normalizados

### Regla

- Registro estructurado en JSON (pino) con: marca de tiempo, nivel, identificador de petición, ruta, método, estado, duración y actor cuando exista.
- Redacción obligatoria de secretos y datos personales: contraseñas, tokens, cookies, cabeceras `Authorization`, hash de contraseña y cuerpos de autenticación.
- Los errores expuestos al cliente usan RFC 9457 (`application/problem+json`). Las claves de protocolo (`type`, `title`, `status`, `detail`, `instance`) se mantienen en inglés; el contenido va en español.
- Nunca se devuelven trazas, consultas SQL ni detalles internos al cliente fuera de desarrollo local.
- Los eventos de seguridad se registran aunque no exista tabla de auditoría: inicio de sesión fallido, bloqueo, restablecimiento solicitado, reutilización de token detectada y borrado de usuario.
- Extremos de salud: `/health/live` (proceso vivo) y `/health/ready` (dependencias, incluida la base de datos).

### Justificación

Sin trazas correlacionadas no hay diagnóstico posible; sin errores normalizados no hay clientes fiables ni alertas útiles.

### Aplicación

- Un filtro global traduce errores de dominio y de validación a problem+json con códigos estables.
- El identificador de petición se acepta si viene de un proxy de confianza y se genera si no; se devuelve en la respuesta.
- Niveles de registro acordados: `error` para fallos no esperados, `warn` para eventos de seguridad, `info` para operaciones de negocio, `debug` solo en local.

### Verificación

- Pruebas que aseguran el formato problem+json y la ausencia de datos sensibles en la salida de registro.
- Revisión de que ningún `console.log` sobrevive en código de producción.
- `/health/ready` falla correctamente cuando la base de datos no responde.

---

## Principio 8 — Definición de Terminado

### Regla

Una tarea solo está terminada cuando **todo** lo siguiente es cierto:

1. El comportamiento cumple su requisito (`RF-xxx`) y sus criterios de aceptación.
2. Existen pruebas unitarias, de integración y/o de contrato según corresponda, y pasan.
3. Los umbrales de cobertura del principio 5 se mantienen.
4. El contrato OpenAPI refleja el comportamiento entregado y el lint de contrato pasa.
5. Si hubo cambio de esquema, existe migración versionada, probada y aditiva.
6. No hay hallazgos altos ni críticos de SCA.
7. La documentación en español está actualizada (incluida `trazabilidad.md`).
8. No hay secretos ni datos personales en el repositorio ni en los registros.
9. La revisión de código fue aprobada, incluida la lista de seguridad cuando aplique.
10. El `quickstart.md` permite reproducir el resultado en un entorno limpio.

### Justificación

Evita el "casi terminado" y hace objetiva la aceptación, tanto para personas como para agentes.

### Verificación

- Plantilla de solicitud de cambio con estos diez puntos como casillas obligatorias.
- El pipeline reproduce los puntos automatizables; los demás se verifican en revisión.

---

## Convenciones transversales

| Tema | Convención                                                                      |
|---|---------------------------------------------------------------------------------|
| Idioma de documentación | Español                                                                         |
| Idioma de identificadores | Español (`Usuario`, `RepositorioUsuarios`, `ServicioAutenticacion`)             |
| Rutas HTTP | Español, `kebab-case`, prefijo `/api/v1`                                        |
| Campos JSON | Español                                                                         |
| Tablas y columnas nuevas | Español, `snake_case`, en `lone_schema`                                         |
| Nombres de archivo de especificación | Inglés, por compatibilidad con Spec Kit (`spec.md`, `plan.md`, `tasks.md`)      |
| Claves de protocolo y estándares | Inglés (`Content-Type`, `Authorization`, claves RFC 9457, variables de entorno) |
| Paquetes y APIs de terceros | Se usan con su nombre original, sin traducción                                  |
| Fechas y horas | ISO 8601 en UTC (`2026-12-02T14:30:00Z`)                                        |
| Identificadores de requisito | `RF-001`, `RNF-001`, referenciados en tareas y pruebas                          |

---

## Gobernanza

- **Enmiendas**: se proponen mediante una solicitud de cambio que modifica este archivo, incrementa la versión (semántica) y explica el motivo. Requieren aprobación del responsable del proyecto.
- **Cambios incompatibles** en un principio exigen versión mayor; aclaraciones o adiciones, versión menor.
- **ADR**: toda decisión arquitectónica relevante se registra en `docs/adr/` con contexto, alternativas descartadas y consecuencias.
- **Revisión de cumplimiento**: al cerrar cada fase (constitución → especificación → diseño → plan → tareas → liberación) se comprueba el cumplimiento de los ocho principios.

## Excepciones

- Una excepción se documenta en un ADR con: principio afectado, motivo, alcance, riesgo aceptado, mitigación y **fecha de caducidad**.
- Sin fecha de caducidad, la excepción no es válida.
- Una excepción no puede afectar a los principios 3 (seguridad) ni 4 (integridad de datos) sin aprobación explícita del responsable del proyecto.

## Matriz de cumplimiento

| Principio | Mecanismo principal | Puerta |
|---|---|---|
| 1. Capas | Lint de importaciones + revisión | Revisión de código |
| 2. API-first | OpenAPI 3.1 + Spectral + pruebas de contrato | CI y aprobación del contrato |
| 3. Seguridad | Controles implementados + listas de comprobación | CI de seguridad y revisión específica |
| 4. Migraciones | Migraciones versionadas + detección de *drift* | CI y ensayo de migración |
| 5. Pruebas | Suites y umbrales de cobertura | CI |
| 6. SCA | `npm ci`, `npm audit`, OSV, licencias, SBOM | CI y liberación |
| 7. Observabilidad | pino + problem+json + health checks | Pruebas y revisión |
| 8. Terminado | Lista de diez puntos | Solicitud de cambio |

---

## Registro de cambios

| Versión | Fecha      | Descripción |
|---|------------|---|
| 1.0.0 | 2026-12-15 | Versión inicial con los ocho principios acordados. |
