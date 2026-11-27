export function hasSupabaseSessionCookie(cookies: { getAll(): { name: string }[] }) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return false;

  const project = new URL(url).hostname.split(".")[0];
  const key = `sb-${project}-auth-token`;

  return cookies.getAll().some(({ name }) =>
    name === key || (name.startsWith(`${key}.`) && /^\d+$/.test(name.slice(key.length + 1)))
  );
}
