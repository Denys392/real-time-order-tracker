# ADR-005 — Webhooks: firma, idempotencia y orden

**Estado:** Aceptada · 2026-12-16

## Decisión
1. **Firma:** HMAC sobre el cuerpo crudo. La ruta de webhooks usa `express.raw()` **antes** de `express.json()` (ver `src/app.ts`). Comparación con `crypto.timingSafeEqual`. Secretos por transportista en `integrations`.
2. **Persistir primero:** se guarda el evento en `webhook_events` (payload crudo `jsonb`) y se responde `2xx` rápido.
3. **Idempotencia:** `UNIQUE (carrier_id, external_event_id)`; un duplicado se responde `2xx` sin reprocesar.
4. **Fuera de orden:** todo evento válido entra en `tracking` ordenado por `occurred_at`. El estado actual del envío solo cambia si el evento es más reciente que el último aplicado **y** la transición es válida.
5. **Fallos:** reintentos con backoff y estado `failed` tras N intentos; métricas y alertas.
6. Los webhooks no usan JWT; se autentican por firma/credencial del transportista.
7. Procesamiento en una sola transacción: evento → tracking → shipment → Outbox → auditoría.
8. Retención: los payloads crudos se purgan a los 90 días.
