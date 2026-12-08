-- =====================================================================
-- PakGroceryCompare — Supabase schema
-- Run this whole script once in Supabase → SQL Editor.
-- Safe to re-run (uses IF NOT EXISTS / OR REPLACE where possible).
-- =====================================================================

-- 1) Extensions ---------------------------------------------------------
create extension if not exists pg_trgm;
create extension if not exists unaccent;

-- 2) Stores -------------------------------------------------------------
create table if not exists public.stores (
  id           smallint generated always as identity primary key,
  slug         text not null unique,
  name         text not null,
  website_url  text not null,
  logo_url     text,
  currency     text not null default 'PKR',
  notes        text,
  created_at   timestamptz not null default now()
);

insert into public.stores (slug, name, website_url) values
  ('mycart',    'MyCart',             'https://www.mycart.pk/'),
  ('kravemart', 'KraveMart',          'https://kravemart.com/'),
  ('carrefour', 'Carrefour Pakistan', 'https://www.carrefour.pk/mafpak/en'),
  ('naheed',    'Naheed',             'https://www.naheed.pk/groceries-pets')
on conflict (slug) do nothing;

-- 3) Products (one row per store + external product) --------------------
create table if not exists public.products (
  id              bigint generated always as identity primary key,
  store_id        smallint not null references public.stores(id) on delete cascade,
  external_id     text not null,                 -- SKU / handle / slug from the store
  name            text not null,
  brand           text,
  category        text,
  url             text not null,
  image_url       text,

  current_price   numeric(12,2) not null check (current_price > 0),
  original_price  numeric(12,2),
  in_stock        boolean not null default true,

  -- normalised pack size: total quantity in base unit
  pack_qty_base   numeric(14,3),                 -- e.g. 1000 (g), 1500 (ml), 12 (pc)
  base_unit       text check (base_unit in ('g','ml','pc')),
  pack_label      text,                          -- "1 kg", "6 x 200 ml"

  -- price per 1 base unit (PKR per g / ml / pc). UI multiplies by 1000 for kg/litre.
  unit_price      numeric(14,6) generated always as (
                    case when pack_qty_base is not null and pack_qty_base > 0
                         then round(current_price / pack_qty_base, 6)
                    end
                  ) stored,

  discount_pct    numeric(5,2) generated always as (
                    case when original_price is not null and original_price > current_price
                         then round((1 - current_price / original_price) * 100, 2)
                    end
                  ) stored,

  search_text     text generated always as (
                    lower(coalesce(name,'') || ' ' || coalesce(brand,'') || ' ' || coalesce(category,''))
                  ) stored,

  last_scraped_at timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  constraint products_store_external_uniq unique (store_id, external_id)
);

create index if not exists products_search_trgm_idx
  on public.products using gin (search_text gin_trgm_ops);
create index if not exists products_name_trgm_idx
  on public.products using gin (name gin_trgm_ops);
create index if not exists products_store_idx     on public.products (store_id);
create index if not exists products_instock_idx   on public.products (in_stock);
create index if not exists products_unitprice_idx on public.products (base_unit, unit_price);

-- 4) Price history (auto-filled by trigger) -----------------------------
create table if not exists public.price_history (
  id          bigint generated always as identity primary key,
  product_id  bigint not null references public.products(id) on delete cascade,
  price       numeric(12,2) not null,
  in_stock    boolean not null,
  recorded_at timestamptz not null default now()
);
create index if not exists price_history_product_time_idx
  on public.price_history (product_id, recorded_at desc);

create or replace function public.log_price_change()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT'
     or new.current_price is distinct from old.current_price
     or new.in_stock is distinct from old.in_stock then
    insert into public.price_history (product_id, price, in_stock)
    values (new.id, new.current_price, new.in_stock);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_log_price_change on public.products;
create trigger trg_log_price_change
after insert or update on public.products
for each row execute function public.log_price_change();

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_touch_updated_at on public.products;
create trigger trg_touch_updated_at
before update on public.products
for each row execute function public.touch_updated_at();

