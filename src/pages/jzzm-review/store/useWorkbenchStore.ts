import { create } from "zustand";

/** Q31/Q32：跨区块客户端状态（选中、视图偏好）用 Zustand */
type WorkbenchState = {
  selectedIds: string[];
  dense: boolean;
  toggleSelect: (id: string) => void;
  setSelectedIds: (ids: string[]) => void;
  clearSelected: () => void;
  toggleDense: () => void;
};

export const useWorkbenchStore = create<WorkbenchState>((set) => ({
  selectedIds: [],
  dense: false,
  toggleSelect: (id) =>
    set((s) => ({
      selectedIds: s.selectedIds.includes(id)
        ? s.selectedIds.filter((x) => x !== id)
        : [...s.selectedIds, id],
    })),
  setSelectedIds: (ids) => set({ selectedIds: ids }),
  clearSelected: () => set({ selectedIds: [] }),
  toggleDense: () => set((s) => ({ dense: !s.dense })),
}));
