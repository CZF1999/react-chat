import React, { useMemo, useState } from "react";
import { Button, Space, Typography } from "antd";

function Greeting({ name }: { name: string }) {
  return <span>你好，{name}</span>;
}

const Q01: React.FC = () => {
  const [name, setName] = useState("未来之星");

  const jsxElement = useMemo(() => <Greeting name={name} />, [name]);
  const createElement = useMemo(
    () => React.createElement(Greeting, { name }),
    [name],
  );

  const inspect = (el: React.ReactElement) => {
    const raw = el as React.ReactElement & { $$typeof?: symbol };
    return JSON.stringify(
      {
        $$typeof: String(raw.$$typeof),
        type:
          typeof el.type === "function"
            ? (el.type as { name?: string }).name || "(匿名函数组件)"
            : String(el.type),
        props: el.props,
      },
      null,
      2,
    );
  };

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>组件是函数/类（描述「怎么画」）；元素是{" "}
        <code>createElement</code> / JSX 编译结果（描述「画什么」的普通对象）。
        <code>&lt;Greeting /&gt;</code> 本质是创建元素，其 <code>type</code>{" "}
        指向组件函数。
      </p>

      <div className="jzzm-demo">
        <div className="jzzm-demo__label">现场：改 name → 观察元素对象</div>
        <Space wrap style={{ marginBottom: 12 }}>
          <Button onClick={() => setName("小明")}>name = 小明</Button>
          <Button onClick={() => setName("未来之星")}>name = 未来之星</Button>
          <Typography.Text>
            渲染结果：{jsxElement}
          </Typography.Text>
        </Space>
        <div className="jzzm-demo__row">
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">&lt;Greeting name=&#123;name&#125; /&gt;</div>
            <pre className="jzzm-code">{inspect(jsxElement)}</pre>
          </div>
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">
              React.createElement(Greeting, &#123; name &#125;)
            </div>
            <pre className="jzzm-code">{inspect(createElement)}</pre>
          </div>
        </div>
      </div>

      <p className="jzzm-section__oral">
        口述：组件=蓝图；元素=一次调用的描述对象；JSX 只是写元素的语法糖。
      </p>
    </div>
  );
};

export default Q01;
