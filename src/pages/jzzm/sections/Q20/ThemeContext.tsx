import { createContext, useContext } from "react";

export type Item = {
  name: string;
  age: number;
};

export type Theme = {
  mode: "light" | "dark";
  label: string;
  toggle: () => void;
  items: Item[];
  addName: (name: string, age: number) => void;
};

export const ThemeCtx = createContext<Theme>({
  mode: "light",
  label: "浅色",
  toggle: () => {},
  items: [],
  addName: () => {},
});

/** 深层消费者用：无 props，跨层读 Theme（含方法与名单） */
export function useTheme() {
  return useContext(ThemeCtx);
}
