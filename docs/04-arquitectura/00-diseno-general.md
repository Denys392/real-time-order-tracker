# real-time-order-tracker — Manual de diseño general

**Versión 2.1 · 2026-12-17**
Ubicación en el repositorio: `docs/04-arquitectura/00-diseno-general.md`
Los ADR individuales están en `docs/04-arquitectura/adr/`.

---

## 0. Historial de cambios

### v2.1 (2026-12-17)
- Se cierra la decisión de multi-tenant: **una instalación (despliegue aislado) por empresa**. El código y el esquema no cambian; ver ADR-007 y la sección 15.
- Se confirma que la conexión local a PostgreSQL y Redis (Docker) funciona (`/ready` responde `ready`).
- Se añaden 7 pruebas de integración del `TransactionManager` contra PostgreSQL real.
- `compose.yaml` pasa a ser solo de desarrollo (PostgreSQL y Redis, puertos en 127.0.0.1).
- Corrección: `/ready` ya no se cuelga si una dependencia no responde (timeout de 2 s por comprobación; Redis se valida por su estado de conexión) y los errores de Redis se registran en el log en lugar de quedar sin manejar. Detectado al simular el arranque con Redis caído; cubierto con una prueba nueva.

### v2.0 (2026-12-17) — respecto a la v1.0
**Decisiones nuevas (todas aceptadas)**
- ADR-001: Socket.IO se comunica con el worker mediante **Redis** (adaptador y emitter).
- ADR-002: las transacciones se propagan con **AsyncLocalStorage**.
- ADR-003: **estados canónicos** de envío, evento de tracking normalizado y **matriz de transiciones** definida.
- ADR-004: sesiones con **access token corto + refresh token opaco rotatorio** (tabla `refresh_tokens`).
- ADR-005: webhooks con firma sobre cuerpo crudo, idempotencia, orden por `occurred_at` y retención de 90 días.
- ADR-006: **TypeScript estricto + ESM** y convenciones transversales.
- ADR-007: decisiones de negocio (sin multi-tenant, pedido→envíos 1:N, cancelación, moneda, retención).

**Cambios de arquitectura**
- Hexagonal completa **solo** en `orders`, `shipments`, `tracking`, `webhooks`, `outbox` y `auth`. El resto de módulos usa capas simples y se promueve a hexagonal si aparecen reglas reales.
- Los límites entre módulos **se verifican automáticamente** (`dependency-cruiser` + ESLint) en lugar de depender solo de convención.
- Se añade **Redis** al stack y a `compose.yaml`.
- `schema.sql` pasa a ser un archivo **generado**; la fuente de verdad son las migraciones.
- Primera fase de implementación = **rebanada vertical** (webhook → envío → tracking → Outbox → Socket.IO), no módulo por módulo.

**Cambios respecto a la estructura de carpetas de la v1.0**
- Todo el código fuente es `.ts` (antes `.js`).
- Nuevos: `src/config/redis.ts`, `src/shared/context/`, `src/shared/database/executor.ts`, `docs/04-arquitectura/adr/`, `.dependency-cruiser.cjs`, `eslint.config.js`, `tsconfig.json`, `tsconfig.build.json`, `vitest.config.ts`, `.dockerignore`.
- Eliminado: `shared/database/unit-of-work.js`. Basta `TransactionManager` (ADR-002).
- Aún no creado (se añade con `auth`): `src/config/security.ts` (helmet, CORS, rate limiting).

**Implementado hasta hoy:** fundamentos del proyecto (sección 2.2).

---

## 1. Propósito y alcance

Sistema de seguimiento de pedidos y envíos en tiempo real. Gestiona clientes, productos, pedidos, transportistas e integraciones; recibe eventos de transportistas por webhooks, mantiene el historial de seguimiento y notifica a los usuarios en tiempo real.

**Principio rector:** ningún diseño garantiza que nunca haya cambios. El objetivo es cerrar las decisiones caras de revertir y mantener las baratas aisladas dentro de sus módulos.

---

## 2. Estado del proyecto

### 2.1 Diseño

