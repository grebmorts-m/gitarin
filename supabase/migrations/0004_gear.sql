-- Gear: each user's equipment and combos, kept as one JSON document per user.
-- Run once in the Supabase SQL editor (or with `supabase db push`).

create table public.gear_libraries (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 500000),
  updated_at timestamptz not null default now()
);

alter table public.gear_libraries enable row level security;

create policy "Users can read their own gear"
  on public.gear_libraries for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own gear"
  on public.gear_libraries for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can change their own gear"
  on public.gear_libraries for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own gear"
  on public.gear_libraries for delete
  to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.gear_libraries to authenticated;
