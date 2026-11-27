export const DEFAULT_GLASS_INTENSITY = 80;

export function normalizeGlassIntensity(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(100, Math.max(0, Math.round(value)))
    : DEFAULT_GLASS_INTENSITY;
}

export function applyGlassIntensity(value: number) {
  const intensity = normalizeGlassIntensity(value) / 100;
  const root = document.documentElement;
  root.style.setProperty("--glass-intensity", String(intensity));
  root.style.setProperty("--glass-optics", String(intensity * intensity * (3 - 2 * intensity)));
}
