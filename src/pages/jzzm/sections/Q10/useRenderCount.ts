import { useRef } from "react";

export function useRenderCount(label: string) {
  const countRef = useRef(0);
  countRef.current += 1;
  return `${label} 渲染 #${countRef.current}`;
}
