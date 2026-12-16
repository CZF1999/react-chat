import { create } from "zustand";

/** 教学用迷你 Zustand，不污染业务 store */
type DemoZustand = {
  count: number;
  inc: () => void;
};

export const useDemoZustand = create<DemoZustand>((set) => ({
  count: 0,
  inc: () => set((s) => ({ count: s.count + 1 })),
}));
