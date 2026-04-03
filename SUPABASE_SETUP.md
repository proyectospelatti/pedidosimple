# Supabase Setup

## 1) Crear tablas y politicas
1. Entra a tu proyecto de Supabase.
2. Abre `SQL Editor`.
3. Pega y ejecuta el contenido de `supabase/schema.sql`.

Este script crea:
- `comercios`
- `pedidos`
- `panel_users` (usuarios admin/comercio con hash + salt)

Si ya tenias tablas creadas de antes y falla eliminar comercio, ejecuta tambien:
1. `supabase/fix_delete_policies.sql`
2. `supabase/rls_comercio_scope.sql` (scope por comercio para panel admin)

## 1.1) Edge Function segura para acciones de admin
Para mover altas/bajas de comercios y cambio de contrasena al backend:

```bash
supabase functions deploy panel-admin --project-ref YOUR_PROJECT_REF
supabase functions deploy mercadopago-checkout --project-ref YOUR_PROJECT_REF
supabase functions deploy mercadopago-webhook --project-ref YOUR_PROJECT_REF
supabase functions deploy push-dispatch --project-ref YOUR_PROJECT_REF
```

La funcion esta en:
- `supabase/functions/panel-admin/index.ts`
- `supabase/functions/mercadopago-checkout/index.ts`
- `supabase/functions/mercadopago-webhook/index.ts`
- `supabase/functions/push-dispatch/index.ts`

Configuracion incluida:
- `supabase/config.toml` con `verify_jwt = false`.
- `panel-admin` valida usuario/contrasena de `panel_users` internamente para acciones de admin.
- `mercadopago-checkout` crea preferencia de MP para pedidos.
- `mercadopago-webhook` acredita pago en tiempo real cuando MP notifica.
- `push-dispatch` envia Web Push de pedido nuevo a paneles suscriptos.

## 1.2) Activar RLS por comercio
Para que cada comercio solo vea/edite lo suyo (y superadmin vea todo), ejecuta:

- `supabase/rls_comercio_scope.sql`

Este script usa headers internos del panel:
- `x-panel-user`
- `x-panel-password`

Tambien mantiene seguimiento publico acotado por:
- `x-tracking-pedido-id`

## 2) Variables de entorno (Vite)
Crea un archivo `.env` en la raiz del proyecto con:

```env
VITE_SUPABASE_URL=https://YOUR-PROJECT-ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
VITE_WEB_PUSH_PUBLIC_KEY=YOUR_WEB_PUSH_VAPID_PUBLIC_KEY
```

Puedes copiar `.env.example` y reemplazar los valores.

## 3) Correr local
```bash
npm install
npm run dev
```

Si las variables estan bien, en la barra superior del panel veras el chip `Supabase`.
Si faltan variables, veras `Local` y seguira funcionando con datos de ejemplo.

## 4) Deploy (Hostinger)
En tu proyecto de Hostinger agrega estas variables:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_WEB_PUSH_PUBLIC_KEY`

Luego haz `Save and redeploy`.

## 4.1) Variables de Edge Function para Web Push
Genera claves VAPID (ejemplo usando `npx web-push generate-vapid-keys`) y configura en Supabase:

- `WEB_PUSH_VAPID_PUBLIC_KEY`
- `WEB_PUSH_VAPID_PRIVATE_KEY`
- `WEB_PUSH_VAPID_SUBJECT` (ej: `mailto:admin@tudominio.com`)

Comandos:

```bash
supabase secrets set WEB_PUSH_VAPID_PUBLIC_KEY=\"...\" --project-ref YOUR_PROJECT_REF
supabase secrets set WEB_PUSH_VAPID_PRIVATE_KEY=\"...\" --project-ref YOUR_PROJECT_REF
supabase secrets set WEB_PUSH_VAPID_SUBJECT=\"mailto:admin@tudominio.com\" --project-ref YOUR_PROJECT_REF
```

Luego redeploy de la funcion:

```bash
supabase functions deploy push-dispatch --project-ref YOUR_PROJECT_REF
```

## 5) Mercado Pago por comercio
1. Ingresa al panel del comercio.
2. Ve a `Edicion -> Pagos`.
3. Activa/agrega `Mercado Pago` y toca `Configurar Mercado Pago`.
4. Carga al menos:
   - `Access Token` (requerido)
   - `Public Key` (opcional)
   - `Sandbox/Test` segun corresponda.

Cuando el cliente paga con Mercado Pago:
- se crea preferencia,
- se redirige a MP,
- el webhook actualiza `pago.estado` (`pendiente_acreditacion`, `acreditado`, `rechazado`) en tiempo real.

## Nota importante de seguridad
Este proyecto sigue en modo demo: usa `anon` desde frontend con politicas amplias.
Es mejor que `localStorage`, pero no es seguridad de nivel produccion.
Para produccion real, migra login a Supabase Auth + RLS por usuario/comercio.
