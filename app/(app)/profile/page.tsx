"use client";

import * as React from "react";
import Link from "next/link";
import {
  Pencil,
  Settings,
  Github,
  Globe,
  Twitter,
  Music,
  Lock,
  Shield,
  MapPin,
  Calendar,
  Share2,
  QrCode
} from "@/components/animate-ui/icons";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { useAuthStore } from "@/store/use-auth-store";
import { useSettingsStore } from "@/store/use-settings-store";
import { initials, cn } from "@/lib/utils";
import { EditProfileDialog } from "@/features/profile/edit-profile-dialog";
import { ShareProfileDialog } from "@/features/profile/share-profile-dialog";
import { QrProfileDialog } from "@/features/profile/qr-profile-dialog";
import { RTL_LANGS, useLanguage, useT } from "@/lib/i18n";
import { useStoriesStore } from "@/store/use-stories-store";

export default function ProfilePage() {
  const t = useT();
  const language = useLanguage();
  const user = useAuthStore((s) => s.user);
  const name = user?.name || t("New User");
  const privacy = useSettingsStore((s) => s.privacy);
  const privacyStatus = useSettingsStore((s) => s.privacyStatus);
  const privacyError = useSettingsStore((s) => s.privacyError);
  const togglePrivacy = useSettingsStore((s) => s.togglePrivacy);
  const statusLabels = {
    online: t("Online"),
    away: t("Away"),
    busy: t("Busy"),
    offline: t("Offline")
  };
  const status = user?.status || "offline";
  const joinedDate = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(language, {
        month: "short",
        day: "numeric",
        year: "numeric"
      })
    : null;
  const [editOpen, setEditOpen] = React.useState(false);
  const [shareOpen, setShareOpen] = React.useState(false);
  const [qrOpen, setQrOpen] = React.useState(false);
  // Current user's own story → gradient ring on the profile avatar.
  const meHasStory = useStoriesStore((s) => !!s.byUser["me"]?.slides.length);
  const meViewed = useStoriesStore((s) => s.byUser["me"]?.viewed);
  const openStoryPrompt = useStoriesStore((s) => s.openPrompt);

  const banner = user?.banner;
  const bannerIsUrl = banner?.startsWith("http") || banner?.startsWith("data:");

  return (
    <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
      <header className="glass relative rounded-[1.75rem]">
        <div className="relative h-[clamp(7.5rem,25vw,15rem)] overflow-hidden rounded-t-[1.7rem]">
          {bannerIsUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={banner}
              alt=""
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : banner ? (
            <div className="absolute inset-0" style={{ background: banner }} />
          ) : (
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_78%_0%,hsl(var(--accent)/0.45),transparent_60%),linear-gradient(125deg,hsl(var(--primary)/0.62),hsl(var(--glass-surface-color))_95%)] dark:bg-[radial-gradient(ellipse_at_78%_0%,hsl(var(--accent)/0.28),transparent_60%),linear-gradient(125deg,hsl(var(--primary)/0.52),hsl(var(--glass-surface-color))_95%)]" />
          )}
          {/* Mobile-only: on web the Settings entry already lives in the
              left sidebar, so a second icon on the banner would be redundant. */}
          <Link
            href="/settings"
            aria-label={t("Open settings")}
            className="glass-strong absolute end-3 top-3 grid size-11 place-items-center rounded-xl text-foreground transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
          >
            <Settings className="size-[18px]" />
          </Link>
        </div>

        <div className="relative px-4 pb-4 sm:px-6 sm:pb-6">
          <div className="relative -mt-10 w-fit sm:-mt-14">
              <button
                type="button"
                onClick={() => openStoryPrompt("me")}
                aria-label={t("View profile or story")}
                className="relative grid size-20 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-4 focus-visible:ring-offset-background focus-visible:ring-ring sm:size-28"
              >
                {meHasStory && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute -inset-[5px] rounded-full",
                      meViewed ? "bg-muted-foreground" : "bg-gradient-to-tr from-primary to-accent"
                    )}
                  />
                )}
                <Avatar className="relative size-full ring-[3px] ring-background shadow-floating">
                  <AvatarImage src={user?.avatar} />
                  <AvatarFallback>{initials(name)}</AvatarFallback>
                </Avatar>
              </button>
          </div>
          <div className="mt-3 flex min-w-0 flex-col gap-4 sm:mt-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 flex-1">
              <h1 dir="auto" className="text-start font-display text-[clamp(1.7rem,4vw,2.65rem)] font-semibold leading-tight tracking-tight [overflow-wrap:anywhere]">
                {name}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground [overflow-wrap:anywhere] sm:text-base">
                {user?.username && <bdi dir="ltr">@{user.username}</bdi>}
                {user?.pronouns ? ` · ${user.pronouns}` : ""}
              </p>
              {user?.profession && <p dir="auto" className="mt-2 max-w-xl text-sm text-start [overflow-wrap:anywhere]">{user.profession}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
                {user?.location && (
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
                    <bdi className="[overflow-wrap:anywhere]">{user.location}</bdi>
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Calendar aria-hidden="true" className="size-3.5 shrink-0" /> {t("Joined")} {joinedDate || t("Recently")}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    status === "online" && "bg-emerald-400",
                    status === "away" && "bg-amber-400",
                    status === "busy" && "bg-red-400",
                    status === "offline" && "bg-muted-foreground"
                  )} /> {statusLabels[status]}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2 sm:flex sm:shrink-0">
              <Button variant="default" className="min-h-11 min-w-0 whitespace-normal px-3" onClick={() => setEditOpen(true)} disabled={!user}>
                <Pencil /> {t("Edit profile")}
              </Button>
              <Button
                variant="glass"
                size="icon-touch"
                onClick={() => setShareOpen(true)}
                aria-label={t("Share profile")}
                disabled={!user}
              >
                <Share2 />
              </Button>
              <Button
                variant="glass"
                size="icon-touch"
                onClick={() => setQrOpen(true)}
                aria-label={t("Profile QR")}
                disabled={!user}
              >
                <QrCode />
              </Button>
            </div>
          </div>
        </div>
      </header>

          <Tabs defaultValue="about" dir={RTL_LANGS.has(language) ? "rtl" : "ltr"} className="mt-4 sm:mt-6">
            <TabsList className="grid h-auto grid-cols-3 gap-1 sm:inline-flex">
              <TabsTrigger className="min-h-11 min-w-0 whitespace-normal px-1 text-center [overflow-wrap:anywhere] sm:px-4" value="about">{t("About")}</TabsTrigger>
              <TabsTrigger className="min-h-11 min-w-0 whitespace-normal px-1 text-center [overflow-wrap:anywhere] sm:px-4" value="activity">{t("Activity")}</TabsTrigger>
              <TabsTrigger className="min-h-11 min-w-0 whitespace-normal px-1 text-center [overflow-wrap:anywhere] sm:px-4" value="privacy">{t("Privacy")}</TabsTrigger>
            </TabsList>

            <TabsContent value="about" className="mt-3">
              <div className="grid gap-3 md:grid-cols-2">
                <section className="glass min-w-0 rounded-2xl p-4 sm:p-5">
                  <h2 className="mb-3 text-sm font-semibold">{t("Bio card")}</h2>
                  <p dir="auto" className="whitespace-pre-line text-start text-sm text-muted-foreground [overflow-wrap:anywhere]">
                    {user?.bio || t("No bio yet.")}
                  </p>
                </section>

                <section className="glass min-w-0 rounded-2xl p-4 sm:p-5">
                  <h2 className="mb-3 text-sm font-semibold">{t("Links")}</h2>
                  <div className="space-y-2">
                    {user?.links?.website && (
                      <LinkRow
                        icon={<Globe />}
                        label={t("Personal site")}
                        sub={user.links.website}
                        url={user.links.website}
                      />
                    )}
                    {user?.links?.github && (
                      <LinkRow
                        icon={<Github />}
                        label="GitHub"
                        sub={`@${user.links.github}`}
                        url={user.links.github}
                      />
                    )}
                    {user?.links?.twitter && (
                      <LinkRow
                        icon={<Twitter />}
                        label="X"
                        sub={`@${user.links.twitter}`}
                        url={user.links.twitter}
                      />
                    )}
                    {user?.links?.spotify && (
                      <LinkRow
                        icon={<Music />}
                        label="Spotify"
                        sub={`${t("Now playing:")} ${user.links.spotify}`}
                        url={user.links.spotify}
                        pulse
                      />
                    )}
                    {!user?.links?.website &&
                      !user?.links?.github &&
                      !user?.links?.twitter &&
                      !user?.links?.spotify && (
                        <p className="text-xs text-muted-foreground py-2">
                          {t("No links yet — add some from Edit profile.")}
                        </p>
                      )}
                  </div>
                </section>
              </div>
            </TabsContent>

            <TabsContent value="activity" className="mt-3">
              <div className="glass rounded-2xl p-5 space-y-3">
                <p className="text-sm text-muted-foreground">{t("No activity yet.")}</p>
              </div>
            </TabsContent>

            <TabsContent value="privacy" className="mt-3">
              <div className="glass rounded-2xl p-5 space-y-2">
                <PrivacyRow
                  icon={<Lock />}
                  label={t("Last seen")}
                  sub={privacy.lastSeen ? t("Visible to people you chat with") : t("Hidden")}
                  checked={privacy.lastSeen}
                  disabled={privacyStatus !== "ready" && privacyStatus !== "error"}
                  onCheckedChange={(value) => togglePrivacy("lastSeen", value)}
                />
                <PrivacyRow
                  icon={<Shield />}
                  label={t("Profile photo")}
                  sub={privacy.profilePhoto ? t("Visible to people you chat with") : t("Hidden")}
                  checked={privacy.profilePhoto}
                  disabled={privacyStatus !== "ready" && privacyStatus !== "error"}
                  onCheckedChange={(value) => togglePrivacy("profilePhoto", value)}
                />
                <p
                  role={privacyStatus === "error" ? "alert" : "status"}
                  className={cn(
                    "px-1 pt-1 text-[11px]",
                    privacyStatus === "error" ? "text-rose-400" : "text-muted-foreground"
                  )}
                >
                  {privacyStatus === "idle" && t("Waiting for your account…")}
                  {privacyStatus === "loading" && t("Loading private account settings…")}
                  {privacyStatus === "saving" && t("Saving securely…")}
                  {privacyStatus === "ready" && t("Synced to your account")}
                  {privacyStatus === "error" && t(privacyError ?? "Privacy settings could not be synced.")}
                </p>
              </div>
            </TabsContent>
          </Tabs>
      <EditProfileDialog open={editOpen} onOpenChange={setEditOpen} />
      {user && (
        <>
          <ShareProfileDialog
            profile={user}
            open={shareOpen}
            onOpenChange={setShareOpen}
          />
          <QrProfileDialog
            profile={user}
            open={qrOpen}
            onOpenChange={setQrOpen}
          />
        </>
      )}
    </div>
  );
}

