"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Phone,
  Video,
  Search,
  MoreVertical,
  Ghost,
  Lock,
  ChevronLeft,
  PinIcon,
  Pin,
  BellOff,
  Bell,
  Palette,
  CalendarClock,
  Eraser,
  Trash2,
  Ban,
  Flag,
  Download,
  Star,
  Users,
  Copy as CopyIcon,
  Forward as ForwardIcon,
  X as XIcon
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnimatedAvatar } from "@/components/animated-avatar";
import { useToast } from "@/components/ui/toaster";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { useUIStore } from "@/store/use-ui-store";
import { useChatStore } from "@/store/use-chat-store";
import { useCallStore } from "@/store/use-call-store";
import { useStoriesStore } from "@/store/use-stories-store";
import { useImageLightbox } from "@/features/chat/image-lightbox";
import { StoryAvatar } from "@/components/stories/story-avatar";
import { cn, copyText, formatLastSeen } from "@/lib/utils";
import { useChatThemeStore } from "@/store/use-chat-theme-store";
import { useMessageSelectionStore } from "@/store/use-message-selection-store";
import { useAuthStore } from "@/store/use-auth-store";
import { RTL_LANGS, useLanguage, useT } from "@/lib/i18n";
import { ChatThemeDialog } from "./chat-theme-dialog";
import { DeleteMessageDialog } from "./delete-message-dialog";
import { ScheduleMessageDialog } from "./attachment-dialogs";
import { ForwardDialog } from "./forward-dialog";
import type { Chat } from "@/types";

/** Stable empty array used as the fallback for `selected[chat.id]` so the
 *  Zustand selector doesn't return a fresh `[]` on every render (which
 *  trips React's "getSnapshot should be cached" / max-update-depth loop). */
const EMPTY_SELECTED_IDS: string[] = [];
const HEADER_CLASS = "glass-chrome relative z-10 flex h-16 min-w-0 shrink-0 items-center gap-1.5 border-x-0 border-t-0 px-1.5 sm:gap-2 sm:px-3";

