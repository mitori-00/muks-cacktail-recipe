-- JJ Cocktail Recipe Memorizer — Supabase PostgreSQL Schema
-- Run this entire script in Supabase Dashboard > SQL Editor

-- 1. User progress table (per-user recipe memorization, etymology memorization, priority)
create table if not exists public.user_cocktail_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  cocktail_id text not null,
  recipe_memorized boolean not null default false,
  etymology_memorized boolean not null default false,
  priority text not null default 'none' check (priority in ('none', 'low', 'medium', 'high')),
  updated_at timestamptz not null default now(),
  primary key (user_id, cocktail_id)
);

-- 2. Helpful index for filtering by user & priority
create index if not exists idx_user_cocktail_progress_user_priority
  on public.user_cocktail_progress (user_id, priority);

-- 3. Automatic updated_at timestamp trigger
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_user_cocktail_progress_updated_at on public.user_cocktail_progress;
create trigger set_user_cocktail_progress_updated_at
  before update on public.user_cocktail_progress
  for each row
  execute function public.handle_updated_at();

-- 4. Row Level Security (RLS)
alter table public.user_cocktail_progress enable row level security;

drop policy if exists "Users can read own cocktail progress" on public.user_cocktail_progress;
create policy "Users can read own cocktail progress"
  on public.user_cocktail_progress
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own cocktail progress" on public.user_cocktail_progress;
create policy "Users can insert own cocktail progress"
  on public.user_cocktail_progress
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own cocktail progress" on public.user_cocktail_progress;
create policy "Users can update own cocktail progress"
  on public.user_cocktail_progress
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own cocktail progress" on public.user_cocktail_progress;
create policy "Users can delete own cocktail progress"
  on public.user_cocktail_progress
  for delete
  using (auth.uid() = user_id);
