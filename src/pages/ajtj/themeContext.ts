// src/pages/ajtj/themeContext.ts
import { createContext } from "react";

/** @interview Q20 | Context 跨层传主题，避免 props drilling；高频数据更适合状态库 · react-interview-prep.md */
/** @interview Q31 | 小范围低频跨层 → Context；对比 Zustand/RTK 选型 · react-interview-prep.md */
// 1. 定义一个接口，包含你需要传递的多个值
export interface ThemeContextType {
  theme: string;
  fontSize: number;
  primaryColor: string;
  // 可以继续添加其他需要的值...
}

// 2. 将接口作为泛型传入，并提供一个默认的初始值对象
export const ThemeContext = createContext<ThemeContextType>({
  theme: "light",
  fontSize: 16,
  primaryColor: "#000000",
}); 