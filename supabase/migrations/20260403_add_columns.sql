-- Migración: extraer flags de comercios del JSONB + agregar rechazado en pedidos
-- Seguro de re-ejecutar (idempotente)

-- comercios: columnas propias para flags que antes vivían en contacto JSONB
alter table public.comercios add column if not exists soft_deleted boolean not null default false;
alter table public.comercios add column if not exists soft_deleted_at timestamptz;
alter table public.comercios add column if not exists mitad_item_requerido boolean not null default false;
alter table public.comercios add column if not exists forzar_cierre boolean not null default false;
alter table public.comercios add column if not exists tiempo_cancelacion integer not null default 0;

-- pedidos: columna rechazado que faltaba en el schema
alter table public.pedidos add column if not exists rechazado boolean not null default false;

-- índices nuevos
create index if not exists idx_pedidos_comercio_estado on public.pedidos(comercio_id, estado);
create index if not exists idx_comercios_soft_deleted on public.comercios(soft_deleted) where soft_deleted = false;

-- Poblar columnas nuevas desde los valores que ya estaban en contacto JSONB
-- (idempotente: si ya tienen valor correcto no cambia nada)
update public.comercios
set
  soft_deleted         = coalesce((contacto->>'_deleted')::boolean, false),
  soft_deleted_at      = nullif(contacto->>'_deletedAt', '')::timestamptz,
  mitad_item_requerido = coalesce(
                           (contacto->>'mitadItemRequerido')::boolean,
                           (contacto->>'mitadPizzaRequerida')::boolean,
                           false
                         ),
  forzar_cierre        = coalesce((contacto->>'forzarCierre')::boolean, false),
  tiempo_cancelacion   = coalesce((contacto->>'tiempoCancelacion')::integer, 0)
where contacto is not null and contacto <> '{}'::jsonb;
