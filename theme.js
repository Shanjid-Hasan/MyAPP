import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const CURRENCY = "৳"; // Taka

const THEME_KEY = "myapp_theme_v1";

export const lightColors = {
  background: "#F5F7FA",
  card: "#FFFFFF",
  primary: "#2563EB",
  text: "#111827",
  muted: "#6B7280",
  border: "#E5E7EB",
  danger: "#DC2626",
  owe: "#DC2626", // দেনা (I owe)
  owed: "#16A34A", // পাওনা (owed to me)
};

export const darkColors = {
  background: "#0F172A",
  card: "#1E293B",
  primary: "#3B82F6",
  text: "#F1F5F9",
  muted: "#94A3B8",
  border: "#334155",
  danger: "#EF4444",
  owe: "#EF4444",
  owed: "#1FA855",
};

const ThemeContext = createContext({
  mode: "light",
  isDark: false,
  colors: lightColors,
  toggle: () => {},
});

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState("light");

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY)
      .then((v) => {
        if (v === "dark" || v === "light") setMode(v);
      })
      .catch(() => {});
  }, []);

  const toggle = useCallback(() => {
    const next = mode === "dark" ? "light" : "dark";
    setMode(next);
    AsyncStorage.setItem(THEME_KEY, next).catch(() => {});
  }, [mode]);

  const value = useMemo(
    () => ({
      mode,
      isDark: mode === "dark",
      colors: mode === "dark" ? darkColors : lightColors,
      toggle,
    }),
    [mode, toggle],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
