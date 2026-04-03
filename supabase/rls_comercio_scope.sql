-- RLS por comercio para panel admin usando headers de sesion:
-- x-panel-user / x-panel-password
-- Tracking publico acotado por header: x-tracking-pedido-id
-- Ejecutar en Supabase SQL Editor.

create extension if not exists pgcrypto;

create or replace function public.request_header(header_name text)
returns text
language sql
stable
as $$
  select nullif((coalesce(current_setting('request.headers', true), '{}')::jsonb ->> lower(header_name)), '');
$$;

create or replace function public.panel_actor_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select pu.role
  from public.panel_users pu
  where pu.activo = true
    and lower(pu.usuario) = lower(coalesce(public.request_header('x-panel-user'), ''))
    and pu.password_hash = encode(
      digest(pu.password_salt || ':' || coalesce(public.request_header('x-panel-password'), ''), 'sha256'),
      'hex'
    )
  limit 1;
$$;

create or replace function public.panel_actor_comercio_id()
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select pu.comercio_id
  from public.panel_users pu
  where pu.activo = true
    and lower(pu.usuario) = lower(coalesce(public.request_header('x-panel-user'), ''))
    and pu.password_hash = encode(
      digest(pu.password_salt || ':' || coalesce(public.request_header('x-panel-password'), ''), 'sha256'),
      'hex'
    )
  limit 1;
$$;

alter table public.comercios enable row level security;
alter table public.pedidos enable row level security;
alter table public.panel_users enable row level security;
alter table public.push_subscriptions enable row level security;

-- Limpieza de policies previas (modo abierto).
drop policy if exists "comercios_select_all" on public.comercios;
drop policy if exists "comercios_insert_all" on public.comercios;
drop policy if exists "comercios_update_all" on public.comercios;
drop policy if exists "comercios_delete_all" on public.comercios;

drop policy if exists "pedidos_select_all" on public.pedidos;
drop policy if exists "pedidos_insert_all" on public.pedidos;
drop policy if exists "pedidos_update_all" on public.pedidos;
drop policy if exists "pedidos_delete_all" on public.pedidos;

drop policy if exists "panel_users_select_all" on public.panel_users;
drop policy if exists "panel_users_insert_all" on public.panel_users;
drop policy if exists "panel_users_update_all" on public.panel_users;
drop policy if exists "panel_users_delete_all" on public.panel_users;

drop policy if exists "push_subscriptions_select_all" on public.push_subscriptions;
drop policy if exists "push_subscriptions_insert_all" on public.push_subscriptions;
drop policy if exists "push_subscriptions_update_all" on public.push_subscriptions;
drop policy if exists "push_subscriptions_delete_all" on public.push_subscriptions;

-- Comercios
create policy "comercios_select_public_active"
on public.comercios
for select
to anon, authenticated
using (
  activo = true
  and coalesce(contacto->>'_deleted', 'false') <> 'true'
);

create policy "comercios_select_panel_scope"
on public.comercios
for select
to anon, authenticated
using (
  public.panel_actor_role() = 'superadmin'
  or (
    public.panel_actor_role() = 'comercio'
    and id = public.panel_actor_comercio_id()
  )
);

create policy "comercios_insert_superadmin"
on public.comercios
for insert
to anon, authenticated
with check (public.panel_actor_role() = 'superadmin');

create policy "comercios_update_scope"
on public.comercios
for update
to anon, authenticated
using (
  public.panel_actor_role() = 'superadmin'
  or (
    public.panel_actor_role() = 'comercio'
    and id = public.panel_actor_comercio_id()
  )
)
with check (
  public.panel_actor_role() = 'superadmin'
  or (
    public.panel_actor_role() = 'comercio'
    and id = public.panel_actor_comercio_id()
  )
);

create policy "comercios_delete_superadmin"
on public.comercios
for delete
to anon, authenticated
using (public.panel_actor_role() = 'superadmin');

