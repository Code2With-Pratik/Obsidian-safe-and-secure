import { type SupabaseClient } from "@supabase/supabase-js";

export async function checkProviderQuota(
  supabase: SupabaseClient,
  scope: "ai-chat" | "ai-voice" | "link-preview"
): Promise<Response | null> {
  const { data, error } = await supabase.rpc("consume_provider_quota", { request_scope: scope });
  const headers = { "Cache-Control": "private, no-store" };
  if (error) return Response.json({ error: "Service temporarily unavailable" }, { status: 503, headers });
  if (!data) return Response.json({ error: "Request limit reached" }, { status: 429, headers });
  return null;
}
