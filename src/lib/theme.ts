"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

// ---------------------------------------------------------------------------
// Tema do aplicativo (claro / modo black). Persistido no localStorage para
// lembrar a escolha da equipe; na primeira abertura respeita a preferência
// do sistema. O modo black usa a paleta navy da ALDAK — nunca preto puro.
// ---------------------------------------------------------------------------

export type Theme = "light" | "dark";

interface ThemeState {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggle: () => void;
}

const systemDark =
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-color-scheme: dark)").matches;

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: systemDark ? "dark" : "light",
      setTheme: (t) => set({ theme: t }),
      toggle: () => set({ theme: get().theme === "dark" ? "light" : "dark" }),
    }),
    {
      name: "aldak-tetra-theme-v1",
      storage: createJSONStorage(() => localStorage),
    }
  )
);

/** Aplica a classe `dark` no <html> sempre que o tema muda. */
export function useThemeSync(): Theme {
  const theme = useThemeStore((s) => s.theme);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
  }, [theme]);
  return theme;
}
