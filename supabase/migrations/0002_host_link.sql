-- The host's private link has no room code in it: the server looks up which show is on a TV right now.
create function public.show_live(p_secret text, p_ms bigint) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from show.secret where hash = encode(sha256(convert_to(p_secret, 'utf8')), 'hex')) then raise exception 'no'; end if;
  return coalesce((select jsonb_agg(t.code order by t.guests desc, t.created_at desc) from (
    select r.code, r.created_at, (select count(*) from show.players p where p.room = r.code and not p.removed and not coalesce((p.data->>'bot')::boolean, false)) as guests
    from show.rooms r where r.tv_seen > show.ms() - p_ms) t), '[]');
end $$;
revoke all on function public.show_live(text, bigint) from public;
