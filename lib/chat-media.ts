export const CHAT_MEDIA_BUCKET = "chat-attachments";
const MEDIA_ROUTE = "/api/chat-media?object=";
const LEGACY_PATH = "/storage/v1/object/public/chat-attachments/";
const objectName = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,160}$/;
export const MAX_CHAT_MEDIA_BYTES = 50 * 1024 * 1024;

export function isChatMediaObject(value: string): boolean {
  return objectName.test(value);
}

export function chatMediaUrl(object: string): string {
  return `${MEDIA_ROUTE}${object}`;
}

export function resolveChatMediaUrl<T extends string | null | undefined>(value: T): T | string {
  if (!value || value.startsWith(MEDIA_ROUTE)) return value;
  try {
    const candidate = new URL(value);
    const project = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!);
    if (candidate.origin !== project.origin || !candidate.pathname.startsWith(LEGACY_PATH)) return value;
    const object = decodeURIComponent(candidate.pathname.slice(LEGACY_PATH.length));
    return isChatMediaObject(object) ? chatMediaUrl(object) : value;
  } catch {
    return value;
  }
}
