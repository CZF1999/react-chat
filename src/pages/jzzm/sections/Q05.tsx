import React, { useState } from "react";
import { Button, Space, Typography } from "antd";

type Item = { id: string; label: string };

function Row({ label }: { label: string }) {
  const [note, setNote] = useState("");
  return (
    <div className="jzzm-list-item">
      <span style={{ width: 72 }}>{label}</span>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="在此输入备注"
      />
    </div>
  );
}

const Q05: React.FC = () => {
  const [items, setItems] = useState<Item[]>([
    { id: "a", label: "苹果" },
    { id: "b", label: "香蕉" },
    { id: "c", label: "橙子" },
  ]);

  const prepend = () => {
    setItems((prev) => {
      const id = `n${prev.length + 1}-${Date.now()}`;
      return [{ id, label: `新品${prev.length + 1}` }, ...prev];
    });
  };

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>key 帮 React 识别「是不是同一个节点」。列表会增删 /
        排序时，用 index 容易状态串台；稳定业务 id 更好。
      </p>

      <div className="jzzm-demo">
        <Space style={{ marginBottom: 12 }}>
          <Button type="primary" onClick={prepend}>
            插到头部
          </Button>
          <Typography.Text type="secondary">
            先在两列输入框打字，再点「插到头部」，看备注有没有跟着错位
          </Typography.Text>
        </Space>
        <div className="jzzm-demo__row">
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">
              <span className="jzzm-pill jzzm-pill--ok">key=id（正确）</span>
            </div>
            {items.map((item) => (
              <Row key={item.id} label={item.label} />
            ))}
          </div>
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">
              <span className="jzzm-pill jzzm-pill--warn">key=index（易串台）</span>
            </div>
            {items.map((item, index) => (
              <Row key={index} label={item.label} />
            ))}
          </div>
        </div>
      </div>

      <p className="jzzm-section__oral">
        口述：key 是身份；index 在插入/删除时身份错位 → 本地 state / 动画串台。
      </p>
    </div>
  );
};

export default Q05;
