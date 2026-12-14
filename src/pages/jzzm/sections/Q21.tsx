import React, { useState } from "react";
import { Button, Input, Space, Typography } from "antd";
import { useDebounce } from "@/hooks/useDebounce";

/** 好 Hook：只封装有状态行为，输入输出清晰，不含 UI */
function useToggle(initial = false) {
  const [on, setOn] = useState(initial);
  const toggle = () => setOn((v) => !v);
  const setTrue = () => setOn(true);
  const setFalse = () => setOn(false);
  return { on, toggle, setTrue, setFalse } as const;
}

const Q21: React.FC = () => {
  const { on, toggle, setTrue, setFalse } = useToggle(false);
  const [text, setText] = useState("");
  const debounced = useDebounce(text, 400);

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>自定义 Hook 封装「有状态的行为」，不是随便抽函数。
        输入输出清晰；副作用可清理；可单测。别把 UI 和业务糊进一个超级 hook。
      </p>

      <div className="jzzm-demo__row">
        <div className="jzzm-demo__col">
          <div className="jzzm-demo">
            <div className="jzzm-demo__label">页内 useToggle</div>
            <Space>
              <Button onClick={toggle}>toggle → {String(on)}</Button>
              <Button onClick={setTrue}>true</Button>
              <Button onClick={setFalse}>false</Button>
            </Space>
            <pre className="jzzm-code" style={{ marginTop: 12 }}>
{`function useToggle(initial = false) {
  const [on, setOn] = useState(initial);
  return { on, toggle, setTrue, setFalse };
}`}
            </pre>
          </div>
        </div>
        <div className="jzzm-demo__col">
          <div className="jzzm-demo">
            <div className="jzzm-demo__label">
              项目 useDebounce（有 cleanup，可测）
            </div>
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="输入看防抖"
            />
            <Typography.Paragraph style={{ marginTop: 8, marginBottom: 0 }}>
              即时：{text || "（空）"} ｜ 防抖：{debounced || "（空）"}
            </Typography.Paragraph>
          </div>
        </div>
      </div>

      <p className="jzzm-section__oral">
        口述：Hook=有状态行为；IO 清晰可测；别塞 UI 成超级 hook。
      </p>
    </div>
  );
};

export default Q21;
