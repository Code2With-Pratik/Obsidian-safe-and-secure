-- Existing deployments may have created these tables through APPLY_PENDING.sql.
create table if not exists public.ghost_rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  topic text,
  pin text,
  is_locked boolean not null default false,
  capacity integer not null default 40,
  aura text,
  hot boolean default false,
  host_id uuid references auth.users(id) on delete set null,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.ghost_room_members (
  room_id uuid not null references public.ghost_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  ghost_handle text not null,
  ghost_hue integer not null default 200,
  ghost_seed text not null default '',
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.ghost_room_join_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  started_at timestamptz not null,
  attempts integer not null
);

alter table public.ghost_rooms enable row level security;
alter table public.ghost_room_members enable row level security;
alter table public.ghost_room_join_limits enable row level security;

revoke all on public.ghost_rooms, public.ghost_room_members, public.ghost_room_join_limits
  from public, anon, authenticated;
drop policy if exists ghost_room_members_select_all on public.ghost_room_members;
drop policy if exists ghost_room_members_insert_self on public.ghost_room_members;
drop policy if exists ghost_room_members_delete_self on public.ghost_room_members;
drop policy if exists ghost_room_members_select_self on public.ghost_room_members;
create policy ghost_room_members_select_self on public.ghost_room_members
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.ghost_room_members to authenticated;

create or replace view public.ghost_room_cards with (security_barrier = true) as
select r.id, r.name, r.topic, r.is_locked, r.capacity, r.aura, r.hot, r.expires_at, r.created_at,
       case when r.host_id = (select auth.uid()) then r.pin end as pin,
       (select count(*)::integer from public.ghost_room_members m where m.room_id = r.id) as member_count
from public.ghost_rooms r
where r.expires_at is null or r.expires_at > now();

revoke all on public.ghost_room_cards from public, anon, authenticated;
grant select on public.ghost_room_cards to authenticated;

-- Called only by the room RPCs with a verified room and user.
create or replace function public.create_ghost_membership(_room_id uuid, _user_id uuid)
returns jsonb
language sql
set search_path = ''
as $$
  insert into public.ghost_room_members
    (room_id, user_id, ghost_handle, ghost_hue, ghost_seed)
  values (
    _room_id, _user_id, 'Whisper#' || substring(replace(gen_random_uuid()::text, '-', ''), 1, 12),
    floor(random() * 360)::integer, substring(gen_random_uuid()::text, 1, 8)
  )
  returning jsonb_build_object('ghost_handle', ghost_handle, 'ghost_hue', ghost_hue, 'ghost_seed', ghost_seed);
$$;

revoke execute on function public.create_ghost_membership(uuid, uuid) from public, anon, authenticated;

