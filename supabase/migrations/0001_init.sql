-- Gitarin schema: user profiles (usernames) and songs.
-- Run once in the Supabase SQL editor (or with `supabase db push`).

-- ---------------------------------------------------------------------------
-- Profiles: one row per user, holding the username they signed up with.
-- ---------------------------------------------------------------------------
create table public.profiles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  username   text not null unique
             check (username ~ '^[a-z0-9_.-]{3,30}$'),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Profiles are created by the trigger below, never directly by clients.

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, username)
  values (new.id, lower(new.raw_user_meta_data ->> 'username'));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Songs: the whole song is one JSON document; title and timestamps are
-- copied into columns for listing and sorting.
-- ---------------------------------------------------------------------------
create table public.songs (
  id         uuid primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text not null default '' check (char_length(title) <= 100),
  data       jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 500000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index songs_user_updated_idx on public.songs (user_id, updated_at desc);

alter table public.songs enable row level security;

create policy "Users can read their own songs"
  on public.songs for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own songs"
  on public.songs for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can change their own songs"
  on public.songs for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own songs"
  on public.songs for delete
  to authenticated
  using ((select auth.uid()) = user_id);