-- Pedidos
create policy "pedidos_select_scope_or_tracking"
on public.pedidos
for select
to anon, authenticated
using (
  public.panel_actor_role() = 'superadmin'
  or (
    public.panel_actor_role() = 'comercio'
    and comercio_id = public.panel_actor_comercio_id()
  )
  or (
    public.request_header('x-tracking-pedido-id') is not null
    and id::text = public.request_header('x-tracking-pedido-id')
  )
);

create policy "pedidos_insert_public"
on public.pedidos
for insert
to anon, authenticated
with check (
  exists (
    select 1
    from public.comercios c
    where c.id = pedidos.comercio_id
      and c.activo = true
      and coalesce(c.contacto->>'_deleted', 'false') <> 'true'
  )
);

create policy "pedidos_update_scope"
on public.pedidos
for update
to anon, authenticated
using (
  public.panel_actor_role() = 'superadmin'
  or (
    public.panel_actor_role() = 'comercio'
    and comercio_id = public.panel_actor_comercio_id()
  )
)
with check (
  public.panel_actor_role() = 'superadmin'
  or (
    public.panel_actor_role() = 'comercio'
    and comercio_id = public.panel_actor_comercio_id()
  )
);

create policy "pedidos_delete_superadmin"
on public.pedidos
for delete
to anon, authenticated
using (public.panel_actor_role() = 'superadmin');

-- Panel users
create policy "panel_users_select_scope"
on public.panel_users
for select
to anon, authenticated
using (
  public.panel_actor_role() = 'superadmin'
  or (
    public.panel_actor_role() = 'comercio'
    and role = 'comercio'
    and comercio_id = public.panel_actor_comercio_id()
  )
);

create policy "panel_users_insert_superadmin"
on public.panel_users
for insert
to anon, authenticated
with check (public.panel_actor_role() = 'superadmin');

create policy "panel_users_update_superadmin"
on public.panel_users
for update
to anon, authenticated
using (public.panel_actor_role() = 'superadmin')
with check (public.panel_actor_role() = 'superadmin');

create policy "panel_users_delete_superadmin"
on public.panel_users
for delete
to anon, authenticated
using (public.panel_actor_role() = 'superadmin');

-- Push subscriptions
create policy "push_subscriptions_select_scope"
on public.push_subscriptions
for select
to anon, authenticated
using (
  public.panel_actor_role() = 'superadmin'
  or (
    public.panel_actor_role() = 'comercio'
    and (
      comercio_id = public.panel_actor_comercio_id()
      or lower(coalesce(usuario, '')) = lower(coalesce(public.request_header('x-panel-user'), ''))
    )
  )
);

create policy "push_subscriptions_insert_scope"
on public.push_subscriptions
for insert
to anon, authenticated
with check (
  public.panel_actor_role() = 'superadmin'
  or (
    public.panel_actor_role() = 'comercio'
    and (
      comercio_id = public.panel_actor_comercio_id()
      or lower(coalesce(usuario, '')) = lower(coalesce(public.request_header('x-panel-user'), ''))
    )
  )
);

create policy "push_subscriptions_update_scope"
on public.push_subscriptions
for update
to anon, authenticated
using (
  public.panel_actor_role() = 'superadmin'
  or (
    public.panel_actor_role() = 'comercio'
    and (
      comercio_id = public.panel_actor_comercio_id()
      or lower(coalesce(usuario, '')) = lower(coalesce(public.request_header('x-panel-user'), ''))
    )
  )
)
with check (
  public.panel_actor_role() = 'superadmin'
  or (
    public.panel_actor_role() = 'comercio'
    and (
      comercio_id = public.panel_actor_comercio_id()
      or lower(coalesce(usuario, '')) = lower(coalesce(public.request_header('x-panel-user'), ''))
    )
  )
);

create policy "push_subscriptions_delete_scope"
on public.push_subscriptions
for delete
to anon, authenticated
using (
  public.panel_actor_role() = 'superadmin'
  or (
    public.panel_actor_role() = 'comercio'
    and (
      comercio_id = public.panel_actor_comercio_id()
      or lower(coalesce(usuario, '')) = lower(coalesce(public.request_header('x-panel-user'), ''))
    )
  )
);
