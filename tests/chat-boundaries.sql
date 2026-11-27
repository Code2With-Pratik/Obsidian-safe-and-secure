-- Run after migrations on an isolated Supabase-compatible PostgreSQL instance.
BEGIN;
INSERT INTO auth.users (id, raw_user_meta_data) VALUES
  ('11111111-1111-4111-8111-111111111111', '{"username":"fixture_sender"}'),
  ('22222222-2222-4222-8222-222222222222', '{"username":"fixture_member"}'),
  ('33333333-3333-4333-8333-333333333333', '{"username":"fixture_outsider"}');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
INSERT INTO public.chats (id, type, created_by)
VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'dm', auth.uid());
INSERT INTO public.chat_members (chat_id, user_id, role) VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', auth.uid(), 'owner'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222', 'member');

INSERT INTO storage.objects (bucket_id, name, owner_id, metadata)
VALUES ('chat-attachments', '11111111-1111-4111-8111-111111111111/fixture.png', auth.uid()::text, '{"mimetype":"image/png"}');
INSERT INTO public.messages (id, chat_id, author_id, kind, status, schedule_at, payload)
VALUES ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', auth.uid(),
  'image', 'scheduled', now() + interval '30 minutes',
  '{"media":[{"url":"/api/chat-media?object=11111111-1111-4111-8111-111111111111/fixture.png"}]}');
INSERT INTO public.messages (id, chat_id, author_id, kind, status, payload)
VALUES ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', auth.uid(),
  'poll', 'sent', '{"poll":{"options":[{"id":"a","label":"A"},{"id":"b","label":"B"}]}}');

SET LOCAL request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
DO $$
BEGIN
  IF (SELECT count(*) FROM public.chat_members WHERE chat_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') <> 2
  THEN RAISE EXCEPTION 'Shared memberships should be visible'; END IF;
  IF EXISTS (SELECT 1 FROM public.messages WHERE id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
  THEN RAISE EXCEPTION 'Scheduled message must remain sender-only'; END IF;
  IF EXISTS (SELECT 1 FROM storage.objects WHERE name = '11111111-1111-4111-8111-111111111111/fixture.png')
  THEN RAISE EXCEPTION 'Scheduled media must remain sender-only'; END IF;
  IF NOT ((public.toggle_message_poll_vote('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'a') #> '{options,0,voters}') ? auth.uid()::text)
  THEN RAISE EXCEPTION 'A member should be able to vote'; END IF;
END;
$$;

RESET ROLE;
UPDATE public.messages SET status = 'sent', schedule_at = NULL WHERE id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
SET LOCAL ROLE authenticated;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM storage.objects WHERE name = '11111111-1111-4111-8111-111111111111/fixture.png')
  THEN RAISE EXCEPTION 'Delivered media should be available to its chat members'; END IF;
END;
$$;

SET LOCAL request.jwt.claim.sub = '33333333-3333-4333-8333-333333333333';
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.chat_members WHERE chat_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
    OR EXISTS (SELECT 1 FROM public.messages WHERE id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
    OR EXISTS (SELECT 1 FROM storage.objects WHERE name = '11111111-1111-4111-8111-111111111111/fixture.png')
  THEN RAISE EXCEPTION 'Conversation and media must remain scoped to members'; END IF;
END;
$$;

ROLLBACK;
