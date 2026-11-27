-- Deploy the compatible media reader first. Existing object names and rows
-- stay in place. Only references with verifiable ownership are backfilled.
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('chat-attachments', 'chat-attachments', false, 52428800)
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit;

CREATE TABLE private.chat_media_links (
  source_type text NOT NULL CHECK (source_type IN ('messages', 'stories', 'chats')),
  source_id uuid NOT NULL,
  object_name text NOT NULL,
  PRIMARY KEY (source_type, source_id, object_name)
);
CREATE INDEX chat_media_links_object_idx ON private.chat_media_links (object_name);

CREATE OR REPLACE FUNCTION private.chat_media_linked(target text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM private.chat_media_links
    WHERE object_name = target AND split_part(target, '/', 1) = (SELECT auth.uid())::text
  );
$$;
REVOKE ALL ON FUNCTION private.chat_media_linked(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.chat_media_linked(text) TO authenticated;

CREATE OR REPLACE FUNCTION private.chat_media_paths(source_type text, row_data jsonb)
RETURNS SETOF text LANGUAGE sql IMMUTABLE SET search_path = ''
AS $$
  SELECT DISTINCT path
  FROM (
    SELECT coalesce(
      substring(url FROM '^/api/chat-media[?]object=([A-Za-z0-9_./-]+)$'),
      substring(url FROM '^https?://[^/]+/storage/v1/object/public/chat-attachments/([A-Za-z0-9_./-]+)(?:[?#]|$)')
    ) AS path
    FROM (
      SELECT value #>> '{}' AS url FROM jsonb_path_query(row_data, '$.payload.media[*].url') value WHERE source_type = 'messages'
      UNION ALL SELECT row_data #>> '{payload,voice,url}' WHERE source_type = 'messages'
      UNION ALL SELECT row_data #>> '{payload,audio,url}' WHERE source_type = 'messages'
      UNION ALL SELECT row_data #>> '{payload,file,url}' WHERE source_type = 'messages'
      UNION ALL SELECT row_data ->> 'content_url' WHERE source_type = 'stories'
      UNION ALL SELECT row_data #>> '{metadata,music,cover}' WHERE source_type = 'stories'
      UNION ALL SELECT value #>> '{}' FROM jsonb_path_query(row_data, '$.metadata.overlays[*].src') value WHERE source_type = 'stories'
      UNION ALL SELECT row_data ->> 'avatar' WHERE source_type = 'chats'
      UNION ALL SELECT row_data ->> 'banner' WHERE source_type = 'chats'
    ) AS references_to_check
  ) AS normalized
  WHERE path ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,160}$';
$$;
REVOKE ALL ON FUNCTION private.chat_media_paths(text, jsonb) FROM PUBLIC;

INSERT INTO private.chat_media_links (source_type, source_id, object_name)
SELECT legacy.source_type, legacy.id, path.name
FROM (
  SELECT 'messages' AS source_type, m.id, m.author_id AS uploader, to_jsonb(m) AS row_data FROM public.messages m
  UNION ALL SELECT 'stories', s.id, s.author_id, to_jsonb(s) FROM public.stories s
  UNION ALL SELECT 'chats', c.id, c.created_by, to_jsonb(c) FROM public.chats c
) legacy
CROSS JOIN LATERAL private.chat_media_paths(legacy.source_type, legacy.row_data) path(name)
JOIN storage.objects o ON o.bucket_id = 'chat-attachments'
  AND o.name = path.name AND o.owner_id = legacy.uploader::text
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION private.chat_media_visible(target text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM private.chat_media_links link JOIN public.messages m ON m.id = link.source_id
      WHERE link.object_name = target AND link.source_type = 'messages'
        AND private.chat_role(m.chat_id) IS NOT NULL
        AND (m.author_id = (SELECT auth.uid()) OR (m.schedule_at IS NULL AND m.status IS DISTINCT FROM 'scheduled'))
    ) OR EXISTS (
      SELECT 1 FROM private.chat_media_links link JOIN public.stories s ON s.id = link.source_id
      WHERE link.object_name = target AND link.source_type = 'stories' AND s.expires_at > now()
        AND NOT EXISTS (
          SELECT 1 FROM public.blocked_users b
          WHERE (b.blocker_id = s.author_id AND b.blocked_id = (SELECT auth.uid()))
            OR (b.blocked_id = s.author_id AND b.blocker_id = (SELECT auth.uid()))
        )
    ) OR EXISTS (
      SELECT 1 FROM private.chat_media_links link JOIN public.chats c ON c.id = link.source_id
      WHERE link.object_name = target AND link.source_type = 'chats'
        AND (c.created_by = (SELECT auth.uid()) OR private.chat_role(c.id) IS NOT NULL)
    )
  );
