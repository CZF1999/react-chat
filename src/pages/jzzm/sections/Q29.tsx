import React, { useCallback, useEffect, useRef, useState } from "react";
import { Button, Input, Space, Table, Typography } from "antd";
import type { TablePaginationConfig } from "antd/es/table";

type Row = { id: number; name: string };

const ALL: Row[] = Array.from({ length: 23 }, (_, i) => ({
  id: i + 1,
  name: `订单-${i + 1}`,
}));

async function mockFetch(params: {
  keyword: string;
  page: number;
  pageSize: number;
  signal?: AbortSignal;
}) {
  await new Promise((r, reject) => {
    const t = setTimeout(r, 400);
    params.signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("aborted", "AbortError"));
    });
  });
  const filtered = ALL.filter((r) =>
    r.name.includes(params.keyword.trim())
  );
  const start = (params.page - 1) * params.pageSize;
  return {
    list: filtered.slice(start, start + params.pageSize),
    total: filtered.length,
  };
}

const Q29: React.FC = () => {
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<Row[]>([]);
  const [pagination, setPagination] = useState<TablePaginationConfig>({
    current: 1,
    pageSize: 5,
    total: 0,
  });
  const searchRef = useRef({ keyword: "" });
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async (page: number, pageSize: number) => {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setLoading(true);
    try {
      const res = await mockFetch({
        keyword: searchRef.current.keyword,
        page,
        pageSize,
        signal: ac.signal,
      });
      setData(res.list);
      setPagination((p) => ({
        ...p,
        current: page,
        pageSize,
        total: res.total,
      }));
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) {
        console.error(e);
      }
    } finally {
      if (!ac.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(1, 5);
    return () => abortRef.current?.abort();
  }, [load]);

  const onSearch = () => {
    searchRef.current = { keyword };
    load(1, pagination.pageSize || 5);
  };

  const onReset = () => {
    setKeyword("");
    searchRef.current = { keyword: "" };
    load(1, pagination.pageSize || 5);
  };

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>搜索表单、分页、loading、空态、错误提示。搜索重置到第
        1 页；翻页保留搜索条件。请求可取消或忽略过期响应，防竞态。
      </p>

      <div className="jzzm-demo">
        <Space wrap style={{ marginBottom: 12 }}>
          <Input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="搜订单名"
            style={{ width: 180 }}
            onPressEnter={onSearch}
          />
          <Button type="primary" onClick={onSearch}>
            搜索
          </Button>
          <Button onClick={onReset}>重置</Button>
          <Typography.Text type="secondary">
            条件缓存：{searchRef.current.keyword || "（空）"}
          </Typography.Text>
        </Space>
        <Table
          rowKey="id"
          size="small"
          loading={loading}
          dataSource={data}
          pagination={pagination}
          locale={{ emptyText: "暂无数据（空态）" }}
          onChange={(pag) => {
            load(pag.current || 1, pag.pageSize || 5);
          }}
          columns={[
            { title: "ID", dataIndex: "id", width: 60 },
            { title: "名称", dataIndex: "name" },
          ]}
        />
        <Typography.Text type="secondary">
          本项目对照：useTablePage + classification / myCreatCase 列表页
        </Typography.Text>
      </div>

      <p className="jzzm-section__oral">
        口述：搜重置第 1 页；翻页带条件；loading/空态；取消过期请求防竞态。
      </p>
    </div>
  );
};

export default Q29;
