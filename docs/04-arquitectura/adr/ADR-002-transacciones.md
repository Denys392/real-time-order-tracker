# ADR-002 — Propagación de transacciones

**Estado:** Aceptada · 2026-12-16

## Contexto
Varias operaciones son atómicas sobre múltiples tablas. El dominio no debe conocer PostgreSQL y los triggers de auditoría necesitan al usuario real.

## Decisión
`AsyncLocalStorage` (implementado en `src/shared/database/transaction-manager.ts` y `src/shared/context/request-context.ts`). Descartado: pasar `tx` explícito (contamina los puertos del dominio).

## Reglas
1. `TransactionManager.run(fn)`: dentro de `fn` todas las consultas usan el mismo cliente.
2. Los repositorios nunca usan el pool; llaman a `getExecutor()`. **Lint**: `no-restricted-imports` impide importar `pg` (salvo tipos) o `config/database` en `src/modules/**`.
3. Un `run` anidado se une a la transacción activa (sin savepoints).
4. Los casos de uso abren la transacción; controladores y repositorios no.
5. Nunca se llama a servicios externos dentro de una transacción; se hace fuera o vía Outbox.
6. Cada transacción ejecuta `set_config('app.user_id', …, true)` y `app.request_id` (equivalente a `SET LOCAL`) para los triggers de auditoría. En el worker, `app.user_id = 'system'`.
7. `requestId` y `userId` viajan en el mismo contexto y Pino los incluye automáticamente.
8. Los tests de integración de casos de uso usan una base real.
