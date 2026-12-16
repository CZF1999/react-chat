import React, { useCallback, useEffect, useState } from "react";
import { Button, Input, Space, Table, Typography } from "antd";
import { useTablePage } from "@/hooks/useTablePage";

type Item = { id: number; title: string };
type Search = { keyword?: string; pageNum?: number; pageSize?: number };

const ALL: Item[] = Array.from({ length: 18 }, (_, i) => ({
  id: i + 1,
  title: `案例-${i + 1}`,
}));

const Q30: React.FC = () => {
  const [keyword, setKeyword] = useState("");

  const fetchApi = useCallback(async (params: Search) => {
    await new Promise((r) => setTimeout(r, 350));
    const kw = (params.keyword || "").trim();
    const filtered = ALL.filter((x) => x.title.includes(kw));
    const page = params.pageNum || 1;
    const size = params.pageSize || 5;
    const start = (page - 1) * size;
    return { list: filtered.slice(start, start + size), total: filtered.length };
  }, []);

  const { loading, dataSource, pagination, fetchData, handleTableChange } =
    useTablePage<Item, Search>({
      fetchApi,
      defaultPageSize: 5,
    });

  useEffect(() => {
    fetchData({ keyword: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>统一 loading / dataSource / pagination。searchParamsRef
        缓存条件，翻页不丢、少闭包坑。request(page,size,params) 不依赖「尚未更新的
        state」。
      </p>

      <div className="jzzm-demo">
        <Space wrap style={{ marginBottom: 12 }}>
          <Input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="keyword"
            style={{ width: 160 }}
            onPressEnter={() => fetchData({ keyword })}
          />
          <Button type="primary" onClick={() => fetchData({ keyword })}>
            fetchData（回第 1 页）
          </Button>
        </Space>
        <Table
          rowKey="id"
          size="small"
          loading={loading}
          dataSource={dataSource}
          pagination={pagination}
          onChange={handleTableChange}
          columns={[
            { title: "ID", dataIndex: "id", width: 60 },
            { title: "标题", dataIndex: "title" },
          ]}
        />
        <pre className="jzzm-code" style={{ marginTop: 12 }}>
{`const searchParamsRef = useRef<S>({} as S);
const request = async (page, size, params) => { /* 直接用入参 */ };
const fetchData = (params?) => {
  if (params) searchParamsRef.current = params;
  request(1, pageSize, searchParamsRef.current);
};
const handleTableChange = (pag) =>
  request(pag.current, pag.pageSize, searchParamsRef.current);`}
        </pre>
        <Typography.Text type="secondary">
          本演示直接复用 src/hooks/useTablePage.ts
        </Typography.Text>
      </div>

      <p className="jzzm-section__oral">
        口述：ref 缓存搜索条件；request 吃入参不吃过期 state；搜重置页、翻页带条件。
      </p>
    </div>
  );
};

export default Q30;
