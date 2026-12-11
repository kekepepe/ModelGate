import { create } from "zustand";

const PREFERENCES_STORAGE_KEY = "modelgate.preferences";

export type Theme = "light" | "dark";
export type Language = "en" | "zh";

export type PreferencesState = {
  theme: Theme;
  language: Language;
  setTheme: (theme: Theme) => void;
  setLanguage: (language: Language) => void;
};

type PersistedPreferences = {
  theme?: unknown;
  language?: unknown;
};

function readPreferencesFromStorage(): Pick<PreferencesState, "theme" | "language"> {
  if (typeof window === "undefined") {
    return { theme: "light", language: "en" };
  }
  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return { theme: "light", language: "en" };
    const parsed = JSON.parse(raw) as PersistedPreferences;
    const theme: Theme = parsed?.theme === "dark" ? "dark" : "light";
    const language: Language = parsed?.language === "zh" ? "zh" : "en";
    return { theme, language };
  } catch {
    return { theme: "light", language: "en" };
  }
}

function writePreferencesToStorage(state: Pick<PreferencesState, "theme" | "language">) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ theme: state.theme, language: state.language }),
    );
  } catch {
    // localStorage may be unavailable (private mode, quota) — preferences stay
    // in-memory for the session and reset on next reload.
  }
}

export const usePreferencesStore = create<PreferencesState>((set) => {
  const initial = readPreferencesFromStorage();
  return {
    theme: initial.theme,
    language: initial.language,
    setTheme: (theme) =>
      set((state) => {
        if (state.theme === theme) return state;
        const next = { theme };
        writePreferencesToStorage({ ...state, ...next });
        return next;
      }),
    setLanguage: (language) =>
      set((state) => {
        if (state.language === language) return state;
        const next = { language };
        writePreferencesToStorage({ ...state, ...next });
        return next;
      }),
  };
});

export const PREFERENCES_STORAGE_KEY_NAME = PREFERENCES_STORAGE_KEY;
