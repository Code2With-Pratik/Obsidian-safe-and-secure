"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  MessageCircle,
  Ghost,
  Phone,
  Folder,
  User2
} from "@/components/animate-ui/icons";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const items = [
  { href: "/chats", label: "Chats", icon: MessageCircle },
  { href: "/ghost-rooms", label: "Ghost", icon: Ghost },
  { href: "/calls", label: "Calls", icon: Phone },
  { href: "/files", label: "Vault", icon: Folder },
  { href: "/profile", label: "Me", icon: User2 }
];

export function MobileNav() {
  const pathname = usePathname();
  const t = useT();

  return (
    <nav aria-label={t("Navigation")} className="md:hidden fixed bottom-[calc(0.625rem+env(safe-area-inset-bottom,0px))] inset-x-2 z-40 rounded-2xl glass-floating px-1 py-1.5">
      <div className="grid grid-cols-5 items-center">
        {items.map((it) => {
          const active = pathname?.startsWith(it.href);
          return (
            <Link
              key={it.href}
              href={it.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                active ? "text-foreground" : "text-muted-foreground"
              )}
            >
              {active && (
                <motion.span
                  layoutId="mobile-active"
                  className="absolute inset-0 rounded-xl bg-foreground/[0.06]"
                  transition={{ type: "spring", stiffness: 300, damping: 28 }}
                />
              )}
              <it.icon aria-hidden="true" className="relative size-5 shrink-0" />
              <span className="relative w-full truncate text-center text-[10px] font-medium">{t(it.label)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
