import React, { lazy, Suspense, useState } from "react";
import { Button, Space, Typography } from "antd";

const HeavyPanel = lazy(() =>
  new Promise<{ default: React.ComponentType }>((resolve) => {
    setTimeout(() => {
      resolve({
        default: () => (
          <div className="jzzm-pill jzzm-pill--ok">
            懒加载面板已就绪（模拟分包完成）
          </div>
        ),
      });
    }, 800);
  })
);

const Q26: React.FC = () => {
  const [show, setShow] = useState(false);

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>减少首包，按需加载页面。React.lazy + Suspense；Vite
        下配合动态 import / import.meta.glob。要有 Loading，失败要有兜底。
      </p>

      <div className="jzzm-demo">
        <Space wrap style={{ marginBottom: 12 }}>
          <Button
            type="primary"
            onClick={() => setShow(true)}
            disabled={show}
          >
            挂载懒加载组件
          </Button>
          <Button
            onClick={() => setShow(false)}
            disabled={!show}
          >
            卸载（下次再懒加载）
          </Button>
        </Space>
        {show ? (
          <Suspense
            fallback={
              <span className="jzzm-pill jzzm-pill--warn">Loading…</span>
            }
          >
            <HeavyPanel />
          </Suspense>
        ) : (
          <Typography.Text type="secondary">
            尚未挂载：首屏不包含该子包。
          </Typography.Text>
        )}
        <pre className="jzzm-code" style={{ marginTop: 12 }}>
{`const Page = lazy(() => import("../pages/xxx"));
<Suspense fallback={<LayoutLoading />}>
  <Page />
</Suspense>`}
        </pre>
        <Typography.Text type="secondary">
          本项目对照：src/router/index.tsx（import.meta.glob + lazy + LayoutLoading）
        </Typography.Text>
      </div>

      <p className="jzzm-section__oral">
        口述：lazy + Suspense 砍首包；Loading 占位，失败兜底防白屏。
      </p>
    </div>
  );
};

export default Q26;
