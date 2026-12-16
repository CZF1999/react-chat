import React, { useRef } from "react";
import { Button, Space, Typography } from "antd";
import { useTheme } from "./ThemeContext";
import "./DeepChild.less";

/** 无 props：不靠父组件传参，只通过 Context 跨层读取数据与方法 */
export function DeepChild() {
  const { mode, label, toggle, items, addName } = useTheme();
  const renders = useRef(0);
  renders.current += 1;
  return (
    <div className={`jzzm-demo jzzm-demo--${mode}`}>
      <div>
        跨层读到：{label}（mode={mode}）
      </div>
      <Space wrap className="jzzm-demo__actions">
        <Button size="small" onClick={toggle}>
          深层 toggle（Context 方法）
        </Button>
        <Button size="small" onClick={() => addName("张三", 18)}>
          深层 addName（Context 方法）
        </Button>
      </Space>
      <div className="jzzm-demo__list-wrap">
        名单（{items.length}）：
        {items.length === 0 ? (
          <Typography.Text type="secondary"> 暂无</Typography.Text>
        ) : (
          <ul className="jzzm-demo__list">
            {items.map((item, i) => (
              <li key={`${item.name}-${i}`}>
                {item.name}（{item.age}）
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <Typography.Text type="secondary">
          消费者渲染 #{renders.current}
        </Typography.Text>
      </div>
    </div>
  );
}
