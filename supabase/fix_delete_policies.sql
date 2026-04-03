-- Repara policies de DELETE para que el front (anon/authenticated) pueda borrar datos.
-- Ejecutar en Supabase SQL Editor.

alter table public.comercios enable row level security;
alter table public.pedidos enable row level security;

drop policy if exists "comercios_delete_all" on public.comercios;
create policy "comercios_delete_all"
on public.comercios
for delete
to anon, authenticated
using (true);

drop policy if exists "pedidos_delete_all" on public.pedidos;
create policy "pedidos_delete_all"
on public.pedidos
for delete
to anon, authenticated
using (true);

do $$
begin
  if to_regclass('public.panel_users') is not null then
    execute 'alter table public.panel_users enable row level security';
    execute 'drop policy if exists "panel_users_delete_all" on public.panel_users';
    execute 'create policy "panel_users_delete_all" on public.panel_users for delete to anon, authenticated using (true)';
  end if;
end
$$;

do $$
begin
  if to_regclass('public.push_subscriptions') is not null then
    execute 'alter table public.push_subscriptions enable row level security';
    execute 'drop policy if exists "push_subscriptions_delete_all" on public.push_subscriptions';
    execute 'create policy "push_subscriptions_delete_all" on public.push_subscriptions for delete to anon, authenticated using (true)';
  end if;
end
$$;
