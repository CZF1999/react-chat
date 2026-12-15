import React, { useState } from "react";
import { Button, Space, Typography, message } from "antd";
import JatButton from "@/components/jatButton";

const Q33: React.FC = () => {
  const [busy, setBusy] = useState(false);

  const doDelete = async () => {
    setBusy(true);
    await new Promise((r) => setTimeout(r, 600));
    setBusy(false);
    message.success("已删除（演示）");
  };

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>包一层统一尺寸、权限、loading、确认弹窗、错误提示。有
        3 次以上重复再抽。保持 antd API 可透传（…rest），避免堵死扩展。
      </p>

      <div className="jzzm-demo">
        <div className="jzzm-demo__row">
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">裸 Button（每次手写确认）</div>
            <Button
              danger
              onClick={() => {
                if (window.confirm("确定要删除吗？")) {
                  message.info("原生 confirm");
                }
              }}
            >
              删除
            </Button>
          </div>
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">
              <span className="jzzm-pill jzzm-pill--ok">jatButton 封装</span>
            </div>
            <Space>
              <JatButton
                danger
                isDelete
                loading={busy}
                onClick={doDelete}
              >
                删除（二次确认）
              </JatButton>
              <JatButton type="primary" confirmTitle="提交前再确认？">
                提交
              </JatButton>
            </Space>
          </div>
        </div>
        <pre className="jzzm-code" style={{ marginTop: 12 }}>
{`// 透传 ButtonProps + 业务开关
<JatButton isDelete loading={busy} onClick={onDelete} {...rest}>
  删除
</JatButton>`}
        </pre>
        <Typography.Text type="secondary">
          本项目对照：src/components/jatButton.tsx
        </Typography.Text>
      </div>

      <p className="jzzm-section__oral">
        口述：重复再抽；统一确认/loading；…rest 透传别堵死 antd API。
      </p>
    </div>
  );
};

export default Q33;
