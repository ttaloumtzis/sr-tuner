import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { builtinThemes, type Theme, type ThemeColors } from "./themeConstants";

export type ThemeMode = "light" | "dark" | "custom";

export { type ThemeColors, type Theme } from "./themeConstants";

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  Object.entries(theme.colors).forEach(([key, value]) => {
    root.style.setProperty(`--${key}`, value);
  });
}

interface ThemeState {
  themes: Theme[];
  activeThemeId: string;
  customThemeDraft: ThemeColors | null;
  settingsOpen: boolean;

  setActiveTheme: (id: string) => void;
  addCustomTheme: (name: string, colors: ThemeColors) => void;
  deleteCustomTheme: (id: string) => void;
  setCustomThemeDraft: (colors: ThemeColors | null) => void;
  resetCustomThemeDraft: () => void;
  getActiveTheme: () => Theme | undefined;
  getTheme: (id: string) => Theme | undefined;
  setSettingsOpen: (open: boolean) => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      themes: builtinThemes,
      activeThemeId: "dark",
      customThemeDraft: null,
      settingsOpen: false,

      setActiveTheme: (id) => {
        const theme = get().themes.find((t) => t.id === id);
        if (theme) {
          applyTheme(theme);
          set({ activeThemeId: id });
        }
      },

      addCustomTheme: (name, colors) => {
        const id = `custom-${crypto.randomUUID()}`;
        const theme: Theme = {
          id,
          name,
          mode: "custom",
          colors,
          isBuiltin: false,
        };
        set((state) => {
          applyTheme(theme);
          return { themes: [...state.themes, theme], activeThemeId: id, customThemeDraft: null };
        });
      },

      deleteCustomTheme: (id) => {
        set((state) => {
          const theme = state.themes.find((t) => t.id === id);
          if (!theme || theme.isBuiltin) return state;
          const newThemes = state.themes.filter((t) => t.id !== id);
          let newActive = state.activeThemeId;
          if (state.activeThemeId === id) {
            newActive = "dark";
            const darkTheme = newThemes.find((t) => t.id === "dark") ?? builtinThemes[0];
            applyTheme(darkTheme);
          }
          return { themes: newThemes, activeThemeId: newActive };
        });
      },

      setCustomThemeDraft: (colors) => set({ customThemeDraft: colors }),
      resetCustomThemeDraft: () => set({ customThemeDraft: null }),
      setSettingsOpen: (open) => set({ settingsOpen: open }),

      getActiveTheme: () => get().themes.find((t) => t.id === get().activeThemeId),
      getTheme: (id: string) => get().themes.find((t) => t.id === id),
    }),
    {
      name: "sr-tuner-theme",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        themes: state.themes.filter((t) => !t.isBuiltin),
        activeThemeId: state.activeThemeId,
        customThemeDraft: state.customThemeDraft,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.themes = [...builtinThemes, ...state.themes];
          // Don't applyTheme here - let setActiveTheme handle it after hydration
          const active = state.themes.find((t) => t.id === state.activeThemeId);
          if (!active) {
            state.activeThemeId = builtinThemes[0].id;
          }
        }
      },
    }
  )
);