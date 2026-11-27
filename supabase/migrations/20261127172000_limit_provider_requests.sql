CREATE TABLE private.provider_usage (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scope text NOT NULL,
  minute_started timestamptz NOT NULL,
  day_started timestamptz NOT NULL,
  minute_count integer NOT NULL,
  day_count integer NOT NULL,
  PRIMARY KEY (user_id, scope)
);

CREATE OR REPLACE FUNCTION public.consume_provider_quota(request_scope text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  actor uuid := auth.uid();
  minute_start timestamptz := date_trunc('minute', now(), 'UTC');
  day_start timestamptz := date_trunc('day', now(), 'UTC');
  minute_limit int;
  day_limit int;
BEGIN
  SELECT limits.per_minute, limits.per_day INTO minute_limit, day_limit
  FROM (VALUES ('ai-chat', 12, 240), ('ai-voice', 8, 120), ('link-preview', 40, 600))
    AS limits(scope, per_minute, per_day)
  WHERE limits.scope = request_scope;
  IF actor IS NULL OR minute_limit IS NULL THEN RETURN false; END IF;

  INSERT INTO private.provider_usage AS usage (user_id, scope, minute_started, day_started, minute_count, day_count)
  VALUES (actor, request_scope, minute_start, day_start, 1, 1)
  ON CONFLICT (user_id, scope) DO UPDATE SET
    minute_started = minute_start,
    day_started = day_start,
    minute_count = CASE WHEN usage.minute_started = minute_start THEN usage.minute_count + 1 ELSE 1 END,
    day_count = CASE WHEN usage.day_started = day_start THEN usage.day_count + 1 ELSE 1 END
  WHERE (usage.minute_started < minute_start OR usage.minute_count < minute_limit)
    AND (usage.day_started < day_start OR usage.day_count < day_limit);
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_provider_quota(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_provider_quota(text) TO authenticated;