| Área | Estado |
|---|---|
| Propuesta funcional, actores, permisos, reglas de negocio | Definidos |
| Modelo ER y diccionario de datos | Definidos |
| Arquitectura hexagonal modular | Definida |
| Stack tecnológico | Definido |
| Decisiones ADR-001 a ADR-007 | **Aceptadas** |
| Matriz de transiciones de envíos | **Definida** |
| Seguridad y auditoría | Diseñadas |
| API REST | Estructura inicial definida; OpenAPI pendiente |
| Contratos de cada transportista | Por concretar (aislados en adaptadores) |

### 2.2 Implementación

| Elemento | Estado |
|---|---|
| Repositorio, TypeScript, ESLint, Vitest | Hecho |
| Configuración de entorno validada con Zod | Hecho |
| Logger Pino con `requestId`/`userId` automáticos | Hecho |
| Pool PostgreSQL, cliente Redis | Hecho |
| Express base: request-id, errores comunes, validación Zod, `/health`, `/ready` | Hecho |
| `TransactionManager` + contexto asíncrono | Hecho. Probado con pool simulado y contra PostgreSQL real (COMMIT, ROLLBACK, anidadas, concurrencia, contexto de auditoría, sin fugas de conexiones) |
| Socket.IO con adaptador Redis (conexiones denegadas hasta `auth`) | Hecho |
| Dominio de `shipments` (estados, matriz, servicio de transiciones) | Hecho |
| Reglas de arquitectura automáticas (lint + límites) | Hecho y verificadas con infracciones de prueba |
| Apagado ordenado de servidor y worker | Hecho |
| `compose.yaml` de desarrollo (PostgreSQL y Redis) | En uso y verificado: `/ready` responde `ready` |
| `Dockerfile` | Escrito, **sin construir todavía** |
| Pruebas contra Redis real | Pendiente |
| Migraciones y esquema | Pendiente (siguiente paso) |
| Procesador de Outbox en el worker | Pendiente |
| Helmet, CORS, rate limiting, CI | Pendiente |

Pruebas actuales: 29 (22 unitarias y HTTP, más 7 de integración contra PostgreSQL). Las de integración se omiten si no hay `DATABASE_URL` y leen `.env` automáticamente.

---

## 3. Stack tecnológico

- **Runtime / API:** Node.js (≥ 20; imagen Docker con Node 22), Express 5
- **Lenguaje:** TypeScript estricto, ESM (NodeNext)
- **Base de datos:** PostgreSQL 16 (`pg`, SQL parametrizado)
- **Validación:** Zod en las fronteras de entrada
- **Tiempo real:** Socket.IO + Redis (`@socket.io/redis-adapter` en HTTP, `@socket.io/redis-emitter` en el worker)
- **Logging:** Pino (`pino-pretty` solo en desarrollo)
- **Pruebas:** Vitest (unitarias, integración, e2e)
- **Calidad:** ESLint (typescript-eslint), dependency-cruiser
- **Contenedores:** Docker. `compose.yaml` de desarrollo con PostgreSQL y Redis (la app y el worker corren en local); `Dockerfile` para el despliegue

---

## 4. Estructura del proyecto

```
real-time-order-tracker/
├── README.md
├── package.json / package-lock.json
├── tsconfig.json · tsconfig.build.json · vitest.config.ts
├── eslint.config.js · .dependency-cruiser.cjs
├── .gitignore · .dockerignore · .editorconfig · .env.example
├── Dockerfile · compose.yaml
│
├── docs/
│   ├── 01-contexto/ · 02-analisis-funcional/ · 03-modelado/
│   ├── 04-arquitectura/
│   │   ├── 00-diseno-general.md        ← este manual
│   │   ├── matriz-transiciones-envios.md
│   │   └── adr/ ADR-001 … ADR-007
│   ├── 05-api/ · 06-seguridad/ · 07-testing/ · 08-despliegue/
│
├── database/
│   ├── migrations/          ← fuente de verdad del esquema
│   ├── seeds/
│   └── schema.sql           ← GENERADO, no editar a mano
│
├── src/
│   ├── config/              environment · database · logger · redis · socket   (security: pendiente)
│   ├── modules/             auth users customers products orders carriers
│   │                        integrations shipments webhooks tracking
│   │                        notifications outbox audit
│   ├── shared/
│   │   ├── context/         request-context (AsyncLocalStorage)
│   │   ├── database/        executor · transaction-manager
│   │   ├── errors/          application.error · error-codes
│   │   ├── http/            error-handler · response
│   │   ├── middlewares/     request-id · validate-request  (authenticate/authorize: con auth)
│   │   └── utils/
│   ├── app.ts
│   └── server.ts
│
├── worker/
│   └── worker.ts            (outbox/processor y scheduler: pendientes)
│
└── tests/ unit/ · integration/ · e2e/
```

