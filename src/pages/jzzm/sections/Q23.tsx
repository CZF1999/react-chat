import React, { useEffect, useState } from "react";
import { Input, Typography } from "antd";

/** 手写版：与 src/hooks/useDebounce.ts 同思路 */
function useDebounceLocal<T>(value: T, delay: number) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);
  return debouncedValue;
}

const Q23: React.FC = () => {
  const [text, setText] = useState("");
  const debounced = useDebounceLocal(text, 500);

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>state 存防抖后的值；useEffect 里 setTimeout；cleanup
        clearTimeout。搜索框、resize、滚动常用。
      </p>

      <div className="jzzm-demo">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="停 500ms 后右侧更新"
          style={{ maxWidth: 320, marginBottom: 12 }}
        />
        <Typography.Paragraph>
          即时：{text || "（空）"} ｜ 防抖后：{debounced || "（空）"}
        </Typography.Paragraph>
        <pre className="jzzm-code">
{`function useDebounceLocal<T>(value: T, delay: number) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debouncedValue;
}`}
        </pre>
        <Typography.Text type="secondary">
          项目正式实现：src/hooks/useDebounce.ts
        </Typography.Text>
      </div>

      <p className="jzzm-section__oral">
        口述：state + timeout + cleanup；搜框防抖手写题标配。
      </p>
    </div>
  );
};

export default Q23;
