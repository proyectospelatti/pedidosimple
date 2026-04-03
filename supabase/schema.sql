create table if not exists public.comercios (
  id bigint primary key,
  nombre text not null,
  siglas text not null,
  slug text not null unique,
  color text not null,
  text_color text not null,
  activo boolean not null default true,
  descripcion text not null default '',
  contacto jsonb not null default '{}'::jsonb,
  menu jsonb not null default '[]'::jsonb,
  envios jsonb not null default '[]'::jsonb,
  pagos jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pedidos (
  id bigint primary key,
  comercio_id bigint not null references public.comercios(id) on delete cascade,
  estado text not null,
  hora timestamptz not null default now(),
  cliente jsonb not null default '{}'::jsonb,
  items jsonb not null default '[]'::jsonb,
  envio jsonb not null default '{}'::jsonb,
  pago jsonb not null default '{}'::jsonb,
  total numeric(12, 2) not null default 0,
  delivery_at timestamptz,
  delivery_user_id text references public.panel_users(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.panel_users (
  user_id text primary key,
  role text not null check (role in ('superadmin', 'comercio', 'delivery')),
  comercio_id bigint references public.comercios(id) on delete set null,
  nombre text not null,
  usuario text not null unique,
  password_hash text not null,
  password_salt text not null,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.comercio_payment_settings (
  comercio_id bigint primary key references public.comercios(id) on delete cascade,
  mp_public_key text not null default '',
  mp_access_token text not null default '',
  mp_use_sandbox boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.push_subscriptions (
  id bigserial primary key,
  comercio_id bigint references public.comercios(id) on delete cascade,
  user_id text,
  usuario text,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  enabled boolean not null default true,
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table if not exists public.pedido_push_events (
  pedido_id bigint primary key references public.pedidos(id) on delete cascade,
  notified_at timestamptz not null default now()
);

create index if not exists idx_pedidos_comercio_id on public.pedidos(comercio_id);
create index if not exists idx_pedidos_estado on public.pedidos(estado);
create index if not exists idx_pedidos_hora on public.pedidos(hora desc);
create index if not exists idx_panel_users_comercio_id on public.panel_users(comercio_id);
create index if not exists idx_panel_users_usuario on public.panel_users(usuario);
create index if not exists idx_comercio_payment_settings_access_token on public.comercio_payment_settings(comercio_id) where mp_access_token <> '';
create index if not exists idx_push_subscriptions_comercio_id on public.push_subscriptions(comercio_id);
create index if not exists idx_push_subscriptions_enabled on public.push_subscriptions(enabled);
create index if not exists idx_push_subscriptions_usuario on public.push_subscriptions(usuario);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_comercios_updated_at on public.comercios;
create trigger trg_comercios_updated_at
before update on public.comercios
for each row
execute function public.set_updated_at();

drop trigger if exists trg_pedidos_updated_at on public.pedidos;
create trigger trg_pedidos_updated_at
before update on public.pedidos
for each row
execute function public.set_updated_at();

drop trigger if exists trg_panel_users_updated_at on public.panel_users;
create trigger trg_panel_users_updated_at
before update on public.panel_users
for each row
execute function public.set_updated_at();

drop trigger if exists trg_comercio_payment_settings_updated_at on public.comercio_payment_settings;
create trigger trg_comercio_payment_settings_updated_at
before update on public.comercio_payment_settings
for each row
execute function public.set_updated_at();

drop trigger if exists trg_push_subscriptions_updated_at on public.push_subscriptions;
create trigger trg_push_subscriptions_updated_at
before update on public.push_subscriptions
for each row
execute function public.set_updated_at();

alter table public.comercios enable row level security;
alter table public.pedidos enable row level security;
alter table public.panel_users enable row level security;
alter table public.comercio_payment_settings enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.pedido_push_events enable row level security;

drop policy if exists "comercios_select_all" on public.comercios;
create policy "comercios_select_all"
on public.comercios
for select
to anon, authenticated
using (true);

drop policy if exists "comercios_insert_all" on public.comercios;
create policy "comercios_insert_all"
on public.comercios
for insert
to anon, authenticated
with check (true);

drop policy if exists "comercios_update_all" on public.comercios;
create policy "comercios_update_all"
on public.comercios
for update
to anon, authenticated
using (true)
with check (true);

drop policy if exists "comercios_delete_all" on public.comercios;
create policy "comercios_delete_all"
on public.comercios
for delete
to anon, authenticated
using (true);

drop policy if exists "pedidos_select_all" on public.pedidos;
create policy "pedidos_select_all"
on public.pedidos
for select
to anon, authenticated
using (true);

drop policy if exists "pedidos_insert_all" on public.pedidos;
create policy "pedidos_insert_all"
on public.pedidos
for insert
to anon, authenticated
with check (true);

drop policy if exists "pedidos_update_all" on public.pedidos;
create policy "pedidos_update_all"
on public.pedidos
for update
to anon, authenticated
using (true)
with check (true);

drop policy if exists "pedidos_delete_all" on public.pedidos;
create policy "pedidos_delete_all"
on public.pedidos
for delete
to anon, authenticated
using (true);

drop policy if exists "panel_users_select_all" on public.panel_users;
create policy "panel_users_select_all"
on public.panel_users
for select
to anon, authenticated
using (true);

drop policy if exists "panel_users_insert_all" on public.panel_users;
create policy "panel_users_insert_all"
on public.panel_users
for insert
to anon, authenticated
with check (true);

drop policy if exists "panel_users_update_all" on public.panel_users;
create policy "panel_users_update_all"
on public.panel_users
for update
to anon, authenticated
using (true)
with check (true);

drop policy if exists "panel_users_delete_all" on public.panel_users;
create policy "panel_users_delete_all"
on public.panel_users
for delete
to anon, authenticated
using (true);

drop policy if exists "push_subscriptions_select_all" on public.push_subscriptions;
create policy "push_subscriptions_select_all"
on public.push_subscriptions
for select
to anon, authenticated
using (true);

drop policy if exists "push_subscriptions_insert_all" on public.push_subscriptions;
create policy "push_subscriptions_insert_all"
on public.push_subscriptions
for insert
to anon, authenticated
with check (true);

drop policy if exists "push_subscriptions_update_all" on public.push_subscriptions;
create policy "push_subscriptions_update_all"
on public.push_subscriptions
for update
to anon, authenticated
using (true)
with check (true);

drop policy if exists "push_subscriptions_delete_all" on public.push_subscriptions;
create policy "push_subscriptions_delete_all"
on public.push_subscriptions
for delete
to anon, authenticated
using (true);
