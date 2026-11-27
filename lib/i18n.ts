"use client";

import * as React from "react";
import { useSettingsStore } from "@/store/use-settings-store";
import {
  LANGUAGE_BROADCAST_CHANNEL,
  normalizeLanguageCode,
  type SupportedLanguage
} from "@/lib/languages";
import { loadDictionary, type TranslationDictionary } from "@/lib/translations";

/**
 * Lightweight i18n. English strings double as the lookup keys, so any string
 * not present in a dictionary falls back to English automatically. New screens
 * adopt translations incrementally by calling `t("English string")` and adding
 * the key to each language dictionary.
 */

export { RTL_LANGS } from "@/lib/languages";

interface Locale {
  language: SupportedLanguage;
  dictionary: TranslationDictionary | null;
}

const LocaleContext = React.createContext<Locale>({
  language: "en",
  dictionary: null
});

export function LanguageProvider({
  initialLanguage,
  initialDictionary,
  children
}: {
  initialLanguage: SupportedLanguage | null;
  initialDictionary: TranslationDictionary | null;
  children: React.ReactNode;
}) {
  const [ready, setReady] = React.useState(false);
  const bootstrapLanguage = initialLanguage ?? "en";
  const [locale, setLocale] = React.useState<Locale>({
    language: bootstrapLanguage,
    dictionary: initialDictionary
  });
  const savedLanguage = useSettingsStore((state) => state.language);
  const preferredLanguage = ready
    ? normalizeLanguageCode(savedLanguage) ?? "en"
    : bootstrapLanguage;

  React.useEffect(() => {
    let active = true;
    const channel =
      typeof BroadcastChannel === "undefined"
        ? null
        : new BroadcastChannel(LANGUAGE_BROADCAST_CHANNEL);

    const handleLanguage = (event: MessageEvent<unknown>) => {
      const language = normalizeLanguageCode(event.data);
      if (language && useSettingsStore.getState().language !== language) {
        useSettingsStore.getState().setLanguage(language);
      }
    };

    channel?.addEventListener("message", handleLanguage);
    const unsubscribe = useSettingsStore.subscribe((state, previousState) => {
      if (state.language !== previousState.language) {
        channel?.postMessage(state.language);
      }
    });

    const initialize = async () => {
      await useSettingsStore.persist.rehydrate();
      if (!active) return;

      const savedLanguage = normalizeLanguageCode(
        useSettingsStore.getState().language
      );
      if (initialLanguage && initialLanguage !== savedLanguage) {
        useSettingsStore.setState({ language: initialLanguage });
      } else if (!initialLanguage && savedLanguage && savedLanguage !== "en") {
        useSettingsStore.getState().setLanguage(savedLanguage);
      }
      setReady(true);
    };

    void initialize();

    return () => {
      active = false;
      unsubscribe();
      channel?.removeEventListener("message", handleLanguage);
      channel?.close();
    };
  }, [initialLanguage]);

  React.useEffect(() => {
    if (preferredLanguage === locale.language) return;

    if (preferredLanguage === bootstrapLanguage) {
      setLocale({ language: bootstrapLanguage, dictionary: initialDictionary });
      return;
    }

    let current = true;
    void loadDictionary(preferredLanguage)
      .then((dictionary) => {
        if (current) setLocale({ language: preferredLanguage, dictionary });
      })
      .catch(() => {
        // Keep the current language and direction if its replacement failed to load.
      });

    return () => { current = false; };
  }, [bootstrapLanguage, initialDictionary, locale.language, preferredLanguage]);

  return React.createElement(LocaleContext.Provider, { value: locale }, children);
}

export function useLanguage(): SupportedLanguage {
  return React.useContext(LocaleContext).language;
}

export type TranslationValues = Record<string, string | number>;

function interpolate(value: string, values?: TranslationValues): string {
  if (!values) return value;
  return value.replace(/\{([A-Za-z0-9_]+)\}/g, (placeholder, name: string) =>
    Object.prototype.hasOwnProperty.call(values, name)
      ? String(values[name])
      : placeholder
  );
}

/** Hook returning a memoised `t()` bound to the current language setting. */
export function useT() {
  const { dictionary } = React.useContext(LocaleContext);
  return React.useCallback(
    (key: string, values?: TranslationValues) => {
      if (typeof key !== "string") return "";
      const translated = dictionary && Object.hasOwn(dictionary, key)
        ? dictionary[key]
        : key;
      return interpolate(translated, values);
    },
    [dictionary]
  );
}
