-- KrishiWindow AI 2.0 Initial Schema
-- Districts: dhule, jalgaon, nashik
-- Crops: cotton, banana, onion

create extension if not exists "pgcrypto";

create table if not exists public.farms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  district text not null check (district in ('dhule', 'jalgaon', 'nashik')),
  taluka text not null,
  crop_id text not null check (crop_id in ('cotton', 'banana', 'onion')),
  sowing_date date,
  area_input_value numeric(10, 4) not null check (area_input_value > 0),
  area_input_unit text not null check (area_input_unit in ('acre', 'hectare', 'guntha', 'bigha')),
  area_acres numeric(10, 4) not null check (area_acres > 0),
  area_hectares numeric(10, 4) not null check (area_hectares > 0),
  latitude double precision not null,
  longitude double precision not null,
  location_source text not null check (location_source in ('gps', 'manual')),
  village_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.farm_diary_logs (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  log_date date not null default current_date,
  category text not null check (category in ('seed', 'fertilizer', 'pesticide', 'labor', 'irrigation', 'harvest')),
  item_name text not null,
  cost_inr numeric(12, 2) not null default 0 check (cost_inr >= 0),
  revenue_inr numeric(12, 2) not null default 0 check (revenue_inr >= 0),
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.scraped_cache (
  id uuid primary key default gen_random_uuid(),
  cache_key text unique not null,
  category text not null check (category in ('mandi', 'input_price', 'scheme', 'weather')),
  payload jsonb not null,
  source_url text not null,
  fetched_at timestamptz not null default now(),
  expires_at timestamptz not null,
  is_valid boolean not null default true
);

create table if not exists public.mandi_history (
  id uuid primary key default gen_random_uuid(),
  district text not null check (district in ('dhule', 'jalgaon', 'nashik')),
  crop_id text not null check (crop_id in ('cotton', 'banana', 'onion')),
  mandi_name text not null,
  month smallint not null check (month between 1 and 12),
  avg_modal_price_inr numeric(10, 2) not null check (avg_modal_price_inr > 0),
  source text not null
);

create table if not exists public.schemes (
  id text primary key,
  name text not null,
  level text not null check (level in ('central', 'state')),
  districts text[] not null default '{}',
  crops text[] not null default '{}',
  deadline date,
  summary_mr text not null,
  summary_hi text not null,
  summary_en text not null,
  source_url text not null
);
