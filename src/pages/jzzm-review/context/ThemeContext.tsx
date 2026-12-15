import React, {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type ReviewTheme = "light" | "dark";

interface ThemeContextValue {
  theme: ReviewTheme;
  setTheme: (t: ReviewTheme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ReviewTheme>("light");

  // Q20：value 用 useMemo 稳定引用，避免无关重渲导致全体消费者刷新
  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      setTheme,
      toggleTheme: () => setTheme((t) => (t === "light" ? "dark" : "light")),
    }),
    [theme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useReviewTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useReviewTheme must be used within ThemeProvider");
  }
  return ctx;
}
