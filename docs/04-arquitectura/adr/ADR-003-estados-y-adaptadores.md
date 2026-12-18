# ADR-003 — Estados canónicos y adaptadores de transportistas

**Estado:** Aceptada · 2026-12-16

## Decisión
1. Estados canónicos: `CREATED`, `PENDING_PICKUP`, `IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED`, `FAILED_DELIVERY`, `EXCEPTION`, `RETURNED`, `CANCELLED`.
2. La matriz de transiciones está en [matriz-transiciones-envios.md](../matriz-transiciones-envios.md) y se implementa como tabla de datos en `ShipmentTransitionService`.
3. Cada adaptador (`infrastructure/adapters/<carrier>/`) traduce el payload del transportista a un **evento de tracking normalizado**:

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

4. Un estado no mapeable se registra en tracking con su `raw_status`, no altera el estado actual y genera alerta.
5. Un evento con el mismo estado que el actual es *noop* (idempotencia), no un error.
