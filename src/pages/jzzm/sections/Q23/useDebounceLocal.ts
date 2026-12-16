import { useEffect, useState } from "react";

/** 手写版：与 src/hooks/useDebounce.ts 同思路 */
export function useDebounceLocal<T>(value: T, delay: number) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);
  return debouncedValue;
}
