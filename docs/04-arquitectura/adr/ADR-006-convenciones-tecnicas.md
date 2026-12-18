# ADR-006 — Convenciones técnicas transversales

**Estado:** Aceptada · 2026-12-16

| Tema | Decisión |
|---|---|
| Lenguaje / módulos | TypeScript estricto, ESM (NodeNext) |
| Versionado API | Prefijo `/api/v1` |
| Paginación | Por cursor en listados grandes; `limit` con máximo |
| Formato de error | `{ "error": { code, message, requestId, details } }` |
| Éxito | `{ "data": ... }` |
| Idempotencia en API | Cabecera `Idempotency-Key` en creación de envíos y pedidos |
| Dinero | Enteros en la unidad menor; nunca `float` |
| Fechas | `timestamptz` UTC; ISO 8601 en la API |
| IDs | UUID (v7 si es posible) |
| Cableado | Fábricas manuales en `module.js`, sin contenedor DI |
| Límites entre módulos | `dependency-cruiser` en CI (`npm run check:boundaries`) |
| Migraciones | `database/migrations` es la fuente de verdad; `schema.sql` se genera |
