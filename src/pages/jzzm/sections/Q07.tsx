import React, { useState } from "react";
import { Button, Space, Tag } from "antd";

function EarlyReturnDemo({ count }: { count: number }) {
  if (count <= 0) {
    return <Tag>提前 return：count ≤ 0，不渲染徽章</Tag>;
  }
  return <Tag color="green">提前 return：徽章 count={count}</Tag>;
}

const Q07: React.FC = () => {
  const [count, setCount] = useState(0);
  const [name, setName] = useState('1');
  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>常见写法：<code>&&</code>、三元、提前 return、抽子组件。
        坑：<code>count && &lt;Comp /&gt;</code> 在 <code>count === 0</code>{" "}
        时会把 <code>0</code> 渲染出来。
      </p>

      <div className="jzzm-demo">
        <Space style={{ marginBottom: 12 }}>
          <Button onClick={() => setCount((c) => c - 1)}>-1</Button>
          <Button onClick={() => setCount(0)}>置 0</Button>
          <Button onClick={() => setCount((c) => c + 1)}>+1</Button>
          <span>count = {count}</span>
        </Space>

        <div className="jzzm-demo__row">
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">
              <span className="jzzm-pill jzzm-pill--warn">坑：count && …</span>
            </div>
            <div>
              {count && name && <Tag color="red">有内容</Tag>}
              {/* count===0 时页面上会出现数字 0 */}
            </div>
          </div>
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">
              <span className="jzzm-pill jzzm-pill--ok">安全：count &gt; 0 && …</span>
            </div>
            <div>{count > 0 && name && <Tag color="blue">有内容</Tag>}</div>
          </div>
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">三元</div>
            <div>
              {count > 0 && name ? (
                <Tag color="purple">有内容</Tag>
              ) : (
                <Tag>空态</Tag>
              )}
            </div>
          </div>
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">提前 return</div>
            <EarlyReturnDemo count={count} />
          </div>
        </div>
      </div>

      <p className="jzzm-section__oral">
        口述：条件渲染写法多；数字/空串别直接 &&；复杂分支用提前 return。
      </p>
    </div>
  );
};

export default Q07;
