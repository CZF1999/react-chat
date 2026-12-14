import React, { useState, type ChangeEvent, type MouseEvent } from "react";
import { Button, Input, Space, Typography } from "antd";
import { useDebounce } from "@/hooks/useDebounce";

/** 组件 props 接口 */
interface TypedCardProps {
  title: string;
  onPing: (e: MouseEvent<HTMLButtonElement>) => void;
}

function TypedCard({ title, onPing }: TypedCardProps) {
  return (
    <div className="jzzm-demo">
      <Typography.Text strong>{title}</Typography.Text>
      <div style={{ marginTop: 8 }}>
        <Button size="small" onClick={onPing}>
          带 MouseEvent 类型的点击
        </Button>
      </div>
    </div>
  );
}

/** 简易泛型 hook 示意（对照 useDebounce&lt;T&gt;） */
function useDemoValue<T>(initial: T) {
  const [value, setValue] = useState<T>(initial);
  return [value, setValue] as const;
}

const Q12: React.FC = () => {
  const [text, setText] = useDemoValue("");
  const debounced = useDebounce(text, 400);
  const [clickLog, setClickLog] = useState("尚未点击");

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    setText(e.target.value);
  };

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>常见要写：组件 props 接口、事件类型（
        <code>ChangeEvent</code> / <code>MouseEvent</code>）、API
        响应类型、泛型 hooks。少用 <code>any</code>。
      </p>

      <div className="jzzm-demo">
        <div className="jzzm-demo__label">
          ChangeEvent + 泛型 hook + 项目 useDebounce&lt;T&gt;
        </div>
        <Space direction="vertical" style={{ width: "100%" }}>
          <Input
            value={text}
            onChange={onChange}
            placeholder="输入后 400ms 防抖"
          />
          <Typography.Text>
            即时：{text || "（空）"} ｜ 防抖后：{debounced || "（空）"}
          </Typography.Text>
        </Space>
      </div>

      <TypedCard
        title="TypedCardProps 示例"
        onPing={(e) =>
          setClickLog(`MouseEvent.type=${e.type}; button=${e.button}`)
        }
      />
      <pre className="jzzm-code">{clickLog}</pre>

      <p className="jzzm-section__oral">
        口述：Props / 事件 / API / 泛型 hook 四件套；对照本仓库 useDebounce、useTablePage。
      </p>
    </div>
  );
};

export default Q12;
