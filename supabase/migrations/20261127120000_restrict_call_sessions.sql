-- Chat members may read their chat history. A caller or explicit invitee
-- may also see the session if the invitation came from another chat.
create policy "call_sessions select by participant" on public.call_sessions
  for select to authenticated using (
    (select auth.uid()) = initiator_id or (select auth.uid()) = any(participants)
  );

drop policy if exists "call_sessions update by chat member" on public.call_sessions;
create policy "call_sessions update by participant" on public.call_sessions
  for update to authenticated
  using ((select auth.uid()) = initiator_id or (select auth.uid()) = any(participants))
  with check ((select auth.uid()) = initiator_id or (select auth.uid()) = any(participants));

-- Keep the session bound to its original chat, caller, and LiveKit room.
-- These fields also anchor the application's authorization checks.
create function public.keep_call_session_context()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
    or new.chat_id is distinct from old.chat_id
    or new.initiator_id is distinct from old.initiator_id
    or new.room_name is distinct from old.room_name then
    raise exception 'Call session identity cannot change' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger keep_call_session_context
  before update of id, chat_id, initiator_id, room_name on public.call_sessions
  for each row execute function public.keep_call_session_context();
