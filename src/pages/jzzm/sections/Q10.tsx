import React, { useRef, useState } from "react";
import { Button, Space, Typography } from "antd";

function useRenderCount(label: string) {
  const countRef = useRef(0);
  countRef.current += 1;
  return `${label} 渲染 #${countRef.current}`;
}

function DefaultChild({ tip }: { tip: string }) {
  const text = useRenderCount("默认子");
  return (
    <div className="jzzm-demo">
      <div>{text}</div>
      <Typography.Text type="secondary">{tip}</Typography.Text>
    </div>
  );
}

const MemoChild = React.memo(function MemoChild({
  tip,
  meta,
}: {
  tip: string;
  meta: { tag: string };
}) {
  const text = useRenderCount("memo 子");
  return (
    <div className="jzzm-demo">
      <div>{text}</div>
      <Typography.Text type="secondary">
        {tip} / meta.tag={meta.tag}
      </Typography.Text>
    </div>
  );
});

const Q10: React.FC = () => {
  const [parentCount, setParentCount] = useState(0);
  const [stableTip] = useState("父没改我的 tip");
  const [useNewMeta, setUseNewMeta] = useState(true);

  const parentText = useRenderCount("父");
  const meta = useNewMeta ? { tag: "每次新对象" } : { tag: "稳定对象" };
  // 上面每次渲染都 new 对象；下面用常量模拟「引用稳定」
  const stableMeta = useRef({ tag: "稳定对象" }).current;
  const metaProp = useNewMeta ? meta : stableMeta;

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>自身 state 变、父重渲染、context / store 切片变 →
        会重渲染。props「看起来一样」但引用变了，子也会渲（除非 memo 且浅比较通过）。
      </p>

      <div className="jzzm-demo">
        <Space wrap style={{ marginBottom: 12 }}>
          <Button type="primary" onClick={() => setParentCount((c) => c + 1)}>
            父 state +1（{parentCount}）
          </Button>
          <Button onClick={() => setUseNewMeta((v) => !v)}>
            meta 引用：{useNewMeta ? "每次新建" : "稳定"}
          </Button>
          <Typography.Text>{parentText}</Typography.Text>
        </Space>

        <div className="jzzm-demo__row">
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">默认子（父渲它也渲）</div>
            <DefaultChild tip={stableTip} />
          </div>
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">React.memo 子</div>
            <MemoChild tip={stableTip} meta={metaProp} />
          </div>
        </div>
        <Typography.Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0 }}>
          切换到「稳定」后，再点父 +1：memo 子渲染次数应不再涨；切回「每次新建」则
          meta 引用变 → memo 挡不住。
        </Typography.Paragraph>
      </div>

      <p className="jzzm-section__oral">
        口述：重渲染触发源要说清；引用相等性 + memo / 订阅切片是性能入门。
      </p>
    </div>
  );
};

export default Q10;
