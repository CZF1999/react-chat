export type OrderStatus = "pending" | "paid" | "shipped" | "cancelled";

export interface Order {
  id: string;
  productName: string;
  amount: number;
  status: OrderStatus;
  createdAt: string;
  remark?: string;
}

export interface SearchParams {
  keyword?: string;
  status?: OrderStatus | "";
  pageNum?: number;
  pageSize?: number;
}

export interface OrdersResponse {
  list: Order[];
  total: number;
}

export type TeachMode = {
  /** 用 index 当 key，演示串台 */
  badKey: boolean;
  /** 给 memo 子传入每次新建的对象/函数 */
  unstableProps: boolean;
  /** 翻页时用闭包旧搜索条件，不用 ref */
  stalePaging: boolean;
};
