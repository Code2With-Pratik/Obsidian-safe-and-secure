"use client";

import * as React from "react";
import { Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { applyGlassIntensity, DEFAULT_GLASS_INTENSITY } from "@/lib/glass";
import { RTL_LANGS, useLanguage, useT } from "@/lib/i18n";
import { useSettingsStore } from "@/store/use-settings-store";

export function GlassIntensitySetting() {
  const t = useT();
  const language = useLanguage();
  const committed = useSettingsStore((state) => state.glass);
  const commit = useSettingsStore((state) => state.setGlass);
  const [preview, setPreview] = React.useState<number | null>(null);
  const dragging = React.useRef(false);
  const intensity = preview ?? committed;
  const percent = new Intl.NumberFormat(language, { style: "percent" }).format(intensity / 100);
  const level = intensity < 34 ? t("Subtle") : intensity < 67 ? t("Balanced") : t("Rich");
  const label = t("Glass intensity");

  React.useEffect(() => () => {
    applyGlassIntensity(useSettingsStore.getState().glass);
  }, []);

  function previewValue(value: number[]) {
    if (!dragging.current) return;
    const next = value[0];
    setPreview(next);
    applyGlassIntensity(next);
  }

  function commitValue(next: number) {
    commit(next);
    setPreview(null);
    applyGlassIntensity(next);
  }

  function endPreview() {
    dragging.current = false;
    setPreview(null);
    applyGlassIntensity(useSettingsStore.getState().glass);
  }

  return (
    <section aria-label={label} className="glass overflow-hidden rounded-2xl p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{label}</h2>
        <span aria-hidden="true" className="rounded-lg border px-2.5 py-1 text-sm font-semibold tabular-nums">
          {percent}
        </span>
      </div>
      <Slider
        value={[intensity]}
        onValueChange={previewValue}
        onValueCommit={([next]) => commitValue(next)}
        onPointerDown={() => { dragging.current = true; }}
        onPointerUp={endPreview}
        onPointerCancel={endPreview}
        min={0}
        max={100}
        step={1}
        dir={RTL_LANGS.has(language) ? "rtl" : "ltr"}
        thumbLabel={label}
        thumbValueText={`${percent} · ${level}`}
        className="min-h-11"
      />
      <div aria-hidden="true" className="flex justify-between gap-2 text-xs text-muted-foreground">
        <span>{t("Subtle")}</span>
        <span>{t("Balanced")}</span>
        <span>{t("Rich")}</span>
      </div>
      <div className="relative isolate mt-4 overflow-hidden rounded-xl bg-gradient-to-br from-indigo-500 via-violet-400 to-teal-400 p-4 dark:from-indigo-800 dark:via-violet-600 dark:to-teal-600">
        <div aria-hidden="true" className="pointer-events-none absolute -top-9 start-1/2 size-40 rounded-full border-[18px] border-white/40" />
        <div className="glass-floating relative mx-auto flex max-w-xs items-center gap-3 rounded-xl px-3 py-2.5">
          <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-foreground/10">
            <Layers aria-hidden="true" className="size-[18px]" />
          </div>
          <div className="min-w-0 break-words">
            <div className="text-sm font-semibold">{t("Preview")}</div>
            <div className="text-xs text-muted-foreground">{level}</div>
          </div>
        </div>
      </div>
      <Button
        type="button"
        variant="ghost"
        className="mt-2 min-h-11 whitespace-normal text-xs"
        onClick={() => commitValue(DEFAULT_GLASS_INTENSITY)}
      >
        {t("Reset to default")}
      </Button>
    </section>
  );
}
