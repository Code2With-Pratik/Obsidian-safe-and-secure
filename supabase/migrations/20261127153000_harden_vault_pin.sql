-- Restrict vault PIN hashes to the PIN RPCs and require the old PIN for changes.

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS vault_secrets (
  user_id    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  pin_hash   TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE vault_secrets ENABLE ROW LEVEL SECURITY;
-- The client can check whether its own row exists. Only the PIN functions
-- may read or write its hash.
REVOKE ALL ON TABLE public.vault_secrets FROM PUBLIC, anon, authenticated;
GRANT SELECT (user_id) ON TABLE public.vault_secrets TO authenticated;
DROP POLICY IF EXISTS vault_secret_select_own ON vault_secrets;
CREATE POLICY vault_secret_select_own ON vault_secrets
  FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Only initial setup can use this function. Changing a PIN requires the
-- existing PIN and goes through change_vault_pin().
CREATE OR REPLACE FUNCTION set_vault_pin(_new_pin TEXT)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  uid UUID := auth.uid();
  out_ts TIMESTAMPTZ;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF length(coalesce(_new_pin, '')) < 4 THEN
    RAISE EXCEPTION 'PIN must be at least 4 characters';
  END IF;
  INSERT INTO public.vault_secrets(user_id, pin_hash, updated_at)
  VALUES (uid, crypt(_new_pin, gen_salt('bf', 10)), now())
  ON CONFLICT (user_id) DO NOTHING
  RETURNING updated_at INTO out_ts;
  RETURN out_ts;
END $$;
REVOKE ALL ON FUNCTION set_vault_pin(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_vault_pin(TEXT) TO authenticated;

-- Verify a PIN attempt server-side without ever shipping the hash to
-- the client. Returns true on match, false otherwise.
CREATE OR REPLACE FUNCTION verify_vault_pin(_pin TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  uid UUID := auth.uid();
  stored TEXT;
BEGIN
  IF uid IS NULL THEN RETURN false; END IF;
  SELECT pin_hash INTO stored FROM public.vault_secrets WHERE user_id = uid;
  IF stored IS NULL THEN RETURN false; END IF;
  RETURN crypt(_pin, stored) IS NOT DISTINCT FROM stored;
END $$;
REVOKE ALL ON FUNCTION verify_vault_pin(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION verify_vault_pin(TEXT) TO authenticated;

-- Change PIN â€” refuses unless the current PIN verifies. Returns the new
-- updated_at on success, NULL on rejection so the client can show an
-- "incorrect current PIN" error.
CREATE OR REPLACE FUNCTION change_vault_pin(_current_pin TEXT, _new_pin TEXT)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  uid UUID := auth.uid();
  stored TEXT;
  out_ts TIMESTAMPTZ;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF length(coalesce(_new_pin, '')) < 4 THEN
    RAISE EXCEPTION 'PIN must be at least 4 characters';
  END IF;
  SELECT pin_hash INTO stored FROM public.vault_secrets WHERE user_id = uid FOR UPDATE;
  IF stored IS NULL OR crypt(_current_pin, stored) IS DISTINCT FROM stored THEN
    RETURN NULL;
  END IF;
  UPDATE public.vault_secrets
     SET pin_hash = crypt(_new_pin, gen_salt('bf', 10)), updated_at = now()
   WHERE user_id = uid
   RETURNING updated_at INTO out_ts;
  RETURN out_ts;
END $$;
REVOKE ALL ON FUNCTION change_vault_pin(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION change_vault_pin(TEXT, TEXT) TO authenticated;
