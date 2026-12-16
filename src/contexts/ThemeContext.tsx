"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";

export type ThemeMode = "default" | "winter";

const THEME_STORAGE_KEY = "techraj_theme";
const THEME_EVENT = "techraj-theme-change";

let memoryTheme: ThemeMode | null = null;

function readClientTheme(): ThemeMode {
  if (typeof window === "undefined") return "default";
  if (memoryTheme !== null) return memoryTheme;
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "winter"
      ? "winter"
      : "default";
  } catch {
    return document.documentElement.dataset.theme === "winter"
      ? "winter"
      : "default";
  }
}

function subscribeTheme(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === THEME_STORAGE_KEY) {
      memoryTheme =
        e.newValue === "winter" ? "winter" : e.newValue === "default" ? "default" : null;
      callback();
    }
  };
  const onCustom = () => callback();
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_EVENT, onCustom);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_EVENT, onCustom);
  };
}

function getServerSnapshot(): ThemeMode {
  return "default";
}

function applyThemeToDocument(mode: ThemeMode) {
  if (typeof document === "undefined") return;
  if (mode === "winter") {
    document.documentElement.dataset.theme = "winter";
  } else {
    delete document.documentElement.dataset.theme;
  }
}

interface ThemeContextValue {
  theme: ThemeMode;
  isWinter: boolean;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    readClientTheme,
    getServerSnapshot,
  );

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const setTheme = useCallback((next: ThemeMode) => {
    memoryTheme = next;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota / private mode failures
    }
    applyThemeToDocument(next);
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  const toggleTheme = useCallback(() => {
    const current = readClientTheme();
    setTheme(current === "winter" ? "default" : "winter");
  }, [setTheme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isWinter: theme === "winter",
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used inside a ThemeProvider");
  }
  return ctx;
}
