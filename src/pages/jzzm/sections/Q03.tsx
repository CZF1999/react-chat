import React, { useState } from "react";
import { Button, Input, Space, Typography } from "antd";

type Profile = {
  nick: string;
  tags: string[]; // 对象内的数组
  name: {
    first: string;
    last: string;
    number: number[];
  };
};

interface ChildProps {
  name: string;
  changeName: (name: string) => void;
}

function Child({ name, changeName }: ChildProps) {
  const [count, setCount] = useState(0);
  // ❌ 不要写：name = "被改掉" —— props 只读，应由父组件改
  return (
    <div className="jzzm-demo">
      <div className="jzzm-demo__label">子组件（props + 自己的 state）</div>
      <Typography.Paragraph style={{ marginBottom: 8 }}>
        收到的 props.name：<strong>{name}</strong>（只读）
      </Typography.Paragraph>
      <Space>
        <Button onClick={() => setCount((c) => c + 1)}>count + 1</Button>
        <span>子自己的 state.count = {count}</span>
        <Button onClick={() => changeName("小红")}>小红</Button>
        <span>子修改父组件的 name = {name}</span>
      </Space>
    </div>
  );
}

interface StructChildProps {
  items: string[];
  profile: Profile;
  addItem: (value: string) => void;
  removeItem: (index: number) => void;
  setNick: (nick: string) => void;
  addTag: (tag: string) => void;
  setNumberArr: (index: number, value: number) => void;
}

function StructChild({
  items,
  profile,
  addItem,
  removeItem,
  setNick,
  addTag,
  setNumberArr,
}: StructChildProps) {
  // ❌ 不要写：items.push(...) / profile.nick = ... / profile.tags.push(...)
  // props 只读；数组/对象要由父组件做不可变更新
  return (
    <div className="jzzm-demo">
      <div className="jzzm-demo__label">
        子组件改数组 / 对象（回调 + 不可变更新）
      </div>
      <Typography.Paragraph style={{ marginBottom: 8 }}>
        items：<code>{JSON.stringify(items)}</code>
      </Typography.Paragraph>
      <Typography.Paragraph style={{ marginBottom: 8 }}>
        profile：<code>{JSON.stringify(profile)}</code>
      </Typography.Paragraph>
      <Space wrap>
        <Button onClick={() => addItem("桃")}>追加水果</Button>
        <Button onClick={() => removeItem(0)} disabled={items.length === 0}>
          删第一项
        </Button>
        <Button onClick={() => setNick("小红")}>nick = 小红</Button>
        <Button onClick={() => addTag("Hooks")}>tags 加 Hooks</Button>
        <Button onClick={() => setNumberArr(1, 5)}>number 2 改 5</Button>
      </Space>
    </div>
  );
}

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
