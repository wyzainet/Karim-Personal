-- run once on Supabase, after the migration (these roles don't exist in the local test database)
grant execute on function public.show_rpc(text, text, jsonb) to anon;
grant execute on function public.show_live(text, bigint) to anon;