$$;
REVOKE ALL ON FUNCTION private.chat_media_visible(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.chat_media_visible(text) TO authenticated;

CREATE OR REPLACE FUNCTION private.sync_chat_media_links()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  actor uuid := auth.uid();
  previous_paths text[] := '{}';
  current_paths text[];
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM private.chat_media_links WHERE source_type = TG_TABLE_NAME AND source_id = OLD.id;
    RETURN OLD;
  END IF;

  SELECT ARRAY(SELECT private.chat_media_paths(TG_TABLE_NAME, to_jsonb(NEW))) INTO current_paths;
  IF TG_OP = 'UPDATE' THEN
    SELECT ARRAY(SELECT private.chat_media_paths(TG_TABLE_NAME, to_jsonb(OLD))) INTO previous_paths;
    IF current_paths @> previous_paths AND previous_paths @> current_paths THEN RETURN NEW; END IF;
  END IF;

  -- Create grants only when the actor already owns or can read the object.
  -- A forwarded object keeps its new grant even when the original is removed.
  INSERT INTO private.chat_media_links (source_type, source_id, object_name)
  SELECT TG_TABLE_NAME, NEW.id, object_name
  FROM unnest(current_paths) AS paths(object_name)
  WHERE NOT (object_name = ANY(previous_paths)) AND EXISTS (
    SELECT 1 FROM storage.objects o
    WHERE o.bucket_id = 'chat-attachments' AND o.name = object_name
      AND (o.owner_id = actor::text OR (TG_TABLE_NAME = 'messages' AND private.chat_media_visible(o.name)))
  )
  ON CONFLICT DO NOTHING;

  DELETE FROM private.chat_media_links
  WHERE source_type = TG_TABLE_NAME AND source_id = NEW.id AND NOT (object_name = ANY(current_paths));
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.sync_chat_media_links() FROM PUBLIC;

CREATE TRIGGER sync_message_media AFTER INSERT OR UPDATE OF payload OR DELETE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION private.sync_chat_media_links();
CREATE TRIGGER sync_story_media AFTER INSERT OR UPDATE OF content_url, metadata OR DELETE ON public.stories
  FOR EACH ROW EXECUTE FUNCTION private.sync_chat_media_links();
CREATE TRIGGER sync_chat_media AFTER INSERT OR UPDATE OF avatar, banner OR DELETE ON public.chats
  FOR EACH ROW EXECUTE FUNCTION private.sync_chat_media_links();

DROP POLICY IF EXISTS chat_attachments_read ON storage.objects;
DROP POLICY IF EXISTS chat_attachments_upload ON storage.objects;
DROP POLICY IF EXISTS chat_attachments_update ON storage.objects;
DROP POLICY IF EXISTS chat_attachments_delete ON storage.objects;
CREATE POLICY chat_attachments_read_private ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'chat-attachments' AND (
    owner_id = (SELECT auth.uid())::text OR private.chat_media_visible(name)
  ));
CREATE POLICY chat_attachments_upload_own ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'chat-attachments'
    AND owner_id = (SELECT auth.uid())::text
    AND split_part(name, '/', 1) = (SELECT auth.uid())::text
    AND name ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,160}$'
    AND lower(coalesce(metadata ->> 'mimetype', '')) NOT IN (
      'text/html', 'application/xhtml+xml', 'image/svg+xml', 'text/javascript', 'application/javascript'
    )
  );
CREATE POLICY chat_attachments_delete_orphans ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'chat-attachments' AND owner_id = (SELECT auth.uid())::text
    AND NOT private.chat_media_linked(name));
