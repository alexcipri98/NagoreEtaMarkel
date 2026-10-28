<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Proyecto Nagore & Markel

- Comandos: `npm run dev`, `npm run lint`, `npm run typecheck`, `npm test` (node:test con type stripping), `npm run build`, `npm run test:e2e` (Chrome headless; `BASE_URL=http://localhost:3123` con `next start -p 3123`).
- Sin `.env.local` la app arranca en modo demostración (`src/lib/data/demo-repository.ts`).
- El cliente nunca escribe en Firestore: todas las escrituras van por `src/app/api/*` con firebase-admin. Mantener `firestore.rules` con `write: false`.
- Fotos en Cloudinary Free (Firebase Storage exige Blaze). Nada de servicios de pago ni facturación sin autorización del usuario.
- `next.config.ts` tiene `cacheComponents: true`; en rutas API usar el wrapper `route()` de `src/server/http.ts` (incluye `unstable_rethrow`).
- Imágenes con `<img>` y URLs de Cloudinary (no `next/image`) para no gastar la cuota de optimización de Vercel.
