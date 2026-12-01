-- Called by .github/workflows/keepalive.yml every few days so the free-tier
-- project isn't paused for inactivity. Returns only the server time; it reads
-- no tables. Anonymous visitors still get no table access (see 0002).

create or replace function public.keepalive() returns timestamptz
  language sql stable as $$ select now() $$;

grant usage on schema public to anon;
grant execute on function public.keepalive() to anon;