Las carpetas de módulos se crean al implementarlos; no se generan carpetas vacías.
El `worker` se ejecuta como proceso independiente del servidor HTTP y comparte código y base de datos.

---

## 5. Estructura de un módulo

```
nombre-modulo/
├── domain/
│   ├── entities/ · value-objects/ · services/
│   ├── repositories/      (contratos)
│   └── errors/
├── application/
│   ├── use-cases/ · dto/
│   └── ports/
├── infrastructure/
│   ├── persistence/ · external-services/ · adapters/
├── presentation/
│   └── http/ (controllers, routes, schemas, mappers)  ·  socket/ (si corresponde)
├── module.ts              composición de dependencias
└── index.ts               API pública del módulo
```

### Responsabilidad de cada capa
- **Domain:** reglas y conceptos del negocio. No importa Express, `pg`, Zod, Socket.IO, Redis ni Pino.
- **Application:** casos de uso. Coordinan el dominio, usan puertos y **abren las transacciones**.
- **Infrastructure:** implementa los puertos (`pg`, SQL, adaptadores de transportistas, publicadores de eventos).
- **Presentation:** entrada y salida. Los controladores no contienen reglas de negocio ni SQL.

### Profundidad según el tipo de módulo

| Tipo | Módulos | Estructura |
|---|---|---|
| Con reglas de negocio | `orders`, `shipments`, `tracking`, `webhooks`, `outbox`, `auth` | Hexagonal completa |
| CRUD simple | `users`, `customers`, `products`, `carriers`, `integrations`, `audit`, `notifications` | Rutas → controlador → servicio → repositorio (+ schemas Zod). Se promueve a hexagonal si aparecen reglas reales |

### Ejemplo implementado: `shipments` (dominio)
```
src/modules/shipments/
├── domain/
│   ├── value-objects/shipment-status.vo.ts
│   ├── services/shipment-transition.service.ts
│   └── errors/invalid-shipment-transition.error.ts
└── index.ts
```
`application/`, `infrastructure/` y `presentation/` se añaden en la fase de envíos.

---

## 6. Responsabilidad de cada módulo

| Módulo | Responsabilidad principal |
|---|---|
| `auth` | Login, JWT, refresh y sesiones |
| `users` | Usuarios, roles y permisos |
| `customers` | Información de clientes y relación con cuentas |
| `products` | Catálogo y precios |
| `orders` | Pedidos, detalles, cálculo de totales e impuestos |
| `carriers` | Transportistas disponibles |
| `integrations` | Configuración y credenciales de integraciones |
| `shipments` | Creación y **estado actual** de envíos |
| `webhooks` | Recepción, validación y procesamiento de webhooks |
| `tracking` | **Historial** de eventos de seguimiento |
| `notifications` | Notificaciones persistentes y destinatarios |
| `outbox` | Eventos pendientes de publicación |
| `audit` | Registro y consulta de auditoría |

`shipments` (estado actual), `tracking` (historial) y `webhooks` (recepción externa) están relacionados pero **no deben fusionarse**.

---

## 7. Comunicación entre módulos

Dirección de dependencias: `Presentation → Application → Domain ← Infrastructure`.

Ejemplo: cuando `orders` necesita crear un envío, no importa `PostgresShipmentRepository`; usa un puerto de aplicación, `shipments` implementa el caso de uso y la composición (`module.ts` / `app.ts`) conecta ambos lados.

- Cada módulo expone solo lo que sale de su `index.ts`.
- Ningún módulo accede a las tablas de otro para saltarse sus reglas de negocio.
- Entre módulos se usan contratos de eventos explícitos y Outbox cuando el evento deba sobrevivir a fallos.

