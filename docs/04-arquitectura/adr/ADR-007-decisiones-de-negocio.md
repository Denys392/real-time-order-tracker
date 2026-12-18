# ADR-007 — Decisiones de negocio que condicionan el esquema

**Estado:** Aceptada · 2026-12-16

1. **Sin multi-tenant en el código; una instalación por empresa.** El código y el esquema modelan una sola organización. Cada empresa tiene su propio despliegue aislado (base de datos, Redis, secretos y contenedores). Ver sección 15 del manual de diseño.
2. **Pedido ↔ envío 1:N:** un pedido puede tener varios envíos (cubre envíos parciales).
3. **Cancelación:** un envío solo se cancela antes de `IN_TRANSIT`. Las devoluciones llegan como `RETURNED` informado por el transportista.
4. **Moneda:** una moneda por pedido, guardada junto al importe en enteros de la unidad menor; los impuestos se calculan en `orders`.
5. **Retención:** tracking y auditoría sin caducidad; payloads crudos de webhooks 90 días.
