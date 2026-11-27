"use client";

import Link from "next/link";
import {
  ArrowRight,
  MessagesSquare,
  Shapes,
  ShieldCheck,
  Sparkles,
  Video
} from "@/components/animate-ui/icons";
import { Button } from "@/components/ui/button";
import { StaticNovaMascot } from "@/components/nova-mascot-art";
import { LanguageThemeSwitcher } from "@/components/language-theme-switcher";
import { useT } from "@/lib/i18n";

export default function SplashPage() {
  const t = useT();
  return (
    <main className="relative bg-background">
      <LanguageThemeSwitcher />
      <section className="grid min-h-dvh place-items-center px-6 py-20" aria-labelledby="home-title">
        <div className="max-w-3xl text-center">
          <div className="mx-auto">
            <StaticNovaMascot size={96} />
          </div>

          <h1
            id="home-title"
            className="mt-10 text-3xl md:text-5xl font-display font-semibold tracking-tight text-balance"
          >
            <span className="neon-text">Obsidian Safe &amp; Secure</span>
            <span className="mt-4 block font-sans text-lg font-normal leading-relaxed tracking-normal text-muted-foreground md:text-xl">
              {t("Messaging:")} {t("the future of secure communication")}.
            </span>
          </h1>

          <p className="mt-6 text-lg md:text-xl text-muted-foreground text-balance">
            {t("Private chats, voice and video calls, ghost rooms, stories, communities, whiteboards and secure files — one luminous workspace for the people, ideas and conversations that matter.")}
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="xl" variant="gradient" className="group">
              <Link href="/onboarding">
                {t("Enter Obsidian")}
                <ArrowRight className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1" />
              </Link>
            </Button>
            <Button asChild size="xl" variant="glass" className="group h-auto min-h-14 whitespace-normal py-3">
              <Link href="/login">
                <Sparkles className="mr-1 motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:rotate-12 motion-safe:group-hover:scale-110" />
                {t("I already have an account")}
              </Link>
            </Button>
          </div>

          <div className="mt-16 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-emerald-400" />
              {t("End-to-end encrypted")}
            </span>
            <span aria-hidden="true">·</span>
            <span>{t("No tracking")}</span>
            <span aria-hidden="true">·</span>
            <span>{t("Open standards")}</span>
          </div>
        </div>
      </section>

      <section
        className="border-t border-border/60 bg-card/20 px-6 py-20"
        aria-labelledby="platform-overview"
      >
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-readable-accent">
              {t("One connected communication platform")}
            </p>
            <h2
              id="platform-overview"
              className="mt-4 text-3xl font-display font-semibold tracking-tight md:text-5xl"
            >
              {t("Talk, create, and collaborate without changing context.")}
            </h2>
            <p className="mt-5 text-base leading-7 text-muted-foreground md:text-lg">
              {t("Obsidian Safe & Secure messaging combines everyday communication with creative and collaborative tools. Conversations, live calls, shared media, communities, visual planning, and protected files remain connected through one account and one consistent interface.")}
            </p>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <article className="group glass rounded-3xl p-6 transition-colors hover:border-primary/40">
              <div className="mb-5 grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary transition-colors group-hover:bg-primary/15">
                <MessagesSquare
                  aria-hidden="true"
                  className="size-6 motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:scale-110"
                />
              </div>
              <h3 className="font-semibold">{t("Real-time conversations")}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {t("Exchange direct, group, channel, and secret messages with presence, typing indicators, reactions, replies, polls, attachments, and scheduled delivery.")}
              </p>
            </article>
            <article className="group glass rounded-3xl p-6 transition-colors hover:border-primary/40">
              <div className="mb-5 grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary transition-colors group-hover:bg-primary/15">
                <Video
                  aria-hidden="true"
                  className="size-6 motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:rotate-6 motion-safe:group-hover:scale-110"
                />
              </div>
              <h3 className="font-semibold">{t("Calls and shared moments")}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {t("Move from a conversation into a LiveKit-powered voice or video call, then share stories, media, music, and updates without leaving the platform.")}
              </p>
            </article>
            <article className="group glass rounded-3xl p-6 transition-colors hover:border-primary/40">
              <div className="mb-5 grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary transition-colors group-hover:bg-primary/15">
                <Shapes
                  aria-hidden="true"
                  className="size-6 motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:rotate-12 motion-safe:group-hover:scale-110"
                />
              </div>
              <h3 className="font-semibold">{t("Spaces for collaboration")}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {t("Build communities, join ephemeral ghost rooms, and turn ideas into shared diagrams with a collaborative whiteboard designed for active teams.")}
              </p>
            </article>
            <article className="group glass rounded-3xl p-6 transition-colors hover:border-primary/40">
              <div className="mb-5 grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary transition-colors group-hover:bg-primary/15">
                <ShieldCheck
                  aria-hidden="true"
                  className="size-6 motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:scale-110"
                />
              </div>
              <h3 className="font-semibold">{t("Privacy-conscious by design")}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {t("Authentication, row-level data controls, secure transport, explicit privacy guidance, and a protected file vault help keep personal work organized.")}
              </p>
            </article>
          </div>

          <nav
            aria-label={t("Learn more about Obsidian")}
            className="mt-12 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm"
          >
            <Link href="/about" className="text-readable-accent hover:underline">{t("About Obsidian")}</Link>
            <Link href="/contact" className="text-readable-accent hover:underline">{t("Contact & support")}</Link>
            <Link href="/privacy" className="text-readable-accent hover:underline">{t("Privacy")}</Link>
            <Link href="/terms" className="text-readable-accent hover:underline">{t("Terms")}</Link>
            <a href="/llms.txt" className="text-readable-accent hover:underline">{t("Agent instructions")}</a>
          </nav>
        </div>
      </section>
    </main>
  );
}