---

## 8. Reglas de arquitectura y cómo se hacen cumplir

| # | Regla | Cumplimiento |
|---|---|---|
| 1 | Los controladores no ejecutan SQL | Revisión de código |
| 2 | Los repositorios no contienen reglas de negocio | Revisión de código |
| 3 | El dominio no depende de frameworks | **Automático** (`domain-no-frameworks`, `domain-isolated`) |
| 4 | Zod valida en las fronteras de entrada | `validateRequest` |
| 5 | Los casos de uso coordinan las operaciones | Revisión de código |
| 6 | SQL siempre parametrizado | Revisión de código; `Executor.query(text, values)` |
| 7 | Los módulos solo se importan por su `index.ts` | **Automático** (`modules-only-via-index`) |
| 8 | Las transacciones usan una misma conexión | ADR-002 |
| 9 | Los eventos críticos se registran con Outbox | ADR-001 |
| 10 | Las operaciones importantes quedan auditadas | Triggers + `app.user_id` |
| 11 | Socket.IO no sustituye la persistencia | ADR-001 |
| 12 | La autorización comprueba rol **y** propiedad del recurso | Revisión + tests |
| 13 | Secretos y credenciales nunca en Git | `.gitignore` (`.env`) |
| 14 | Las pruebas acompañan casos de uso y reglas de negocio | CI |
| 15 | Ningún repositorio usa el pool; siempre `getExecutor()` | **Automático** (lint: `pg` solo como tipo, sin `config/database`) |
| 16 | Nunca llamar a servicios externos dentro de una transacción | Revisión de código |
| 17 | `application` no importa `infrastructure` ni `presentation`; `shared` no importa módulos; sin ciclos | **Automático** |

Las reglas automáticas se ejecutan con `npm run check` y se verificaron introduciendo infracciones deliberadas, que fueron detectadas.

---

## 9. Decisiones de arquitectura (ADR)

### ADR-001 — Cómo llegan los eventos del worker a Socket.IO · Aceptada
El worker procesa el Outbox en un proceso separado; Socket.IO vive en el proceso HTTP.
**Decisión:** Redis con `@socket.io/redis-adapter` y `@socket.io/redis-emitter`. Descartadas: `LISTEN/NOTIFY` (payload de 8 KB, notificaciones perdidas si el listener cae, conexión dedicada por instancia) y worker dentro del proceso HTTP.
**Reglas:**
1. El Outbox es la fuente de verdad; Socket.IO es *best-effort*.
2. El payload lleva solo identificadores y datos mínimos.
3. Al reconectar, el cliente recupera lo perdido por REST (`GET /api/v1/shipments/:id/tracking?cursor=...`).
4. Salas por recurso (`shipment:<id>`, `user:<id>`); la unión se autoriza en servidor (rol y propiedad).
5. Consumidores del Outbox idempotentes (*at-least-once*); el worker usa `FOR UPDATE SKIP LOCKED`.
6. Hasta implementar `auth`, el servidor Socket.IO deniega toda conexión.

### ADR-002 — Propagación de transacciones · Aceptada
**Decisión:** `AsyncLocalStorage` (`shared/database/transaction-manager.ts`, `shared/context/request-context.ts`). Descartado: pasar `tx` explícito.
**Reglas:**
1. `TransactionManager.run(fn)`: dentro de `fn` todas las consultas usan el mismo cliente.
2. Los repositorios usan `getExecutor()`, nunca el pool (reforzado por lint).
3. Un `run` anidado se une a la transacción activa (sin savepoints).
4. Los casos de uso abren la transacción.
5. Nunca llamar a servicios externos dentro de una transacción.
6. Cada transacción ejecuta `set_config('app.user_id', …, true)` y `app.request_id` (equivalente a `SET LOCAL`) para los triggers de auditoría; en el worker, `app.user_id = 'system'`.
7. `requestId` y `userId` viajan en el mismo contexto y Pino los incluye.
8. Los tests de integración de casos de uso usan una base real.

