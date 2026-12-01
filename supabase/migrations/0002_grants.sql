-- Newer Supabase projects don't give the API roles access to new tables
-- automatically. Logged-in users get exactly what the row-level security
-- policies in 0001 allow; anonymous visitors get nothing.

grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.songs to authenticated;
