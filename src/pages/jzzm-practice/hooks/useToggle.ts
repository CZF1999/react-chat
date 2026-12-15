import { useCallback, useState } from "react";

/** 封装布尔开关（Q21）。请补全函数式更新（Q14）。 */
export function useToggle(initial = false) {
  const [on, setOn] = useState(initial);

  /* FILL:Q14/Q21 — 实现 toggle：基于旧值取反（函数式 setOn） */
  const toggle = useCallback(() => {
    throw new Error("FILL Q14/Q21: toggle");
  }, []);

  /* FILL:Q14/Q21 — setTrue / setFalse */
  const setTrue = useCallback(() => {
    throw new Error("FILL Q14/Q21: setTrue");
  }, []);

  const setFalse = useCallback(() => {
    throw new Error("FILL Q14/Q21: setFalse");
  }, []);

  return { on, toggle, setTrue, setFalse, setOn };
}
