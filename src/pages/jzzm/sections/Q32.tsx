import React, { useState } from "react";
import { Button, Space, Typography } from "antd";
import { create } from "zustand";

/** 教学用迷你 Zustand，不污染业务 store */
type DemoZustand = {
  count: number;
  inc: () => void;
};
const useDemoZustand = create<DemoZustand>((set) => ({
  count: 0,
  inc: () => set((s) => ({ count: s.count + 1 })),
}));

/** 教学用迷你「RTK 风格」reducer，说明规范感，不接真实 store */
function useDemoRtkLike() {
  const [userName, setUserName] = useState("guest");
  const [loading, setLoading] = useState(false);
  const fetchUser = async () => {
    setLoading(true);
    await new Promise((r) => setTimeout(r, 400));
    setUserName("demo-user");
    setLoading(false);
  };
  return { userName, loading, fetchUser };
}

const Q32: React.FC = () => {
  const { count, inc } = useDemoZustand();
  const rtk = useDemoRtkLike();

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>演进中两套并存可诚实说；聊天等高频局部更新用 Zustand
        更轻；用户/配置可放 RTK。收敛按「服务端 / 客户端 / 页面」划分，避免双写。
      </p>

      <div className="jzzm-demo">
        <div className="jzzm-demo__row">
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">
              <span className="jzzm-pill jzzm-pill--ok">Zustand（轻）</span>
            </div>
            <Space>
              <Button onClick={inc}>会话计数 +1</Button>
              <span>{count}</span>
            </Space>
            <Typography.Text type="secondary" style={{ display: "block", marginTop: 8 }}>
              对照：useChatStore.ts
            </Typography.Text>
          </div>
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">
              <span className="jzzm-pill jzzm-pill--warn">RTK 风格（规范/异步）</span>
            </div>
            <Space>
              <Button loading={rtk.loading} onClick={rtk.fetchUser}>
                拉用户（thunk 感）
              </Button>
              <span>{rtk.userName}</span>
            </Space>
            <Typography.Text type="secondary" style={{ display: "block", marginTop: 8 }}>
              对照：modules/userSlice.ts + store/index.ts
            </Typography.Text>
          </div>
        </div>
        <pre className="jzzm-code" style={{ marginTop: 12 }}>
{`收敛原则：
- 页面 UI 状态 → 本地 state
- 跨页客户端状态 → Zustand 或 RTK（团队选一种主栈）
- 服务端缓存 → Query，不双写`}
        </pre>
      </div>

      <p className="jzzm-section__oral">
        口述：演进并存；高频局部 Zustand，规范异步 RTK；按状态类型收敛防双写。
      </p>
    </div>
  );
};

export default Q32;