create or replace function public.create_ghost_room(
  _name text, _topic text, _locked boolean, _pin text, _capacity integer, _hours numeric
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  new_room_id uuid;
  room_card jsonb;
  membership jsonb;
  gradients text[] := array[
    'linear-gradient(135deg,#8B5CF6,#EC4899)', 'linear-gradient(135deg,#06B6D4,#3B82F6)',
    'linear-gradient(135deg,#59A695,#0D9488)', 'linear-gradient(135deg,#F59E0B,#EF4444)',
    'linear-gradient(135deg,#A855F7,#22D3EE)', 'linear-gradient(135deg,#F472B6,#A78BFA)'
  ];
begin
  if caller is null or auth.jwt()->>'is_anonymous' = 'true' then
    return jsonb_build_object('error', 'Not authenticated', 'status', 401);
  end if;
  if _locked is null or _capacity is null or _hours is null
    or _capacity not between 5 and 200 or _hours not between 0 and 72
    or length(_name) > 120 or length(_topic) > 500
    or (_locked and (_pin is null or _pin !~ '^[0-9]{4,6}$')) then
    return jsonb_build_object('error', 'Invalid room details', 'status', 400);
  end if;
  insert into public.ghost_rooms (name, topic, pin, is_locked, capacity, aura, host_id, expires_at)
  values (
    coalesce(nullif(btrim(_name), ''), 'Untitled ghost room'), nullif(btrim(_topic), ''),
    case when _locked then _pin end, _locked, _capacity,
    gradients[(abs(hashtext(coalesce(_name, '') || caller::text)::bigint) % 6 + 1)::integer],
    caller, case when _hours > 0 then now() + make_interval(secs => _hours::double precision * 3600) end
  ) returning id into new_room_id;
  membership := public.create_ghost_membership(new_room_id, caller);
  select to_jsonb(card) into room_card from public.ghost_room_cards card where card.id = new_room_id;
  return jsonb_build_object('room', room_card, 'membership', membership);
end;
$$;

create or replace function public.join_ghost_room(_room_id uuid, _pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  room_record public.ghost_rooms%rowtype;
  room_card jsonb;
  membership jsonb;
  attempts integer;
begin
  if caller is null or auth.jwt()->>'is_anonymous' = 'true' then
    return jsonb_build_object('error', 'Not authenticated', 'status', 401);
  end if;
  if _room_id is null or _pin is not null then
    if _pin is null or _pin !~ '^[0-9]{4,6}$' then
      return jsonb_build_object('error', 'Wrong PIN', 'status', 403);
    end if;
    insert into public.ghost_room_join_limits as limits (user_id, started_at, attempts)
    values (caller, now(), 1)
    on conflict (user_id) do update
      set attempts = case when limits.started_at <= now() - interval '15 minutes' then 1
                          else least(limits.attempts + 1, 9) end,
          started_at = case when limits.started_at <= now() - interval '15 minutes' then now()
                           else limits.started_at end
    returning limits.attempts into attempts;
    if attempts > 8 then
      return jsonb_build_object('error', 'Too many PIN attempts. Try again in 15 minutes.', 'status', 429);
    end if;
  end if;

  if _room_id is null then
    select * into room_record from public.ghost_rooms
    where is_locked and pin = _pin and (expires_at is null or expires_at > now())
    order by created_at desc, id limit 1 for update;
  else
    select * into room_record from public.ghost_rooms where id = _room_id for update;
  end if;

  if not found then
    return case when _room_id is null then jsonb_build_object('error', 'Wrong PIN', 'status', 403)
           else jsonb_build_object('error', 'Room not found', 'status', 404) end;
  end if;
  if room_record.expires_at <= now() then
    return jsonb_build_object('error', 'Room closed', 'status', 410);
  end if;
  if room_record.is_locked and (room_record.pin is null or room_record.pin is distinct from _pin) then
    return jsonb_build_object('error', 'Wrong PIN', 'status', 403);
  end if;

  select jsonb_build_object('ghost_handle', ghost_handle, 'ghost_hue', ghost_hue, 'ghost_seed', ghost_seed)
    into membership from public.ghost_room_members where room_id = room_record.id and user_id = caller;
  if membership is null then
    if (select count(*) from public.ghost_room_members where room_id = room_record.id) >= room_record.capacity then
      return jsonb_build_object('error', 'Room is full', 'status', 409);
    end if;
    membership := public.create_ghost_membership(room_record.id, caller);
  end if;
  select to_jsonb(card) into room_card from public.ghost_room_cards card where card.id = room_record.id;
  return jsonb_build_object('room', room_card, 'membership', membership);
end;
$$;

create or replace function public.leave_ghost_room(_room_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null or auth.jwt()->>'is_anonymous' = 'true' then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  perform 1 from public.ghost_rooms where id = _room_id for update;
  delete from public.ghost_room_members where room_id = _room_id and user_id = caller;
  delete from public.ghost_rooms where id = _room_id and host_id = caller
    and not exists (select 1 from public.ghost_room_members where room_id = _room_id);
end;
$$;

revoke execute on function public.create_ghost_room(text,text,boolean,text,integer,numeric),
  public.join_ghost_room(uuid,text), public.leave_ghost_room(uuid) from public, anon, authenticated;
grant execute on function public.create_ghost_room(text,text,boolean,text,integer,numeric),
  public.join_ghost_room(uuid,text), public.leave_ghost_room(uuid) to authenticated;
