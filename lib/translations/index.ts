import type { SupportedLanguage } from "@/lib/languages";

export type TranslationDictionary = Record<string, string>;

const languages = {
  ar: () => import("./ar"),
  hi: () => import("./hi"),
  ja: () => import("./ja"),
  mr: () => import("./mr"),
  pt: () => import("./pt"),
  ru: () => import("./ru"),
  tr: () => import("./tr"),
  zh: () => import("./zh")
};

export async function loadDictionary(language: SupportedLanguage): Promise<TranslationDictionary | null> {
  if (language === "en") return null;
  return (await languages[language]()).default;
}
