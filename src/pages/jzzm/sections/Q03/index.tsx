import React, { useState } from "react";
import { Button, Input, Space, Typography } from "antd";
import { Child } from "./Child";
import { StructChild } from "./StructChild";
import type { Profile } from "./types";

const Q03: React.FC = () => {
  const [name, setName] = useState("小华");
  const [items, setItems] = useState<string[]>(["苹果", "香蕉"]);
  const [profile, setProfile] = useState<Profile>({
    nick: "小华",
    tags: ["前端", "React"],
    name: {
      first: "小",
      last: "华",
      number: [1, 2, 3],
    },
  });

  const addItem = (value: string) => setItems((prev) => [...prev, value]);
  const removeItem = (index: number) =>
    setItems((prev) => prev.filter((_, i) => i !== index));
  const setNick = (nick: string) => setProfile((prev) => ({ ...prev, nick }));
  const addTag = (tag: string) =>
    setProfile((prev) => ({ ...prev, tags: [...prev.tags, tag] }));
  const setNumberArr = (index: number, value: number) =>
    setProfile((prev) => ({
      ...prev,
      name: {
        ...prev.name,
        number: prev.name.number.map((item, i) => (i === index ? value : item)),
      },
    }));

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>props 是父传子、只读；state
        是组件自己的可变数据，
        <code>setState</code> 触发重渲染。能用 props 推导的不要再存一份 state。
        改数组/对象时必须不可变更新（展开出新引用），禁止 <code>push</code> /
        原地改字段。
      </p>

      <div className="jzzm-demo">
        <div className="jzzm-demo__label">父组件改 props（字符串）</div>
        <Space style={{ marginBottom: 12 }}>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{ width: 160 }}
          />
          <Button onClick={() => setName("小华")}>重置</Button>
        </Space>
        <Child name={name} changeName={setName} />
      </div>

      <div className="jzzm-demo" style={{ marginTop: 12 }}>
        <div className="jzzm-demo__label">父组件持有数组 / 对象 state</div>
        <Typography.Paragraph style={{ marginBottom: 8 }}>
          父侧快照 — items：<code>{JSON.stringify(items)}</code>；profile：
          <code>{JSON.stringify(profile)}</code>
        </Typography.Paragraph>
        <StructChild
          items={items}
          profile={profile}
          addItem={addItem}
          removeItem={removeItem}
          setNick={setNick}
          addTag={addTag}
          setNumberArr={setNumberArr}
        />
      </div>

      <p className="jzzm-section__oral">
        口述：props 下行只读；state
        本地可变；避免双源。对象/数组必须不可变更新（
        <code>[...arr]</code> / <code>{"{ ...obj }"}</code>
        ），否则 React 可能看不到变化。
      </p>
    </div>
  );
};

export default Q03;
