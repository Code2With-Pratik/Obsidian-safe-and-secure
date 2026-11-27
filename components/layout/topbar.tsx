"use client";

import { Search, Bell, Sun, Moon, Sparkles, Command } from "@/components/animate-ui/icons";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { useUIStore } from "@/store/use-ui-store";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { NovaMascot } from "@/components/nova-mascot";
import { useNotificationsStore } from "@/store/use-notifications-store";
import { useT } from "@/lib/i18n";

export function Topbar() {
  const t = useT();
  const { theme, setTheme } = useTheme();
  const setCommand = useUIStore((s) => s.setCommandOpen);
  const toggleAi = useUIStore((s) => s.toggleAiAssistant);
  // Live unread count powers the bell badge — same value the notification
  // panel renders. Hidden when zero. Displayed with a trailing "+" to match
  // the sidebar Chats badge + chat list unread convention.
  const unreadCount = useNotificationsStore((s) =>
    s.items.reduce((n, it) => n + (it.read ? 0 : 1), 0)
  );

  return (
    <header className="glass-chrome relative z-30 flex h-16 shrink-0 items-center gap-2 border-x-0 border-t-0 px-2.5 sm:px-4 md:gap-3 md:px-6">
      <div className="relative hidden min-w-0 max-w-xl flex-1 md:flex">
        <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <button
          onClick={() => setCommand(true)}
          className="h-10 w-full truncate rounded-xl border border-foreground/25 bg-background/40 ps-9 pe-20 text-start text-sm text-muted-foreground transition-colors hover:bg-background/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t("Search anything…")}
        </button>
        <div aria-hidden="true" className="pointer-events-none absolute end-2 top-1/2 -translate-y-1/2 flex items-center gap-1 text-[10px] text-muted-foreground">
          <kbd className="px-1.5 py-0.5 rounded glass-subtle">
            <Command className="inline size-3" />
          </kbd>
          <kbd className="px-1.5 py-0.5 rounded glass-subtle">K</kbd>
        </div>
      </div>

      <div className="md:hidden flex min-w-0 flex-1 items-center gap-2">
        <NovaMascot size={32} className="shrink-0" />
        <span className="truncate font-display text-xl font-semibold tracking-tight">Obsidian</span>
      </div>

      <div className="ms-auto flex shrink-0 items-center gap-0.5 sm:gap-1.5">
        <Button
          variant="ghost"
          size="icon-touch"
          onClick={() => setCommand(true)}
          className="md:hidden"
          aria-label={t("Search anything…")}
        >
          <Search />
        </Button>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-touch"
              onClick={toggleAi}
              className="text-readable-accent"
              aria-label={t("Open Obsidian AI")}
            >
              <Sparkles />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Obsidian AI · ⌘J</TooltipContent>
        </Tooltip>

        <NotificationCenter>
          <Button
            variant="ghost"
            size="icon-touch"
            className="relative"
            aria-label={
              unreadCount > 0
                ? `${t("Notifications")} (${unreadCount} ${t("unread")})`
                : t("Notifications")
            }
          >
            <Bell />
            {unreadCount > 0 && (
              <Badge
                variant="danger"
                className="absolute -top-0.5 -end-0.5 !px-1.5 !py-0 !text-[9px]"
              >
                {unreadCount}+
              </Badge>
            )}
          </Button>
        </NotificationCenter>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-touch"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label={t("Toggle color theme")}
            >
              <Sun className="rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
              <Moon className="absolute rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t("Theme")}</TooltipContent>
        </Tooltip>
      </div>
    </header>
  );
}
