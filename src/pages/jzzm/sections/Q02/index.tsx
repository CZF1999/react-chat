import React, { useState } from "react";
import { Input, Space, Tag } from "antd";

const Q02: React.FC = () => {
  const [text, setText] = useState("Hello");

  const jsxSource = `<h3 className="title">{text}</h3>`;
  const compiledShape = {
    type: "h3",
    props: {
      className: "title",
      children: text,
    },
  };

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>JSX 不是浏览器原生语法，经 Babel / Vite 的{" "}
        <code>@vitejs/plugin-react</code> 转成 <code>jsx()</code> /{" "}
        <code>createElement</code>，得到的是虚拟 DOM 描述，不是真实 DOM。
      </p>

      <div className="jzzm-demo">
        <div className="jzzm-demo__label">改文案，看「编译后对象」怎么变</div>
        <Space style={{ marginBottom: 12 }}>
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            style={{ width: 200 }}
          />
          <Tag color="blue">真实渲染 ↓</Tag>
          <h3 className="title" style={{ margin: 0 }}>
            {text}
          </h3>
        </Space>
        <div className="jzzm-demo__row">
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">你写的 JSX（示意）</div>
            <pre className="jzzm-code">{jsxSource}</pre>
          </div>
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">编译后大致变成的对象</div>
            <pre className="jzzm-code">
              {JSON.stringify(compiledShape, null, 2)}
            </pre>
          </div>
        </div>
      </div>

      <p className="jzzm-section__oral">
        口述：JSX→编译→元素对象→Reconciler diff→尽量少改真实 DOM。
      </p>
    </div>
  );
};

export default Q02;
