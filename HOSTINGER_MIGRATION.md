# Migracion a Hostinger

Este proyecto ya tiene una base para salir de Supabase y correr en Hostinger sin VPS usando:

- Frontend Vite
- Backend Node/Express
- MySQL o MariaDB de Hostinger

## Estado actual

Quedo agregado un backend en `server/` que:

- sirve `dist/` si existe
- expone una API HTTP propia
- soporta comercios, pedidos, usuarios, panel-admin, push y Mercado Pago
- puede reemplazar a Supabase desde frontend usando `VITE_API_BASE_URL`

## Variables necesarias

Frontend:

- `VITE_API_BASE_URL=https://tu-dominio.com`
- `VITE_WEB_PUSH_PUBLIC_KEY=...`

Backend:

- `DB_HOST`
- `DB_PORT=3306`
- `DB_NAME`
- `DB_USER`
- `DB_PASSWORD`
- `PORT=3000`
- `APP_BASE_URL=https://tu-dominio.com`
- `WEB_PUSH_VAPID_PUBLIC_KEY`
- `WEB_PUSH_VAPID_PRIVATE_KEY`
- `WEB_PUSH_VAPID_SUBJECT`

## Base de datos

Ejecutar el esquema:

- `server/schema.mysql.sql`

## Scripts

- `npm run build`
- `npm run check:hostinger-db`
- `npm run migrate:hostinger`
- `npm start`

## Flujo recomendado en Hostinger

1. Crear app Node.js
2. Crear base MySQL/MariaDB
3. Ejecutar `server/schema.mysql.sql`
4. Cargar variables de entorno
5. Hacer build del frontend
6. Arrancar con `npm start`

## Migrar datos desde Supabase

1. Cargar en el entorno:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` o `SUPABASE_ANON_KEY`
   - `DB_HOST`
   - `DB_PORT`
   - `DB_NAME`
   - `DB_USER`
   - `DB_PASSWORD`
2. Ejecutar:
   - `npm run check:hostinger-db`
   - `npm run migrate:hostinger`

El script:

- lee `comercios`
- lee `pedidos`
- lee `panel_users`
- lee `delivery_users`
- lee `comercio_payment_settings`
- lee `push_subscriptions`
- lee `pedido_push_events`
- y los inserta en MySQL con `upsert`

## Importante

Mientras `VITE_API_BASE_URL` no este definido, el frontend sigue usando Supabase.
Cuando definas `VITE_API_BASE_URL`, el frontend pasa a usar la API nueva para las operaciones principales.

## Pendiente para cerrar la migracion

- exportar datos desde Supabase e importarlos a MySQL
- probar login, pedidos y panel sobre Hostinger real
- validar webhook real de Mercado Pago en dominio final
- revisar reemplazo de realtime de Supabase por polling o SSE