export function ChatHeader({
  chat,
  search,
  onSearchChange,
  onCloseSearch
}: {
  chat: Chat;
  /** When non-null the header shows the search input instead of the title. */
  search?: string | null;
  onSearchChange?: (value: string) => void;
  onCloseSearch?: () => void;
}) {
  const router = useRouter();
  const t = useT();
  const language = useLanguage();
  const { toast } = useToast();
  const me = useAuthStore((s) => s.user);
  const otherMemberId = chat.memberIds?.find((id) => id !== me?.id);
  const otherIsOnline = useChatStore((s) => !!otherMemberId && s.onlineUsers.includes(otherMemberId));
  const isOnline = chat.type === "dm" ? otherIsOnline : !!chat.online;
  const isTyping = useChatStore((s) => (s.typing[chat.id]?.length ?? 0) > 0);

  const startCallStore = useUIStore((s) => s.startCall);
  const startCallSession = useCallStore((s) => s.start);
  const removeChat = useChatStore((s) => s.removeChat);
  const pinChat = useChatStore((s) => s.pinChat);
  const muteChat = useChatStore((s) => s.muteChat);
  const favouriteChat = useChatStore((s) => s.favouriteChat);
  const clearChat = useChatStore((s) => s.clearChat);
  const blockUser = useChatStore((s) => s.blockUser);
  const chatMessages = useChatStore((s) => s.messages[chat.id]);

  const themeId = useChatThemeStore((s) => s.byChat[chat.id] ?? "default");
  const selectionCount = useMessageSelectionStore(
    (s) => s.selected[chat.id]?.length ?? 0
  );
  const clearSelection = useMessageSelectionStore((s) => s.clear);
  const removeMessages = useChatStore((s) => s.removeMessages);
  const selectionActive = selectionCount > 0;
  const [forwardOpen, setForwardOpen] = React.useState(false);
  const [callPending, setCallPending] = React.useState(false);
  const callPendingRef = React.useRef(false);
  const headerRef = React.useRef<HTMLElement>(null);
  const [headerWidth, setHeaderWidth] = React.useState(0);
  const showVideo = headerWidth >= 410;
  const showSearch = headerWidth >= 460;

  React.useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    setHeaderWidth(header.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setHeaderWidth(header.clientWidth));
    observer.observe(header);
    return () => observer.disconnect();
  }, [selectionActive]);

  const rightPanel = useUIStore((s) => s.rightPanel);
  const setRightPanel = useUIStore((s) => s.setRightPanel);
  // Clicking the header NAME (or "View profile") toggles the docked
  // details panel — the single profile surface. The old full-screen overlay
  // sheet has been removed to avoid two competing profile UIs.
  const openProfile = () => setRightPanel(rightPanel === "details" ? null : "details");

  // Clicking the AVATAR specifically is treated as "view photo / story" —
  // distinct from clicking the name (which opens the details panel).
  // DM → "Profile or Story?" prompt (story-layer's Prompt component).
  // Group → straight to the shared lightbox; no story concept for groups.
  const openPrompt = useStoriesStore((s) => s.openPrompt);
  const lightbox = useImageLightbox();
  const [themeOpen, setThemeOpen] = React.useState(false);
  const [scheduleOpen, setScheduleOpen] = React.useState(false);
  const [reportOpen, setReportOpen] = React.useState(false);
  const [deleteChatOpen, setDeleteChatOpen] = React.useState(false);
  const [clearChatOpen, setClearChatOpen] = React.useState(false);
  const [blockOpen, setBlockOpen] = React.useState(false);
  const sendAttachment = useChatStore((s) => s.sendAttachment);

  // DM → resolve the single user to show their story ring on the header avatar.
  const storyUserId = chat.type === "dm" ? otherMemberId : undefined;
  const hasStory = useStoriesStore((s) =>
    storyUserId ? !!s.byUser[storyUserId]?.slides.length : false
  );

  const startCall = async (video: boolean) => {
    if (callPendingRef.current) return;
    if (!process.env.NEXT_PUBLIC_LIVEKIT_URL || useUIStore.getState().activeCall) {
      toast({ title: t("Unable to start call"), variant: "destructive" });
      return;
    }
    const isGroup = chat.type !== "dm" && chat.type !== "secret";
    callPendingRef.current = true;
    setCallPending(true);
    try {
      const session = await startCallSession({ chatId: chat.id, video, isGroup });
      if (!session) {
        toast({ title: t("Unable to start call"), variant: "destructive" });
        return;
      }
      startCallStore({
        chatId: chat.id,
        name: chat.name,
        avatar: chat.avatar,
        video,
        group: isGroup,
        participants: isGroup ? Math.max(2, chat.memberIds?.length ?? chat.membersCount ?? 4) : 2,
        returnTo: `/chats/${chat.id}`
      });
      router.push("/calls/active");
    } finally {
      callPendingRef.current = false;
      setCallPending(false);
    }
  };

  const copySelected = () => {
    const ids = new Set(useMessageSelectionStore.getState().selected[chat.id] ?? []);
    const messages = useChatStore.getState().messages[chat.id] ?? [];
    const text = messages
      .filter((m) => ids.has(m.id))
      .map((m) => m.content ?? "")
      .filter(Boolean)
      .join("\n");
    if (text) void copyText(text);
    clearSelection(chat.id);
  };

  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const hideMessages = useChatStore((s) => s.hideMessages);
  // Multi-select Delete now opens the shared dialog — Delete for everyone is
  // only offered when every selected message is mine.
  const deleteSelected = () => {
    setDeleteOpen(true);
  };
  // Important: select the raw value, then fall back to a STABLE empty array
  // outside the selector. A `?? []` inside the selector returns a fresh `[]`
  // every render and trips React's
  // "result of getSnapshot should be cached to avoid an infinite loop".
  const selectedIdsRaw = useMessageSelectionStore((s) => s.selected[chat.id]);
  const selectedIds = selectedIdsRaw ?? EMPTY_SELECTED_IDS;
  const allSelectedAreMine = React.useMemo(() => {
    if (!me?.id || selectedIds.length === 0) return false;
    const list = chatMessages ?? [];
    return selectedIds.every((id) => list.find((m) => m.id === id)?.authorId === me.id);
  }, [selectedIds, chatMessages, me?.id]);

  if (selectionActive) {
    return (
      <>
        <header ref={headerRef} className={HEADER_CLASS}>
          <Button
            variant="ghost"
            size="icon-touch"
            onClick={() => clearSelection(chat.id)}
            aria-label={t("Exit selection mode")}
          >
            <XIcon />
          </Button>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-[15px] truncate">
              {selectionCount} {t("selected")}
            </p>
            <p className="truncate text-xs text-muted-foreground">{t("Tap messages to add or remove")}</p>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <Button
              variant="ghost"
              size="icon-touch"
              onClick={copySelected}
              aria-label={t("Copy selected")}
              title={t("Copy")}
            >
              <CopyIcon />
            </Button>
            <Button
              variant="ghost"
              size="icon-touch"
              aria-label={t("Forward selected")}
              title={t("Forward")}
              onClick={() => setForwardOpen(true)}
            >
              <ForwardIcon />
            </Button>
            <Button
              variant="ghost"
              size="icon-touch"
              onClick={deleteSelected}
              aria-label={t("Delete selected")}
              title={t("Delete")}
              className="text-rose-700 hover:text-rose-800 dark:text-rose-400 dark:hover:text-rose-300"
            >
              <Trash2 />
            </Button>
          </div>
        </header>
        {forwardOpen && (
          <ForwardDialog
            open
            messageIds={selectedIds}
            onClose={() => setForwardOpen(false)}
            onForwarded={() => clearSelection(chat.id)}
          />
        )}
        <DeleteMessageDialog
          open={deleteOpen}
          count={selectedIds.length}
          canDeleteForEveryone={allSelectedAreMine}
          onClose={() => setDeleteOpen(false)}
          onDeleteForMe={async () => {
            await hideMessages(chat.id, selectedIds);
            clearSelection(chat.id);
            setDeleteOpen(false);
          }}
          onDeleteForEveryone={async () => {
            await removeMessages(chat.id, selectedIds);
            clearSelection(chat.id);
            setDeleteOpen(false);
          }}
        />
      </>
    );
  }

  const searchActive = search != null;

  return (
    <header ref={headerRef} className={HEADER_CLASS}>
      {searchActive ? (
        <>
          <Button
            variant="ghost"
            size="icon-touch"
            onClick={() => onCloseSearch?.()}
            aria-label={t("Close search")}
          >
            <ChevronLeft className="rtl:rotate-180" />
          </Button>
          <div className="relative flex-1 min-w-0">
            <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              autoFocus
              type="search"
              aria-label={t("Search in chat")}
              value={search ?? ""}
              onChange={(e) => onSearchChange?.(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") onCloseSearch?.();
              }}
              placeholder={t("Search in chat")}
              className="glass-subtle h-11 w-full rounded-xl ps-9 pe-11 text-base outline-none focus:ring-2 focus:ring-ring placeholder:text-muted-foreground sm:text-sm [&::-webkit-search-cancel-button]:hidden"
            />
            {search && search.length > 0 && (
              <Button
                variant="ghost"
                size="icon-touch"
                onClick={() => onSearchChange?.("")}
                aria-label={t("Clear search")}
                className="absolute end-0 top-0"
              >
                <XIcon />
              </Button>
            )}
          </div>
        </>
      ) : (
        <>
          <Button variant="ghost" size="icon-touch" asChild className="md:hidden">
            <Link href="/chats" aria-label={t("Back to chats")}>
              <ChevronLeft className="rtl:rotate-180" />
            </Link>
          </Button>

          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
            {/* Avatar is its OWN button now (was bundled with the name).
                Click the AVATAR → "Profile / Story" prompt for DMs, or
                straight-to-lightbox for groups. Click the NAME → toggle
                the docked details panel as before. */}
            <button
              type="button"
              onClick={() => {
                if (chat.type === "dm" && storyUserId) {
                  openPrompt(storyUserId);
                } else if (chat.type !== "dm" && chat.avatar) {
                  lightbox.open([{ src: chat.avatar, alt: chat.name }], 0);
                } else {
                  // Fallback for DMs without a resolvable partner id —
                  // just open the details panel.
                  openProfile();
                }
              }}
              aria-label={chat.type === "dm" ? t("View profile or story") : t("View group photo")}
              className="grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {hasStory && storyUserId ? (
                <StoryAvatar userId={storyUserId} src={chat.avatar} name={chat.name} size={34} decorative />
              ) : (
                <AnimatedAvatar
                  src={chat.avatar}
                  name={chat.name}
                  size={38}
                  status={isOnline ? "online" : "offline"}
                  pulse={false}
                  breathe={false}
                  ring={false}
                  hoverLift={false}
                />
              )}
            </button>
            <button
              type="button"
              onClick={openProfile}
              aria-label={`${t("View profile")} · ${chat.name}`}
              aria-expanded={rightPanel === "details"}
              className="min-h-11 min-w-0 flex-1 rounded-lg py-1 text-start transition-colors hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <bdi className="truncate text-sm font-semibold leading-tight sm:text-base">{chat.name}</bdi>
                {chat.encrypted && <Lock aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />}
                {chat.type === "ghost" && <Ghost aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />}
              </span>
              <span className={cn("mt-0.5 block truncate text-xs leading-tight", isTyping ? "text-readable-accent" : "text-muted-foreground")}>
                  {chat.type === "group" || chat.type === "channel"
                    ? isTyping
                      ? t("typing…")
                      : `${chat.membersCount} ${t("members")}`
                    : isTyping
                    ? t("typing…")
                    : isOnline
                    ? t("online")
                    : chat.lastSeenAt
                    ? `${t("last seen")} ${formatLastSeen(new Date(chat.lastSeenAt))}`
                    : t("last seen recently")}
              </span>
            </button>
          </div>
        </>
      )}

      {!searchActive && (
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
        <Button
          variant="ghost"
          size="icon-touch"
          disabled={callPending}
          onClick={() => void startCall(false)}
          aria-label={t("Voice call")}
          title={t("Voice call")}
        >
          <Phone aria-hidden="true" />
        </Button>
        {showVideo && (
          <Button
            variant="ghost"
            size="icon-touch"
            disabled={callPending}
            onClick={() => void startCall(true)}
            title={t("Video call")}
            aria-label={t("Video call")}
          >
            <Video aria-hidden="true" />
          </Button>
        )}
        {showSearch && onSearchChange && (
          <Button
            variant="ghost"
            size="icon-touch"
            onClick={() => onSearchChange("")}
            title={t("Search in chat")}
            aria-label={t("Search in chat")}
          >
            <Search aria-hidden="true" />
          </Button>
        )}

        <DropdownMenu dir={RTL_LANGS.has(language) ? "rtl" : "ltr"}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-touch"
              aria-label={t("More options")}
              title={t("More options")}
            >
              <MoreVertical />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" collisionPadding={8} className="w-64">
            <DropdownMenuLabel className="flex min-w-0 items-center justify-between gap-2 text-xs">
              <bdi className="truncate">{chat.name}</bdi>
              <span className="shrink-0 text-readable-accent">{themeId}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />

            {!showVideo && (
              <DropdownMenuItem disabled={callPending} onSelect={() => void startCall(true)}>
                <Video aria-hidden="true" />
                {t("Video call")}
              </DropdownMenuItem>
            )}
            {!showSearch && onSearchChange && (
              <DropdownMenuItem onSelect={() => onSearchChange("")}>
                <Search aria-hidden="true" />
                {t("Search in chat")}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => setRightPanel("details")}>
              <Users />
              {t("View profile")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setThemeOpen(true)}>
              <Palette />
              {t("Chat theme")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setScheduleOpen(true)}>
              <CalendarClock />
              {t("Schedule message")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => pinChat(chat.id, !chat.pinned)}>
              <Pin />
              {chat.pinned ? t("Unpin chat") : t("Pin chat")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => muteChat(chat.id, !chat.muted)}>
              {chat.muted ? <Bell /> : <BellOff />}
              {chat.muted ? t("Unmute") : t("Mute notifications")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => favouriteChat(chat.id, !chat.favorite)}>
              <Star />
              {chat.favorite ? t("Remove from favorites") : t("Add to favorites")}
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            <DropdownMenuItem
              onSelect={() => {
                // Export as a printable HTML transcript — opens in a new tab
                // where the user can choose "Save as PDF" from the print
                // dialog. Avoids pulling in a PDF library client-side.
                if (typeof window === "undefined") return;
                const list = useChatStore.getState().messages[chat.id] ?? [];
                const profileCache = useChatStore.getState().profiles;
                const meId = me?.id;
                const resolveName = (uid: string) => {
                  if (uid === meId) return me?.name || "You";
                  const p = profileCache[uid];
                  if (p) return p.name || p.username || "User";
                  return "User";
                };
                const esc = (s: string) =>
                  String(s)
                    .replace(/&/g, "&amp;")
                    .replace(/</g, "&lt;")
                    .replace(/>/g, "&gt;")
                    .replace(/"/g, "&quot;");
                const rows = list
                  .map((m) => {
                    const when = new Date(m.createdAt).toLocaleString();
                    const body = m.content
                      ? esc(m.content)
                      : `<em>[${esc(m.kind)}]</em>`;
                    return `<tr><td class="t">${esc(when)}</td><td class="a">${esc(
                      resolveName(m.authorId)
                    )}</td><td>${body}</td></tr>`;
                  })
                  .join("\n");
                const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(
                  chat.name
                )} — chat export</title><style>
                  body{font-family:system-ui,sans-serif;margin:32px;color:#111;}
                  h1{margin:0 0 4px;font-size:20px;}
                  .sub{color:#666;margin-bottom:16px;font-size:13px;}
                  table{width:100%;border-collapse:collapse;font-size:14px;}
                  th,td{padding:8px 10px;border-bottom:1px solid #eee;vertical-align:top;text-align:left;}
                  .t{width:160px;color:#666;font-size:12px;white-space:nowrap;}
                  .a{width:140px;font-weight:600;}
                  @media print{body{margin:18mm;}}
                </style></head><body>
                  <h1>${esc(chat.name)}</h1>
                  <div class="sub">Exported ${esc(
                    new Date().toLocaleString()
                  )} · ${list.length} messages</div>
                  <table><thead><tr><th class="t">Time</th><th class="a">From</th><th>Message</th></tr></thead><tbody>${rows}</tbody></table>
                </body></html>`;
                const w = window.open("", "_blank");
                if (w) {
                  w.opener = null;
                  w.document.write(html);
                  w.document.close();
                  window.setTimeout(() => { if (!w.closed) w.print(); }, 300);
                }
              }}
            >
              <Download />
              {t("Export chat")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setClearChatOpen(true)}>
              <Eraser />
              {t("Clear chat")}
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            {chat.type === "dm" && otherMemberId && (
            <DropdownMenuItem
              className="!text-rose-500 hover:!text-rose-400 focus:!text-rose-400 dark:!text-rose-400 dark:hover:!text-rose-300 font-medium"
              onSelect={() => setBlockOpen(true)}
            >
              <Ban />
              {t("Block contact")}
            </DropdownMenuItem>
            )}
            <DropdownMenuItem
              className="!text-rose-500 hover:!text-rose-400 focus:!text-rose-400 dark:!text-rose-400 dark:hover:!text-rose-300 font-medium"
              onSelect={() => setReportOpen(true)}
            >
              <Flag />
              {t("Report")}
            </DropdownMenuItem>
            <DropdownMenuItem
              className="!text-rose-500 hover:!text-rose-400 focus:!text-rose-400 dark:!text-rose-400 dark:hover:!text-rose-300 font-medium"
              onSelect={() => setDeleteChatOpen(true)}
            >
              <Trash2 />
              {t("Delete chat")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      )}

      <ChatThemeDialog chatId={chat.id} open={themeOpen} onOpenChange={setThemeOpen} />

      <DeleteMessageDialog
        open={deleteOpen}
        count={selectedIds.length}
        canDeleteForEveryone={allSelectedAreMine}
        onClose={() => setDeleteOpen(false)}
        onDeleteForMe={async () => {
          await hideMessages(chat.id, selectedIds);
          clearSelection(chat.id);
          setDeleteOpen(false);
        }}
        onDeleteForEveryone={async () => {
          await removeMessages(chat.id, selectedIds);
          clearSelection(chat.id);
          setDeleteOpen(false);
        }}
      />

      <ScheduleMessageDialog
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        onSchedule={(when, content) => {
          void sendAttachment(chat.id, {
            kind: "text",
            content,
            scheduleAt: when.toISOString()
          });
        }}
      />

      <ReportDialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        chatName={chat.name}
      />

      <ConfirmChatDeletionDialog
        open={deleteChatOpen}
        chatName={chat.name}
        onClose={() => setDeleteChatOpen(false)}
        onConfirm={async () => {
          await removeChat(chat.id);
          setDeleteChatOpen(false);
          router.push("/chats");
        }}
      />

      <GlassConfirmDialog
        open={clearChatOpen}
        icon={<Eraser className="size-5" />}
        accent="rose"
        title={t("Clear chat?")}
        body={
          <>
            {t("This removes every message in")} <strong>{chat.name}</strong>{" "}
            {t("for you. The chat stays in your list.")}
          </>
        }
        confirmLabel={t("Clear chat")}
        onCancel={() => setClearChatOpen(false)}
        onConfirm={async () => {
          await clearChat(chat.id);
          setClearChatOpen(false);
        }}
      />

      <GlassConfirmDialog
        open={blockOpen}
        icon={<Ban className="size-5" />}
        accent="rose"
        title={t("Block contact?")}
        body={
          <>
            {t("They won't be able to message you. You can unblock from this chat at any time.")}
          </>
        }
        confirmLabel={t("Block")}
        onCancel={() => setBlockOpen(false)}
        onConfirm={async () => {
          if (chat.type !== "dm" || !otherMemberId) return;
          await blockUser(otherMemberId);
          setBlockOpen(false);
          // Stay on the chat — the BlockedOverlay rendered by chat-thread
          // takes over the surface with an Unblock button.
        }}
      />
    </header>
  );
}

function GlassConfirmDialog({
  open,
  icon,
  accent = "rose",
  title,
  body,
  confirmLabel,
  onCancel,
  onConfirm
}: {
  open: boolean;
  icon: React.ReactNode;
  accent?: "rose" | "cyan";
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}) {
  const t = useT();
  const { toast } = useToast();
  const [pending, setPending] = React.useState(false);
  const confirm = async () => {
    setPending(true);
    try {
      await onConfirm();
    } catch {
      toast({ title: t("Something went wrong"), variant: "destructive" });
    } finally {
      setPending(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !pending && onCancel()}>
      <DialogContent className="max-w-sm text-center">
        <div aria-hidden="true" className={cn("mx-auto grid size-12 place-items-center rounded-2xl", accent === "rose" ? "bg-rose-500/15 text-rose-700 dark:text-rose-400" : "bg-primary/15 text-readable-accent")}>
          {icon}
        </div>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="[overflow-wrap:anywhere]">{body}</DialogDescription>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={onCancel} disabled={pending} className="min-h-11 flex-1 whitespace-normal">
            {t("Cancel")}
          </Button>
          <Button variant={accent === "rose" ? "destructive" : "default"} onClick={() => void confirm()} disabled={pending} className="min-h-11 flex-1 whitespace-normal">
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ReportDialog({
  open,
  onClose,
  chatName
}: {
  open: boolean;
  onClose: () => void;
  chatName: string;
}) {
  const t = useT();
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogTitle className="pe-8">{t("Report chat")}</DialogTitle>
        <DialogDescription className="[overflow-wrap:anywhere]">
          <bdi className="font-medium text-foreground">{chatName}</bdi>
          <span className="mt-1 block">{t("In-app reporting is currently unavailable.")}</span>
        </DialogDescription>
        <Button variant="glass" className="min-h-11 justify-self-end" onClick={onClose}>{t("Close")}</Button>
      </DialogContent>
    </Dialog>
  );
}

function ConfirmChatDeletionDialog({
  open,
  chatName,
  onClose,
  onConfirm
}: {
  open: boolean;
  chatName: string;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
}) {
  const t = useT();
  return (
    <GlassConfirmDialog
      open={open}
      icon={<Trash2 className="size-5" />}
      title={t("Delete chat?")}
      body={<>{t("This permanently removes")} <strong>{chatName}</strong>{" "}{t("and every message inside it for everyone. This can't be undone.")}</>}
      confirmLabel={t("Delete chat")}
      onCancel={onClose}
      onConfirm={onConfirm}
    />
  );
}

export function PinnedBar({ label, onJump }: { label: string; onJump: () => void }) {
  const t = useT();
  return (
    <button type="button" onClick={onJump} className="glass-subtle flex min-h-11 min-w-0 shrink-0 items-center gap-2 border-x-0 border-t-0 px-4 text-start text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
      <PinIcon aria-hidden="true" className="size-4 shrink-0 text-readable-accent" />
      <span className="shrink-0 font-medium">{t("Pinned")}</span>
      <bdi className="min-w-0 truncate text-muted-foreground">{label}</bdi>
    </button>
  );
}
