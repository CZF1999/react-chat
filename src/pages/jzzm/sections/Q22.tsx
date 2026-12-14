import React, { useEffect, useRef, useState } from "react";
import { Button, Space, Typography } from "antd";

const Q22: React.FC = () => {
  const [count, setCount] = useState(0);
  const [staleLog, setStaleLog] = useState("—");
  const [freshLog, setFreshLog] = useState("—");
  const countRef = useRef(count);
  countRef.current = count;

  useEffect(() => {
    const id = window.setInterval(() => {
      // 闭包陷阱：deps=[] 时一直读首次 count
      setStaleLog(`闭包旧值 count=${count}`);
    }, 1200);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 教学：故意制造闭包陷阱
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setFreshLog(
        `ref 最新=${countRef.current}；也可 setCount(c => c+1) 函数式`,
      );
    }, 1200);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>effect / 异步回调捕获了旧 state（闭包陷阱）。中后台例：
        翻页时用旧搜索条件。解法：函数式更新、ref 存最新值、补全依赖、abort
        过期请求（对照 useTablePage 的 searchParamsRef）。
      </p>

      <div className="jzzm-demo">
        <Space style={{ marginBottom: 12 }}>
          <Button type="primary" onClick={() => setCount((c) => c + 1)}>
            count + 1（{count}）
          </Button>
        </Space>
        <Typography.Paragraph type="danger">{staleLog}</Typography.Paragraph>
        <Typography.Paragraph type="success" style={{ marginBottom: 0 }}>
          {freshLog}
        </Typography.Paragraph>
      </div>

      <p className="jzzm-section__oral">
        口述：异步读旧 state；用函数式 / ref / 补依赖 / abort 治。
      </p>
    </div>
  );
};

export default Q22;
