# ADR-001 — Cómo llegan los eventos del worker a Socket.IO

**Estado:** Aceptada · 2026-12-16

## Contexto
El worker procesa el Outbox en un proceso separado; las conexiones Socket.IO viven en el proceso HTTP.

## Decisión
Redis con `@socket.io/redis-adapter` (servidor HTTP) y `@socket.io/redis-emitter` (worker).
Descartadas: `LISTEN/NOTIFY` (payload de 8 KB, notificaciones perdidas si el listener cae, conexión dedicada por instancia) y worker dentro del proceso HTTP (rompe la separación y no escala).

## Reglas
1. El Outbox es la fuente de verdad; Socket.IO es notificación *best-effort*.
2. El payload lleva solo identificadores y datos mínimos; el detalle se consulta por REST.
3. Al reconectar, el cliente recupera lo perdido por REST (`GET /api/v1/shipments/:id/tracking?cursor=...`).
4. Salas por recurso (`shipment:<id>`, `user:<id>`); la unión se autoriza en servidor (rol y propiedad).
5. Los consumidores del Outbox son idempotentes (entrega *at-least-once*); el worker usa `FOR UPDATE SKIP LOCKED`.
6. Hasta implementar `auth`, el servidor Socket.IO deniega toda conexión.

## Consecuencias
`compose.yaml` incluye Redis; `config/socket.ts` configura el adaptador; el worker necesita `REDIS_URL`.
