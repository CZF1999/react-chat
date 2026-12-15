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

export function resetOrdersDb() {
  DB = seedOrders();
}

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

/** Mock 列表：支持 AbortSignal，模拟网络延迟 */
export function fetchOrders(
  params: SearchParams,
  signal?: AbortSignal,
): Promise<OrdersResponse> {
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
            o.productName.toLowerCase().includes(keyword) ||
            o.id.toLowerCase().includes(keyword),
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
