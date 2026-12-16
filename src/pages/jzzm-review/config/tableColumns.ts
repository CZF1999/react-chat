/** Q36：表格列配置驱动，容器只传 data，展示层按 config 渲染 */
export type CaseColumnKey =
  | "select"
  | "id"
  | "title"
  | "owner"
  | "amount"
  | "status"
  | "createdAt"
  | "localNote";

export interface CaseColumnConfig {
  key: CaseColumnKey;
  title: string;
  width?: number | string;
}

export const CASE_COLUMNS: CaseColumnConfig[] = [
  { key: "select", title: "", width: 48 },
  { key: "id", title: "案例号" },
  { key: "title", title: "标题" },
  { key: "owner", title: "负责人" },
  { key: "amount", title: "估算" },
  { key: "status", title: "状态" },
  { key: "createdAt", title: "创建时间" },
  { key: "localNote", title: "本地备注" },
];
