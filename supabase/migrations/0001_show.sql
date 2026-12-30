-- The Countdown Show. Tables live in a private schema that the public API cannot see.
-- The only way in is show_rpc(), which needs a long random secret that only our server knows.
create schema if not exists show;
revoke all on schema show from public;

create table show.secret (hash text primary key);
create table show.rooms (
  code text primary key, state jsonb not null, v int not null default 1, phase_id text not null, accepting boolean not null, paused boolean not null,
  closes_at bigint, tv_seen bigint not null, created_at timestamptz not null default now()
);
create table show.players (
  room text not null references show.rooms(code) on delete cascade, id text not null, data jsonb not null, name_key text not null, team int, removed boolean not null default false,
  joined_at bigint not null, seen_at bigint not null, hidden boolean not null default false, primary key (room, id)
);
create unique index players_name on show.players (room, name_key) where not removed;
create table show.subs (
  room text not null references show.rooms(code) on delete cascade, phase_id text not null, player text not null, key text not null, value jsonb, at bigint not null,
  primary key (room, phase_id, player, key)
);
create table show.awards (
  room text not null references show.rooms(code) on delete cascade, key text not null, player text not null, game text not null, reason text not null, points int not null,
  at timestamptz not null default now(), primary key (room, key, player)
);
create table show.media (
  id text primary key, room text not null references show.rooms(code) on delete cascade, kind text not null, owner text not null, body text not null, meta jsonb not null default '{}', rev int not null default 0
);
create index media_room on show.media (room, kind);

create function show.ms() returns bigint language sql volatile as $$ select (extract(epoch from clock_timestamp()) * 1000)::bigint $$;

create function show.read(p_code text) returns jsonb language sql volatile as $$
  select jsonb_build_object(
    'state', r.state, 'v', r.v, 'now', show.ms(), 'tvSeen', r.tv_seen,
    'players', coalesce((select jsonb_agg(p.data || jsonb_build_object('id', p.id, 'team', p.team, 'removed', p.removed, 'joinedAt', p.joined_at, 'seenAt', p.seen_at, 'hidden', p.hidden) order by p.joined_at, p.id) from show.players p where p.room = r.code), '[]'),
    'subs', coalesce((select jsonb_agg(jsonb_build_object('player', s.player, 'key', s.key, 'value', s.value, 'at', s.at) order by s.at) from show.subs s where s.room = r.code and s.phase_id = r.phase_id), '[]'),
    'sums', coalesce((select jsonb_agg(t) from (select a.game, a.reason, a.player, count(*)::int as n, sum(a.points)::int as points from show.awards a where a.room = r.code group by 1, 2, 3) t), '[]')
  ) from show.rooms r where r.code = p_code
$$;

