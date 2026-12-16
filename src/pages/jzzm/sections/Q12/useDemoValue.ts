import { useState } from "react";

/** 简易泛型 hook 示意（对照 useDebounce&lt;T&gt;） */
export function useDemoValue<T>(initial: T) {
  const [value, setValue] = useState<T>(initial);
  return [value, setValue] as const;
}
