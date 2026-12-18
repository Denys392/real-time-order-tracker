# Matriz de transiciones de envíos

Fuente de verdad en código: `src/modules/shipments/domain/services/shipment-transition.service.ts` (`SHIPMENT_TRANSITIONS`), cubierta por tests.

| Desde ↓ / Hacia → | PENDING_PICKUP | IN_TRANSIT | OUT_FOR_DELIVERY | DELIVERED | FAILED_DELIVERY | EXCEPTION | RETURNED | CANCELLED |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| **CREATED** | ✔ | | | | | | | ✔ |
| **PENDING_PICKUP** | | ✔ | | | | ✔ | | ✔ |
| **IN_TRANSIT** | | | ✔ | ✔ | | ✔ | ✔ | |
| **OUT_FOR_DELIVERY** | | | | ✔ | ✔ | ✔ | | |
| **FAILED_DELIVERY** | | | ✔ | | | ✔ | ✔ | |
| **EXCEPTION** | | ✔ | ✔ | ✔ | | | ✔ | |
| **DELIVERED / RETURNED / CANCELLED** | | | | | | | | |

Reglas:
- `DELIVERED`, `RETURNED` y `CANCELLED` son **terminales**.
- Cancelar solo es posible desde `CREATED` y `PENDING_PICKUP`.
- Mismo estado que el actual → *noop* (evento duplicado), no error.
- Se permite saltar `OUT_FOR_DELIVERY` (`IN_TRANSIT → DELIVERED`) porque algunos transportistas no informan ese estado.
- Una transición no permitida no cambia el estado actual: el evento se guarda en tracking y se marca para revisión.