### ADR-003 — Estados canónicos y adaptadores · Aceptada
- Estados: `CREATED`, `PENDING_PICKUP`, `IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED`, `FAILED_DELIVERY`, `EXCEPTION`, `RETURNED`, `CANCELLED`.
- Cada adaptador (`infrastructure/adapters/<carrier>/`) traduce el payload del transportista a un **evento de tracking normalizado**:

| Campo | Descripción |
|---|---|
| `carrier_id` | Transportista de origen |
| `external_event_id` | Id del evento en el transportista |
| `tracking_number` | Número de seguimiento |
| `canonical_status` | Estado canónico interno |
| `raw_status` | Estado original del transportista |
| `occurred_at` / `received_at` | Cuándo ocurrió / cuándo lo recibimos |
| `location` | Ubicación (opcional) |
| `raw_payload` | Payload original (`jsonb`) |

- Un estado no mapeable se registra en tracking con su `raw_status`, no altera el estado actual y genera alerta.
- Mismo estado que el actual → *noop* (idempotencia), no error.

### ADR-004 — Sesiones JWT · Aceptada
1. Access token JWT de ~15 min con `sub`, `role`, `jti`.
2. Refresh token opaco y aleatorio, **guardado hasheado** en `refresh_tokens`.
3. Rotación en cada uso con detección de reutilización: un token ya rotado revoca toda su familia.
4. Contraseñas con `argon2id`.
5. Refresh en cookie `HttpOnly; Secure; SameSite` (cliente web) o en el cuerpo (API/móvil).
6. Logout revoca la familia; cambiar la contraseña revoca todas las sesiones.
7. Rate limiting en login y refresh.

Tabla `refresh_tokens`: `id` (uuid, PK) · `user_id` (FK) · `family_id` (uuid) · `token_hash` (único) · `expires_at` · `revoked_at` · `replaced_by` · `created_at` · `user_agent`, `ip` (opcionales).

### ADR-005 — Webhooks · Aceptada
1. **Firma:** HMAC sobre cuerpo crudo. La ruta usa `express.raw()` **antes** de `express.json()` (marcado en `src/app.ts`). Comparación con `crypto.timingSafeEqual`. Secretos por transportista en `integrations`.
2. **Persistir primero** en `webhook_events` (payload crudo `jsonb`) y responder `2xx` rápido.
3. **Idempotencia:** `UNIQUE (carrier_id, external_event_id)`; un duplicado se responde `2xx` sin reprocesar.
4. **Fuera de orden:** todo evento válido entra en `tracking` por `occurred_at`; el estado actual solo cambia si el evento es más reciente que el último aplicado **y** la transición es válida.
5. **Fallos:** reintentos con backoff y estado `failed` tras N intentos; métricas y alertas.
6. Se autentican por firma/credencial del transportista, no por JWT.
7. Procesamiento en una transacción: evento → tracking → shipment → Outbox → auditoría.
8. Los payloads crudos se purgan a los 90 días.

### ADR-006 — Convenciones técnicas · Aceptada

| Tema | Decisión |
|---|---|
| Lenguaje / módulos | TypeScript estricto, ESM (NodeNext) |
| Versionado API | Prefijo `/api/v1` |
| Paginación | Por cursor en listados grandes; `limit` con máximo |
| Éxito | `{ "data": ... }` |
| Error | `{ "error": { code, message, requestId, details } }` |
| Idempotencia en API | Cabecera `Idempotency-Key` en creación de envíos y pedidos |
| Dinero | Enteros en la unidad menor; nunca `float` |
| Fechas | `timestamptz` UTC; ISO 8601 en la API |
| IDs | UUID (v7 si es posible) |
| Cableado | Fábricas manuales en `module.ts`, sin contenedor DI |
| Límites entre módulos | `dependency-cruiser` en CI |
| Migraciones | `database/migrations` es la fuente de verdad; `schema.sql` se genera |

