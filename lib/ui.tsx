"use client";

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  THEME_STORAGE_KEY,
  themeFromPreference,
  type Theme,
  type ThemePreference,
} from "./theme";

export type Lang = "ar" | "en";
export type { Theme, ThemePreference };

type UiContextValue = {
  lang: Lang;
  theme: Theme;
  dir: "rtl" | "ltr";
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  toggleTheme: (options?: { persist?: boolean }) => void;
  applySiteThemePreference: (preference: ThemePreference) => void;
};

const UiContext = createContext<UiContextValue | null>(null);
const THEME_EVENT = "wanas-theme";
const subscribeHydrated = () => () => undefined;

function readStoredTheme(): Theme | null {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* ignore */
  }
  return null;
}

function subscribeStoredTheme(onStoreChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY || event.key === null) onStoreChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_EVENT, onStoreChange);
  };
}

function subscribeSystemTheme(onStoreChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onStoreChange);
  return () => media.removeEventListener("change", onStoreChange);
}

function getSystemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function writeStoredTheme(theme: Theme | null) {
  try {
    if (theme) localStorage.setItem(THEME_STORAGE_KEY, theme);
    else localStorage.removeItem(THEME_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function UiProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>("ar");
  const [sitePref, setSitePref] = useState<ThemePreference>("light");
  const [ephemeralTheme, setEphemeralTheme] = useState<Theme | null>(null);
  const hydrated = useSyncExternalStore(
    subscribeHydrated,
    () => true,
    () => false,
  );
  const storedTheme = useSyncExternalStore<Theme | null>(
    subscribeStoredTheme,
    readStoredTheme,
    () => null,
  );
  const systemTheme = useSyncExternalStore<Theme>(
    subscribeSystemTheme,
    getSystemTheme,
    () => "light",
  );

  let theme: Theme = "light";
  if (ephemeralTheme) theme = ephemeralTheme;
  else if (storedTheme === "light" || storedTheme === "dark") theme = storedTheme;
  else if (hydrated && sitePref === "system") theme = systemTheme;
  else if (hydrated) theme = themeFromPreference(sitePref);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "ar" ? "rtl" : "ltr";
    root.classList.toggle("dark", theme === "dark");
    root.classList.toggle("light", theme === "light");
  }, [lang, theme]);

  const toggleTheme = useCallback(
    (options?: { persist?: boolean }) => {
      const persist = options?.persist !== false;
      const next = theme === "dark" ? "light" : "dark";
      if (persist) {
        setEphemeralTheme(null);
        writeStoredTheme(next);
        return;
      }
      setEphemeralTheme(next);
    },
    [theme],
  );

  const value = useMemo<UiContextValue>(
    () => ({
      lang,
      theme,
      dir: lang === "ar" ? "rtl" : "ltr",
      setLang,
      toggleLang: () => setLang((current) => (current === "ar" ? "en" : "ar")),
      toggleTheme,
      applySiteThemePreference: setSitePref,
    }),
    [lang, theme, toggleTheme],
  );

  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useUi() {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error("useUi must be used within UiProvider");
  return ctx;
}

export function pick<T extends { ar: string; en: string }>(
  copy: T,
  lang: Lang,
) {
  return lang === "ar" ? copy.ar : copy.en;
}
