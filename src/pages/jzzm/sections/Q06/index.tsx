import React, { useState } from "react";
import { Button } from "antd";

const Q06: React.FC = () => {
  const [log, setLog] = useState("点按钮查看合成事件信息");

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    setLog(
      [
        `e.type = ${e.type}`,
        `e.constructor.name ≈ SyntheticEvent 包装`,
        `e.nativeEvent instanceof MouseEvent = ${e.nativeEvent instanceof MouseEvent}`,
        `e.nativeEvent.type = ${e.nativeEvent.type}`,
        `（React 17+ 事件委托挂在应用根，而不是 document）`,
      ].join("\n"),
    );
  };

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>React 用合成事件（SyntheticEvent）统一跨浏览器行为；
        事件委托到应用根。业务写在 handler；需要原生能力时用{" "}
        <code>e.nativeEvent</code>。
      </p>

      <div className="jzzm-demo">
        <Button type="primary" onClick={handleClick}>
          点击触发 onClick
        </Button>
        <pre className="jzzm-code" style={{ marginTop: 12 }}>
          {log}
        </pre>
      </div>

      <p className="jzzm-section__oral">
        口述：合成事件=统一封装；委托到根；nativeEvent 拿原生对象。
      </p>
    </div>
  );
};

export default Q06;
