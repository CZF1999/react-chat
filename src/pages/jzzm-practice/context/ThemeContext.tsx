import React, {
  createContext,
  useContext,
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

  const toggleTheme = () =>
    setTheme((t) => (t === "light" ? "dark" : "light"));

  /**
   * FILL:Q20 — 用 useMemo 稳定 value，依赖 [theme]。
   * 当前每次 render 都新建对象（反例），请改成 useMemo(() => ({ ... }), [theme])。
   */
  const value: ThemeContextValue = {
    theme,
    setTheme,
    toggleTheme,
  };

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useReviewTheme(): ThemeContextValue {
  /* FILL:Q20 — 改为 useContext(ThemeContext)，无 ctx 时抛错 */
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("FILL Q20: useReviewTheme — 补全 useContext 后删除这行？若已写 useContext 则保留无 Provider 校验");
  }
  return ctx;
}
