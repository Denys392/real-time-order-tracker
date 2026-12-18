# real-time-order-tracker

Seguimiento de pedidos y envíos en tiempo real. Monolito modular (Node.js + TypeScript + Express + PostgreSQL + Redis + Socket.IO) con arquitectura hexagonal en los módulos con reglas de negocio.

## Puesta en marcha

```bash
cp .env.example .env
docker compose up -d              
npm install
npm run dev                 
npm run dev:worker       
```

## Calidad

```bash
npm run check  
```

## Documentación

Diseño y decisiones: [`docs/04-arquitectura/00-diseno-general.md`](docs/04-arquitectura/00-diseno-general.md) y los ADR en `docs/04-arquitectura/adr/`.

## Reglas clave

- Los módulos solo se importan entre sí por su `index.ts`.
- Los repositorios usan `getExecutor()`, nunca el pool (ADR-002).
- Las transacciones las abre el caso de uso con `TransactionManager.run()`.
- El dominio no depende de frameworks.