### ADR-007 — Decisiones de negocio · Aceptada
1. **Sin multi-tenant en el código; una instalación por empresa.** El código y el esquema modelan una sola organización. Cada empresa se atiende con su propio despliegue aislado (base de datos, Redis, secretos y contenedores propios). Ver sección 15.
2. **Pedido ↔ envío 1:N:** un pedido puede tener varios envíos (cubre envíos parciales).
3. **Cancelación:** un envío solo se cancela antes de `IN_TRANSIT`. Las devoluciones llegan como `RETURNED` informado por el transportista.
4. **Moneda:** una por pedido, guardada junto al importe en enteros de la unidad menor; los impuestos se calculan en `orders`.
5. **Retención:** tracking y auditoría sin caducidad; payloads crudos de webhooks, 90 días.

> Consecuencia de 1: atender a otra empresa no requiere cambios de código, solo un despliegue nuevo. Pasar más adelante a un modelo multi-tenant en una sola base exigiría rediseñar el esquema (`tenant_id` en casi todas las tablas) y migrar datos, por lo que solo se reconsideraría si cambia el modelo de negocio.

---

## 10. Matriz de transiciones de envíos

Fuente de verdad en código: `SHIPMENT_TRANSITIONS` en `shipment-transition.service.ts`, cubierta por tests.

| Desde ↓ / Hacia → | PENDING_PICKUP | IN_TRANSIT | OUT_FOR_DELIVERY | DELIVERED | FAILED_DELIVERY | EXCEPTION | RETURNED | CANCELLED |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| **CREATED** | ✔ | | | | | | | ✔ |
| **PENDING_PICKUP** | | ✔ | | | | ✔ | | ✔ |
| **IN_TRANSIT** | | | ✔ | ✔ | | ✔ | ✔ | |
| **OUT_FOR_DELIVERY** | | | | ✔ | ✔ | ✔ | | |
| **FAILED_DELIVERY** | | | ✔ | | | ✔ | ✔ | |
| **EXCEPTION** | | ✔ | ✔ | ✔ | | | ✔ | |
| **DELIVERED / RETURNED / CANCELLED** | | | | | | | | |

- `DELIVERED`, `RETURNED` y `CANCELLED` son **terminales**.
- Cancelar solo es posible desde `CREATED` y `PENDING_PICKUP`.
- Mismo estado → *noop*.
- Se permite `IN_TRANSIT → DELIVERED` porque algunos transportistas no informan "en reparto".
- Una transición no permitida no cambia el estado actual: el evento se guarda en tracking y se marca para revisión.

---

## 11. Comportamiento HTTP ya implementado

| Elemento | Comportamiento |
|---|---|
| `GET /health` | Liveness: `{ "status": "ok" }` |
| `GET /ready` | Readiness: comprueba base de datos y Redis; `200` o `503` con detalle por comprobación. Cada comprobación tiene un timeout (2 s por defecto); una que no responde cuenta como fallo |
| `x-request-id` | Se respeta si es válido (`[\w-]`, máx. 100); si no, se genera un UUID. Se devuelve en la respuesta |
| Validación | `validateRequest({ body, query, params })`; resultado en `res.locals.validated`; fallo → `400 VALIDATION_ERROR` con `details` |
| Errores esperados | `ApplicationError(code, message, httpStatus)` → respuesta con ese estado |
| Errores no controlados | `500 INTERNAL_ERROR` sin filtrar detalles internos; el error completo va al log |
| Ruta inexistente | `404 NOT_FOUND` con el formato común |
| Logs | Pino; redacta `authorization`, `cookie`, `password`, `token`, `secret` |

---

## 12. Orden de implementación y avance

| Fase | Contenido | Estado |
|---|---|---|
| Fundamentos | Configuración, PostgreSQL, Redis, Pino, Express, errores, Zod, `TransactionManager`, reglas automáticas, dominio de transiciones | **Hecho** |
| Migraciones iniciales | Usuarios, `refresh_tokens`, clientes, productos, pedidos, envíos, tracking, `webhook_events`, Outbox, auditoría; pruebas contra PostgreSQL real | **Siguiente** |
| Rebanada vertical (fase 0) | Webhook simulado → evento → envío → tracking → Outbox → worker → Socket.IO (vía Redis) → cliente de prueba | Pendiente |
| Autenticación y usuarios | Roles, usuarios, JWT, refresh, autorización, cuentas de clientes, helmet/CORS/rate limiting | Pendiente |
| Clientes y productos | Datos necesarios para registrar pedidos | Pendiente |
| Pedidos | Creación, detalles, totales, transacciones, consultas | Pendiente |
| Transportistas e integraciones | Proveedores y credenciales | Pendiente |
| Envíos y tracking completos | Creación única, estados, historial | Pendiente |
| Webhooks completos | Autenticación, schemas Zod, idempotencia, eventos antiguos | Pendiente |
| Outbox y notificaciones | Worker, reintentos, Socket.IO, autorización de salas | Pendiente |
| Auditoría, monitoreo y despliegue | Triggers, métricas, pruebas, Docker | Pendiente |