function LinkRow({
  icon,
  label,
  sub,
  url,
  pulse
}: {
  icon: React.ReactNode;
  label: string;
  sub: string;
  /** Target URL — rendered as an `<a>` so the whole row opens it in a new
   *  tab. When missing the row falls back to a plain non-interactive div. */
  url?: string;
  pulse?: boolean;
}) {
  const content = (
    <>
      <div className="size-9 shrink-0 rounded-lg bg-foreground/10 grid place-items-center [&_svg]:size-4">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{sub}</div>
      </div>
      {pulse && <span className="size-2 shrink-0 rounded-full bg-emerald-400" />}
    </>
  );

  if (url) {
    // Normalize bare handles like "github.com/foo" into full URLs so the
    // browser doesn't treat them as same-origin paths.
    const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="glass-subtle flex items-center gap-3 rounded-xl p-2 transition-[filter] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:brightness-110"
      >
        {content}
      </a>
    );
  }

  return (
    <div className="flex items-center gap-3 p-2 rounded-xl glass-subtle">
      {content}
    </div>
  );
}

function PrivacyRow({
  icon,
  label,
  sub,
  checked,
  disabled = false,
  onCheckedChange
}: {
  icon: React.ReactNode;
  label: string;
  sub: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-3 p-2 rounded-xl glass-subtle">
      <div className="size-9 shrink-0 rounded-lg bg-foreground/10 grid place-items-center [&_svg]:size-4">{icon}</div>
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <div className="text-sm font-medium">{label}</div>
        <div className="text-[11px] text-muted-foreground">{sub}</div>
      </div>
      <Switch
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
      />
    </div>
  );
}
