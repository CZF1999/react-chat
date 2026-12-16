import React from "react";
import { Button, Space, Typography } from "antd";

const Q11: React.FC = () => {
  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>中后台常见：组件库主题 + Less/CSS Modules +
        少量全局样式。优先设计 token / 组件库能力，少写魔法数字；布局间距、状态色要统一。
      </p>

      <div className="jzzm-token-card">
        <p className="jzzm-token-card__title">本页 token 示例（index.less）</p>
        <Typography.Paragraph style={{ marginBottom: 8 }}>
          用 CSS 变量统一间距 / 圆角 / 强调色，而不是每个块写死{" "}
          <code>13px / #1677ff</code>。
        </Typography.Paragraph>
        <pre className="jzzm-code">{`--jzzm-space: 16px;
--jzzm-radius: 8px;
--jzzm-accent: #1677ff;`}</pre>
        <Space style={{ marginTop: 12 }}>
          <Button type="primary">Ant Design 主按钮</Button>
          <Button>次要按钮</Button>
          <span className="jzzm-pill jzzm-pill--ok">token 状态色</span>
          <span className="jzzm-pill jzzm-pill--warn">token 警告色</span>
        </Space>
      </div>

      <p className="jzzm-section__oral">
        口述：Antd 主题 + 局部 less + token；别每个页面一套魔法数字。
      </p>
    </div>
  );
};

export default Q11;
