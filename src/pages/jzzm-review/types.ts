export type CaseStatus = "draft" | "review" | "published" | "archived";

export interface CaseItem {
  id: string;
  title: string;
  owner: string;
  amount: number;
  status: CaseStatus;
  createdAt: string;
  remark?: string;
}

export interface SearchParams {
  keyword?: string;
  status?: CaseStatus | "";
  pageNum?: number;
  pageSize?: number;
}

export interface CasesResponse {
  list: CaseItem[];
  total: number;
}

export type TeachMode = {
  /** Q5：用 index 当 key */
  badKey: boolean;
  /** Q19/Q24：不稳定 props 使 memo 失效 */
  unstableProps: boolean;
  /** Q22：翻页用冻结旧搜索 */
  stalePaging: boolean;
  /** Q27：动态菜单允许未登记 path */
  allowAnyPath: boolean;
  /** Q29：列表请求不 abort */
  noAbort: boolean;
  /** Q31/Q32：选中同时写 Zustand 与本地 state */
  dualWriteSelect: boolean;
};

export type WorkbenchTab = "list" | "heavy" | string;
