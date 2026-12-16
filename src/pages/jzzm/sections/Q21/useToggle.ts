import { useState } from "react";

/** 好 Hook：只封装有状态行为，输入输出清晰，不含 UI */
export function useToggle(initial = false) {
  const [on, setOn] = useState(initial);
  const toggle = () => setOn((v) => !v);
  const setTrue = () => setOn(true);
  const setFalse = () => setOn(false);
  return { on, toggle, setTrue, setFalse } as const;
}
