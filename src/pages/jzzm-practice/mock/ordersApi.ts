import type { Order, OrdersResponse, SearchParams } from "../types";

const PRODUCTS = [
  "无线耳机 Pro",
  "机械键盘",
  "显示器 27\"",
  "移动硬盘 1T",
  "USB-C 扩展坞",
  "降噪耳罩",
  "智能手表",
  "充电宝 20000mAh",
  "摄像头 4K",
  "路由器 Wi-Fi 6",
];

const STATUSES: Order["status"][] = ["pending", "paid", "shipped", "cancelled"];

function seedOrders(count = 48): Order[] {
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    return {
      id: `ORD-${String(n).padStart(4, "0")}`,
      productName: PRODUCTS[i % PRODUCTS.length],
      amount: Math.round((80 + (i % 17) * 37.5) * 100) / 100,
      status: STATUSES[i % STATUSES.length],
      createdAt: new Date(Date.UTC(2025, 0, 1 + (i % 28), 8 + (i % 10))).toISOString(),
      remark: i % 5 === 0 ? "加急" : undefined,
    };
  });
}

let DB: Order[] = seedOrders();

export function createOrder(input: {
  productName: string;
  amount: number;
  status: Order["status"];
  remark?: string;
}): Order {
  const nextNum = DB.length + 1;
  const order: Order = {
    id: `ORD-${String(nextNum).padStart(4, "0")}-${Date.now().toString(36)}`,
    productName: input.productName,
    amount: input.amount,
    status: input.status,
    createdAt: new Date().toISOString(),
    remark: input.remark,
  };
  DB = [order, ...DB];
  return order;
}

/**
 * Mock 列表。请补全：keyword/status 过滤、分页切片、AbortSignal 中止（Q17）。
 * 延迟可用 setTimeout ~280ms。
 */
export function fetchOrders(
  params: SearchParams,
  signal?: AbortSignal,
): Promise<OrdersResponse> {
  const pageNum = params.pageNum ?? 1;
  const pageSize = params.pageSize ?? 10;
  const keyword = (params.keyword ?? "").trim().toLowerCase();
  const status = params.status ?? "";

  return new Promise((resolve, reject) => {
    /* FILL:Q17 — 若已 abort，立即 reject AbortError；监听 signal.abort 清 timer 并 reject */
    void signal;
    void reject;

    const timer = window.setTimeout(() => {
      /* FILL:Q17 — 在回调开头再次检查 signal?.aborted */

      /* FILL — 按 keyword（商品名/id）与 status 过滤 DB，再按 pageNum/pageSize 切片，resolve({ list, total }) */
      void pageNum;
      void pageSize;
      void keyword;
      void status;
      void resolve;
      throw new Error("FILL: fetchOrders 过滤/分页（并处理 abort）");
    }, 280);

    void timer;
  });
}