create function public.show_rpc(p_secret text, p_op text, a jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  r show.rooms; c text := a->>'code'; ok boolean; k text; x jsonb;
begin
  if not exists (select 1 from show.secret where hash = encode(sha256(convert_to(p_secret, 'utf8')), 'hex')) then raise exception 'no'; end if;

  case p_op
  when 'now' then return jsonb_build_object('now', show.ms());

  when 'create' then
    insert into show.rooms (code, state, phase_id, accepting, paused, closes_at, tv_seen)
    values (c, a->'state', a#>>'{state,phase,id}', (a#>>'{state,phase,accepting}')::boolean, a#>>'{state,phase,pausedAt}' is not null, (a#>>'{state,phase,closesAt}')::bigint, show.ms())
    on conflict do nothing;
    return jsonb_build_object('ok', found);

  when 'load' then return show.read(c);

  when 'close' then
    -- waits for answers that are being saved right now, then shuts the door
    update show.rooms set accepting = false where code = c and phase_id = a->>'phaseId';
    if not found then return null; end if;
    return show.read(c);

  when 'commit' then
    update show.rooms set state = a->'state', v = v + 1, phase_id = a#>>'{state,phase,id}', accepting = (a#>>'{state,phase,accepting}')::boolean,
      paused = a#>>'{state,phase,pausedAt}' is not null, closes_at = (a#>>'{state,phase,closesAt}')::bigint
      where code = c and v = (a->>'v')::int;
    if not found then return jsonb_build_object('ok', false); end if;
    insert into show.awards (room, key, player, game, reason, points)
      select c, t->>'key', t->>'player', t->>'game', t->>'reason', (t->>'points')::int from jsonb_array_elements(coalesce(a->'awards', '[]')) t
      on conflict do nothing;
    update show.players p set team = (e.value#>>'{}')::int from jsonb_each(coalesce(a->'teams', '{}')) e where p.room = c and p.id = e.key;
    return jsonb_build_object('ok', true);

  when 'submit' then
    select * into r from show.rooms where code = c for share;
    if not found or r.phase_id <> a->>'phaseId' then return '"moved"'; end if;
    if r.paused then return '"paused"'; end if;
    if not r.accepting or (r.closes_at is not null and show.ms() > r.closes_at) then return '"closed"'; end if;
    if a->>'mode' = 'last' then
      insert into show.subs values (c, a->>'phaseId', a->>'player', a->>'key', a->'value', (a->>'at')::bigint)
        on conflict (room, phase_id, player, key) do update set value = excluded.value, at = excluded.at;
    else
      insert into show.subs values (c, a->>'phaseId', a->>'player', a->>'key', a->'value', (a->>'at')::bigint) on conflict do nothing;
    end if;
    return '"ok"';

  when 'addPlayer' then
    x := a->'player';
    begin
      insert into show.players (room, id, data, name_key, team, joined_at, seen_at)
      values (c, x->>'id', x - array['id','team','removed','joinedAt','seenAt','hidden'], lower(x->>'name'), (x->>'team')::int, show.ms(), show.ms());
    exception when unique_violation then return '"name"';
    end;
    return '"ok"';

  when 'patchPlayer' then
    x := a->'patch';
    begin
      update show.players set data = data || (x - array['team','removed']), name_key = coalesce(lower(x->>'name'), name_key),
        team = case when x ? 'team' then (x->>'team')::int else team end, removed = coalesce((x->>'removed')::boolean, removed)
        where room = c and id = a->>'id';
    exception when unique_violation then return '"name"';
    end;
    return '"ok"';

  when 'seen' then
    if a->>'who' = 'tv' then update show.rooms set tv_seen = show.ms() where code = c;
    else update show.players set seen_at = show.ms(), hidden = (a->>'hidden')::boolean where room = c and id = a->>'who'; end if;
    return (select jsonb_build_object('now', show.ms(), 'v', v) from show.rooms where code = c);

  when 'putMedia' then
    insert into show.media (id, room, kind, owner, body, meta, rev)
      values (a->>'id', c, a->>'kind', a->>'owner', a->>'body', coalesce(a->'meta', '{}'), coalesce((a->>'rev')::int, 0))
      on conflict (id) do update set body = excluded.body, meta = excluded.meta, rev = excluded.rev where show.media.rev <= excluded.rev and show.media.room = excluded.room;
    return 'true';

  when 'getMedia' then return (select jsonb_build_object('id', m.id, 'kind', m.kind, 'owner', m.owner, 'body', m.body, 'meta', m.meta) from show.media m where m.id = a->>'id');
  when 'listMedia' then return (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'kind', m.kind, 'owner', m.owner, 'meta', m.meta)), '[]') from show.media m where m.room = c and m.kind in (select jsonb_array_elements_text(a->'kinds')));
  when 'dropMedia' then delete from show.media m where m.room = c and m.kind in (select jsonb_array_elements_text(a->'kinds')); return 'true';
  else raise exception 'unknown op';
  end case;
end $$;

revoke all on function public.show_rpc(text, text, jsonb) from public;
