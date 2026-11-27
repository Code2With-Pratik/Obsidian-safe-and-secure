-- Apply after APPLY_PENDING.sql and the earlier privacy migrations.
CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated;

-- A non-recursive membership check. The caller can ask only about themselves.
CREATE OR REPLACE FUNCTION private.chat_role(target uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT role FROM public.chat_members
  WHERE chat_id = target AND user_id = (SELECT auth.uid());
$$;
REVOKE ALL ON FUNCTION private.chat_role(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.chat_role(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.chat_send_allowed(target uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND private.chat_role(target) IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.chats c
      JOIN public.chat_members cm ON cm.chat_id = c.id
      JOIN public.blocked_users b
        ON (b.blocker_id = (SELECT auth.uid()) AND b.blocked_id = cm.user_id)
        OR (b.blocked_id = (SELECT auth.uid()) AND b.blocker_id = cm.user_id)
      WHERE c.id = target AND c.type IN ('dm', 'secret')
    );
$$;
REVOKE ALL ON FUNCTION private.chat_send_allowed(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.chat_send_allowed(uuid) TO authenticated;

DROP POLICY IF EXISTS "Chat members viewable by everyone" ON public.chat_members;
DROP POLICY IF EXISTS "Chat members viewable by members" ON public.chat_members;
CREATE POLICY chat_members_select_shared ON public.chat_members
  FOR SELECT TO authenticated USING (private.chat_role(chat_id) IS NOT NULL);

-- Self-service read cursors and preferences must not alter membership keys or roles.
REVOKE UPDATE ON public.chat_members FROM PUBLIC, anon, authenticated;
GRANT UPDATE (pinned, muted, favorite, last_read_at) ON public.chat_members TO authenticated;

DROP POLICY IF EXISTS "Chats viewable by members or creator" ON public.chats;
DROP POLICY IF EXISTS "Chats viewable by members" ON public.chats;
CREATE POLICY chats_select_shared ON public.chats
  FOR SELECT TO authenticated USING (
    created_by = (SELECT auth.uid()) OR private.chat_role(id) IS NOT NULL
  );

DROP POLICY IF EXISTS chats_delete_by_members ON public.chats;
CREATE POLICY chats_delete_by_members ON public.chats FOR DELETE TO authenticated
  USING (private.chat_role(id) = 'owner' OR (
    type IN ('dm', 'secret') AND private.chat_role(id) IS NOT NULL
  ));

DROP POLICY IF EXISTS "Users can add members to chats they created" ON public.chat_members;
CREATE POLICY chat_members_invite ON public.chat_members FOR INSERT TO authenticated
  WITH CHECK (
    (role = 'member' AND private.chat_role(chat_id) IN ('owner', 'admin'))
    OR EXISTS (
      SELECT 1 FROM public.chats c
      WHERE c.id = chat_id AND c.created_by = (SELECT auth.uid())
        AND ((role = 'member' AND user_id <> (SELECT auth.uid()))
          OR (role = 'owner' AND user_id = (SELECT auth.uid())))
    )
  );

CREATE POLICY chat_members_remove_member ON public.chat_members FOR DELETE TO authenticated
  USING (role = 'member' AND private.chat_role(chat_id) IN ('owner', 'admin'));

CREATE OR REPLACE FUNCTION private.protect_chat_identity()
RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF ROW(NEW.id, NEW.created_at, NEW.created_by, NEW.type)
        IS DISTINCT FROM ROW(OLD.id, OLD.created_at, OLD.created_by, OLD.type) THEN
      RAISE EXCEPTION 'Chat identity is immutable' USING ERRCODE = '42501';
    END IF;
    IF ROW(NEW.name, NEW.avatar, NEW.banner, NEW.description, NEW.metadata)
        IS DISTINCT FROM ROW(OLD.name, OLD.avatar, OLD.banner, OLD.description, OLD.metadata)
        AND private.chat_role(OLD.id) NOT IN ('owner', 'admin') THEN
      RAISE EXCEPTION 'Chat management requires an administrator' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER protect_chat_identity BEFORE UPDATE ON public.chats
  FOR EACH ROW EXECUTE FUNCTION private.protect_chat_identity();

DROP POLICY IF EXISTS "Messages viewable by members" ON public.messages;
CREATE POLICY messages_select_visible ON public.messages FOR SELECT TO authenticated
  USING (private.chat_role(chat_id) IS NOT NULL AND (
    author_id = (SELECT auth.uid()) OR
    (status IS DISTINCT FROM 'scheduled' AND schedule_at IS NULL)
  ));

CREATE OR REPLACE FUNCTION private.message_reply_visible(target uuid, parent uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT private.chat_role(target) IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.messages m WHERE m.id = parent AND m.chat_id = target
      AND (m.author_id = (SELECT auth.uid()) OR
        (m.status IS DISTINCT FROM 'scheduled' AND m.schedule_at IS NULL))
  );
$$;
REVOKE ALL ON FUNCTION private.message_reply_visible(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.message_reply_visible(uuid, uuid) TO authenticated;

DROP POLICY IF EXISTS "Users can insert messages to chats they are in" ON public.messages;
CREATE POLICY messages_insert_as_author ON public.messages FOR INSERT TO authenticated
  WITH CHECK (
    author_id = (SELECT auth.uid()) AND private.chat_send_allowed(chat_id)
    AND ((status = 'sent' AND schedule_at IS NULL) OR
         (status = 'scheduled' AND schedule_at > now()))
    AND (reply_to IS NULL OR private.message_reply_visible(chat_id, reply_to))
  );

CREATE OR REPLACE FUNCTION private.protect_message_update()
RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF ROW(NEW.id, NEW.chat_id, NEW.author_id, NEW.kind, NEW.created_at, NEW.client_id, NEW.reply_to, NEW.schedule_at)
      IS DISTINCT FROM
     ROW(OLD.id, OLD.chat_id, OLD.author_id, OLD.kind, OLD.created_at, OLD.client_id, OLD.reply_to, OLD.schedule_at)
    OR (NEW.payload IS DISTINCT FROM OLD.payload AND OLD.kind = 'poll')
    OR (OLD.author_id IS DISTINCT FROM (SELECT auth.uid())
        AND ROW(NEW.content, NEW.payload, NEW.updated_at)
          IS DISTINCT FROM ROW(OLD.content, OLD.payload, OLD.updated_at)) THEN
    RAISE EXCEPTION 'Message fields cannot be updated by this user' USING ERRCODE = '42501';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND (
    OLD.author_id = (SELECT auth.uid()) OR OLD.schedule_at IS NOT NULL OR
    NOT (
      (OLD.status = 'sent' AND NEW.status = 'delivered') OR
      (OLD.status IN ('sent', 'delivered') AND NEW.status = 'read' AND EXISTS (
        SELECT 1 FROM public.user_privacy_settings
        WHERE user_id = (SELECT auth.uid()) AND read_receipts
      ))
    )
  ) THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER protect_message_update BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION private.protect_message_update();

-- Serialize updates to the existing JSON poll, preserving old votes and option labels.
CREATE OR REPLACE FUNCTION public.toggle_message_poll_vote(target uuid, option_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  voter uuid := auth.uid();
  message public.messages%ROWTYPE;
  poll jsonb;
  options jsonb;
  selected boolean;
  multiple boolean;
BEGIN
  SELECT * INTO message FROM public.messages m
  WHERE m.id = target AND m.kind = 'poll'
    AND (m.author_id = voter OR (m.schedule_at IS NULL AND m.status IS DISTINCT FROM 'scheduled'))
    AND private.chat_send_allowed(m.chat_id)
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Poll unavailable' USING ERRCODE = '42501';
  END IF;

  poll := message.payload -> 'poll';
  IF jsonb_typeof(poll -> 'options') IS DISTINCT FROM 'array' OR option_id IS NULL THEN
    RAISE EXCEPTION 'Invalid poll option' USING ERRCODE = '22023';
  END IF;
  SELECT coalesce((entry -> 'voters') ? voter::text, false) INTO selected
    FROM jsonb_array_elements(poll -> 'options') entry WHERE entry ->> 'id' = option_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid poll option' USING ERRCODE = '22023';
  END IF;
  multiple := coalesce(poll -> 'multi' = 'true'::jsonb, false);

  SELECT jsonb_agg(CASE
    WHEN entry ->> 'id' = option_id THEN
      jsonb_set(entry, '{voters}', CASE WHEN selected
        THEN voters - voter::text ELSE voters || to_jsonb(voter::text) END)
    WHEN NOT multiple THEN jsonb_set(entry, '{voters}', voters - voter::text)
    ELSE entry END ORDER BY position)
  INTO options
  FROM jsonb_array_elements(poll -> 'options') WITH ORDINALITY AS items(entry, position)
  CROSS JOIN LATERAL (SELECT CASE WHEN jsonb_typeof(entry -> 'voters') = 'array'
    THEN entry -> 'voters' ELSE '[]'::jsonb END AS voters) AS current_votes;

  poll := jsonb_set(poll, '{options}', options);
  UPDATE public.messages SET payload = jsonb_set(message.payload, '{poll}', poll) WHERE id = target;
  RETURN poll;
END;
$$;
REVOKE ALL ON FUNCTION public.toggle_message_poll_vote(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toggle_message_poll_vote(uuid, text) TO authenticated;

-- Drop unrestricted profile access through the obsolete legacy RPC.
REVOKE EXECUTE ON FUNCTION public.get_other_member_profile(uuid) FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.find_dm_between_users(user1_id uuid, user2_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT c.id FROM public.chats c
  JOIN public.chat_members cm ON c.id = cm.chat_id
  WHERE user1_id = (SELECT auth.uid()) AND user1_id <> user2_id
    AND c.type = 'dm' AND cm.user_id = user2_id AND private.chat_role(c.id) IS NOT NULL
  ORDER BY c.created_at, c.id LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.find_dm_between_users(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_dm_between_users(uuid, uuid) TO authenticated;

DROP POLICY IF EXISTS "Users can toggle reactions" ON public.message_reactions;
CREATE POLICY reactions_insert_visible ON public.message_reactions FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND EXISTS (
    SELECT 1 FROM public.messages WHERE id = message_id AND private.chat_send_allowed(chat_id)
  ));
CREATE POLICY reactions_delete_own ON public.message_reactions FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users can vote in polls" ON public.poll_votes;

-- Keep previews and metadata behind the same lifetime and block checks as the slide.
DROP POLICY IF EXISTS "Stories viewable by everyone" ON public.stories;
DROP POLICY IF EXISTS "Users can manage their own stories" ON public.stories;
CREATE POLICY stories_select_visible ON public.stories FOR SELECT TO authenticated
  USING (expires_at > now() AND NOT EXISTS (
    SELECT 1 FROM public.blocked_users b
    WHERE (b.blocker_id = stories.author_id AND b.blocked_id = (SELECT auth.uid()))
      OR (b.blocked_id = stories.author_id AND b.blocker_id = (SELECT auth.uid()))
  ));
CREATE POLICY stories_insert_own ON public.stories FOR INSERT TO authenticated
  WITH CHECK (author_id = (SELECT auth.uid()));
CREATE POLICY stories_delete_own ON public.stories FOR DELETE TO authenticated
  USING (author_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS story_views_select_all ON public.story_views;
CREATE POLICY story_views_select_visible ON public.story_views FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stories s WHERE s.id = story_views.story_id));
DROP POLICY IF EXISTS story_views_insert_own ON public.story_views;
CREATE POLICY story_views_insert_own ON public.story_views FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND EXISTS (
    SELECT 1 FROM public.stories s WHERE s.id = story_views.story_id
  ));
DROP POLICY IF EXISTS story_likes_select_all ON public.story_likes;
DROP POLICY IF EXISTS story_likes_modify_own ON public.story_likes;
CREATE POLICY story_likes_select_visible ON public.story_likes FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stories s WHERE s.id = story_likes.story_id));
CREATE POLICY story_likes_insert_visible ON public.story_likes FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND EXISTS (
    SELECT 1 FROM public.stories s WHERE s.id = story_likes.story_id
  ));
CREATE POLICY story_likes_delete_own ON public.story_likes FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));
