-- Migración: tabla delivery_users separada de panel_users
-- Los repartidores tienen ahora su propia tabla con bigserial PK
-- Idempotente (seguro de re-ejecutar)

-- ── 1. Crear tabla ────────────────────────────────────────────────────────────
create table if not exists public.delivery_users (
  id          bigserial primary key,
  comercio_id bigint not null references public.comercios(id) on delete cascade,
  nombre      text not null default '',
  usuario     text not null,
  password_hash text not null default '',
  password_salt text not null default '',
  activo      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint uq_delivery_usuario unique (comercio_id, usuario)
);

-- ── 2. RLS ────────────────────────────────────────────────────────────────────
alter table public.delivery_users enable row level security;

drop policy if exists "delivery_users_select_all" on public.delivery_users;
create policy "delivery_users_select_all"
  on public.delivery_users for select to anon, authenticated using (true);

drop policy if exists "delivery_users_insert_all" on public.delivery_users;
create policy "delivery_users_insert_all"
  on public.delivery_users for insert to anon, authenticated with check (true);

drop policy if exists "delivery_users_update_all" on public.delivery_users;
create policy "delivery_users_update_all"
  on public.delivery_users for update to anon, authenticated using (true) with check (true);

drop policy if exists "delivery_users_delete_all" on public.delivery_users;
create policy "delivery_users_delete_all"
  on public.delivery_users for delete to anon, authenticated using (true);

-- ── 3. Trigger updated_at ─────────────────────────────────────────────────────
drop trigger if exists trg_delivery_users_updated_at on public.delivery_users;
create trigger trg_delivery_users_updated_at
  before update on public.delivery_users
  for each row execute function public.set_updated_at();

-- ── 4. Índices ────────────────────────────────────────────────────────────────
create index if not exists idx_delivery_users_comercio_id
  on public.delivery_users(comercio_id);

-- ── 5. Migrar datos desde panel_users ────────────────────────────────────────
-- Copia todos los delivery existentes; si ya migraron, no los duplica
insert into public.delivery_users
  (comercio_id, nombre, usuario, password_hash, password_salt, activo, created_at, updated_at)
select
  comercio_id,
  nombre,
  usuario,
  password_hash,
  password_salt,
  activo,
  created_at,
  updated_at
from public.panel_users
where role = 'delivery'
  and comercio_id is not null
on conflict (comercio_id, usuario) do update set
  nombre        = excluded.nombre,
  password_hash = excluded.password_hash,
  password_salt = excluded.password_salt,
  activo        = excluded.activo;

-- ── 6. Actualizar pedidos: mapear IDs viejos → nuevos IDs "du:X" ─────────────
-- Los pedidos que tienen delivery_user_id apuntando a un user de panel_users
-- pasan a usar el nuevo formato "du:{id}" de delivery_users
update public.pedidos p
set delivery_user_id = 'du:' || du.id::text
from public.delivery_users du
join public.panel_users pu
  on  pu.usuario     = du.usuario
  and pu.comercio_id = du.comercio_id
  and pu.role        = 'delivery'
where p.delivery_user_id = pu.user_id;

-- ── 7. Soltar FK de pedidos → panel_users (delivery ya no vive ahí) ───────────
alter table public.pedidos
  drop constraint if exists pedidos_delivery_user_id_fkey;

-- ── 8. Eliminar delivery de panel_users (ya están en delivery_users) ──────────
delete from public.panel_users where role = 'delivery';
