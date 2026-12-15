import { useCallback, useState } from "react";

/** 封装布尔开关：有状态行为，而非随便抽函数（Q21） */
export function useToggle(initial = false) {
  const [on, setOn] = useState(initial);
  const toggle = useCallback(() => setOn((v) => !v), []);
  const setTrue = useCallback(() => setOn(true), []);
  const setFalse = useCallback(() => setOn(false), []);
  return { on, toggle, setTrue, setFalse, setOn };
}