La rebanada vertical va antes que los módulos de negocio porque valida las decisiones más difíciles de cambiar (ADR-001, 002, 003 y 005).

---

## 13. Pendientes

### Se completan durante la implementación (no cambian la arquitectura)
- Contratos concretos de cada transportista (aislados en adaptadores)
- Catálogo de códigos de error
- Especificación OpenAPI en `docs/05-api/`
- Lista de eventos del Outbox y su esquema versionado
- Política de rate limiting y CORS
- Gestión de secretos por entorno

### Operación y calidad (antes de desplegar)
- CI: lint, tests, límites entre módulos, generación de `schema.sql`
- Construir y validar la imagen del `Dockerfile` en una máquina con Docker
- Pruebas de integración contra Redis real (PostgreSQL ya cubierto para `TransactionManager`)
- Métricas (cola Outbox, webhooks fallidos, latencia) y alertas
- Backups y restauración de PostgreSQL
- Job de purga de payloads crudos de webhooks (90 días)
- Política de logs: no registrar secretos, tokens ni payloads sensibles

---

## 14. Cómo trabajar

```bash
cp .env.example .env
docker compose up -d db redis
npm install
npm run dev            # API en http://localhost:3000
npm run dev:worker     # worker
npm run check          # typecheck + lint + límites entre módulos + tests
```

**Criterio de "hecho" para cada módulo:** casos de uso con tests, reglas de dominio con tests unitarios, integración contra base real para lo transaccional, `npm run check` en verde y la decisión documentada en un ADR si afecta a la arquitectura.

**Cambios de arquitectura:** cualquier cambio que afecte a las reglas de la sección 8 o a un ADR se registra como un ADR nuevo (o una revisión del existente) antes de implementarse.

---

## 15. Modelo de despliegue: una instalación por empresa

**Principio:** el código es único y de una sola organización. Para atender a otra empresa se crea otra instalación completa; no hay datos ni procesos compartidos entre empresas.

| Común a todas las instalaciones | Propio de cada instalación |
|---|---|
| Código y versión de la aplicación | Base de datos PostgreSQL |
| Esquema y migraciones | Redis |
| Reglas de negocio y ADRs | Secretos (JWT, credenciales de transportistas) |
| Imagen Docker | `.env`, dominio y puertos |
| | Usuarios, clientes, productos, pedidos y envíos |
| | Contenedores `app` y `worker` |

**Reglas:**
1. Ninguna configuración específica de una empresa va en el código; todo entra por variables de entorno.
2. Nada se comparte entre instalaciones: base de datos, Redis y secretos son distintos. Si por economía comparten servidor Redis, deben usar base lógica o prefijo de claves distintos.
3. Todas las instalaciones corren la misma versión del código. Cada actualización aplica las migraciones a **cada** base de datos.
4. Las migraciones deben ser seguras de ejecutar sobre datos existentes y probarse antes de desplegarlas.
5. Backups, monitoreo y alertas se configuran por instalación.
6. En un mismo servidor, cada instalación usa un nombre de proyecto de Compose distinto (`docker compose -p <empresa> --env-file .env.<empresa> up -d`), sin `container_name` fijo y sin puertos repetidos.
7. Opcional y barato: una variable `INSTANCE_NAME` que Pino incluya en cada log, para distinguir instalaciones al centralizar logs.

**Coste operativo:** crece con el número de empresas (más bases, más actualizaciones, más backups). Con pocas empresas es manejable y automatizable con scripts; si el número creciera mucho, sería el momento de reevaluar el modelo multi-tenant.
