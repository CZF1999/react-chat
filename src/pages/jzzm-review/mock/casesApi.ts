import type { CaseItem, CasesResponse, SearchParams } from "../types";

const TITLES = [
  "登录态透传案例",
  "列表防抖与 abort",
  "动态菜单白名单",
  "Zustand 选中同步",
  "JatButton 二次确认",
  "懒加载重面板",
  "主题 Context token",
  "列配置驱动表格",
  "Error Boundary 重置",
  "工程化清单核对",
];

const OWNERS = ["张三", "李四", "王五", "赵六", "钱七"];
const STATUSES: CaseItem["status"][] = [
  "draft",
  "review",
  "published",
  "archived",
];

function seedCases(count = 48): CaseItem[] {
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    return {
      id: `CASE-${String(n).padStart(4, "0")}`,
      title: TITLES[i % TITLES.length],
      owner: OWNERS[i % OWNERS.length],
      amount: Math.round((80 + (i % 17) * 37.5) * 100) / 100,
      status: STATUSES[i % STATUSES.length],
      createdAt: new Date(
        Date.UTC(2025, 0, 1 + (i % 28), 8 + (i % 10)),
      ).toISOString(),
      remark: i % 5 === 0 ? "优先" : undefined,
    };
  });
}

let DB: CaseItem[] = seedCases();

export function resetCasesDb() {
  DB = seedCases();
}

export function createCase(input: {
  title: string;
  owner: string;
  amount: number;
  status: CaseItem["status"];
  remark?: string;
}): CaseItem {
  const nextNum = DB.length + 1;
  const item: CaseItem = {
    id: `CASE-${String(nextNum).padStart(4, "0")}-${Date.now().toString(36)}`,
    title: input.title,
    owner: input.owner,
    amount: input.amount,
    status: input.status,
    createdAt: new Date().toISOString(),
    remark: input.remark,
  };
  DB = [item, ...DB];
  return item;
}

export function deleteCases(ids: string[]): number {
  const set = new Set(ids);
  const before = DB.length;
  DB = DB.filter((c) => !set.has(c.id));
  return before - DB.length;
}

/** Mock 列表：支持 AbortSignal */
export function fetchCases(
  params: SearchParams,
  signal?: AbortSignal,
): Promise<CasesResponse> {
  const pageNum = params.pageNum ?? 1;
  const pageSize = params.pageSize ?? 10;
  const keyword = (params.keyword ?? "").trim().toLowerCase();
  const status = params.status ?? "";

  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      if (signal?.aborted) {
        reject(new DOMException("Aborted", "AbortError"));
        return;
      }
      let list = DB;
      if (keyword) {
        list = list.filter(
          (o) =>
            o.title.toLowerCase().includes(keyword) ||
            o.id.toLowerCase().includes(keyword) ||
            o.owner.toLowerCase().includes(keyword),
        );
      }
      if (status) {
        list = list.filter((o) => o.status === status);
      }
      const total = list.length;
      const start = (pageNum - 1) * pageSize;
      resolve({
        list: list.slice(start, start + pageSize),
        total,
      });
    }, 280);

    signal?.addEventListener("abort", () => {
      window.clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
}