-- 5) Scrape run log -----------------------------------------------------
create table if not exists public.scrape_runs (
  id               bigint generated always as identity primary key,
  store_id         smallint references public.stores(id) on delete set null,
  status           text not null default 'running'
                     check (status in ('running','success','partial','failed')),
  products_seen    integer not null default 0,
  products_saved   integer not null default 0,
  products_skipped integer not null default 0,
  error_message    text,
  started_at       timestamptz not null default now(),
  finished_at      timestamptz
);

-- 6) Search function used by the website --------------------------------
-- Returns best matching in-stock products for a free-text query.
-- Optional filter: only products whose base unit matches (g / ml / pc).
create or replace function public.search_products(
  q            text,
  max_results  integer default 60,
  want_unit    text    default null
)
returns table (
  id              bigint,
  store_slug      text,
  store_name      text,
  name            text,
  brand           text,
  category        text,
  url             text,
  image_url       text,
  current_price   numeric,
  original_price  numeric,
  discount_pct    numeric,
  in_stock        boolean,
  pack_qty_base   numeric,
  base_unit       text,
  pack_label      text,
  unit_price      numeric,
  last_scraped_at timestamptz,
  relevance       real
)
language sql
stable
as $$
  with params as (
    select lower(unaccent(trim(q))) as qq
  ),
  tokens as (
    select unnest(string_to_array((select qq from params), ' ')) as tok
  )
  select
    p.id,
    s.slug,
    s.name,
    p.name,
    p.brand,
    p.category,
    p.url,
    p.image_url,
    p.current_price,
    p.original_price,
    p.discount_pct,
    p.in_stock,
    p.pack_qty_base,
    p.base_unit,
    p.pack_label,
    p.unit_price,
    p.last_scraped_at,
    (
      similarity(p.search_text, (select qq from params))
      + 0.35 * (
          select coalesce(avg((p.search_text ilike '%' || t.tok || '%')::int), 0)
          from tokens t where length(t.tok) > 1
        )
    )::real as relevance
  from public.products p
  join public.stores s on s.id = p.store_id
  where p.in_stock
    and (want_unit is null or p.base_unit = want_unit)
    and (
      p.search_text % (select qq from params)
      or not exists (
        select 1 from tokens t
        where length(t.tok) > 1 and p.search_text not ilike '%' || t.tok || '%'
      )
    )
  order by relevance desc, p.unit_price asc nulls last, p.current_price asc
  limit greatest(1, least(max_results, 200));
$$;

-- 7) Row Level Security --------------------------------------------------
-- Public (anon) users may READ catalog data only. Writes happen only with
-- the service_role key (scraper), which bypasses RLS.
alter table public.stores        enable row level security;
alter table public.products      enable row level security;
alter table public.price_history enable row level security;
alter table public.scrape_runs   enable row level security;

drop policy if exists "public read stores"   on public.stores;
drop policy if exists "public read products" on public.products;
drop policy if exists "public read history"  on public.price_history;

create policy "public read stores"   on public.stores        for select using (true);
create policy "public read products" on public.products      for select using (true);
create policy "public read history"  on public.price_history for select using (true);
-- scrape_runs: no public policy => private to service_role.

grant usage on schema public to anon, authenticated;
grant select on public.stores, public.products, public.price_history to anon, authenticated;
grant execute on function public.search_products(text, integer, text) to anon, authenticated;

-- 8) Handy views ---------------------------------------------------------
create or replace view public.v_latest_scrape as
select s.slug, s.name,
       max(p.last_scraped_at) as last_scraped_at,
       count(*) filter (where p.in_stock) as in_stock_products,
       count(*) as total_products
from public.stores s
left join public.products p on p.store_id = s.id
group by s.slug, s.name;

grant select on public.v_latest_scrape to anon, authenticated;

-- =====================================================================
-- Done. Sanity check:
--   select * from public.stores;
--   select * from public.search_products('milk 1 litre');
-- =====================================================================
