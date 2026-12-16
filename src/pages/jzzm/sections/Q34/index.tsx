import React, { useState } from "react";
import { Button, Empty, Popconfirm, Space, Spin, Typography, message } from "antd";

const Q34: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [list, setList] = useState<string[] | null>(null);

  const loadList = async () => {
    setLoading(true);
    setList(null);
    await new Promise((r) => setTimeout(r, 700));
    setList([]);
    setLoading(false);
  };

  const fillList = async () => {
    setLoading(true);
    await new Promise((r) => setTimeout(r, 500));
    setList(["A", "B"]);
    setLoading(false);
    message.success("加载成功");
  };

  const submitOnce = async () => {
    if (submitting) return;
    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 900));
    setSubmitting(false);
    message.success("提交成功（防重复）");
  };

  const onDelete = () => {
    message.success("已删除");
  };

  const onFail = () => {
    message.error("操作失败，请重试");
  };

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>加载（按钮 loading / 表格 spinning / 骨架）；结果
        message；删除二次确认；空态与无权限态；防重复提交；长任务可取消。
      </p>

      <div className="jzzm-demo">
        <Space wrap style={{ marginBottom: 12 }}>
          <Button onClick={loadList}>拉空列表</Button>
          <Button type="primary" onClick={fillList}>
            拉有数据
          </Button>
          <Button loading={submitting} onClick={submitOnce}>
            提交（防重复）
          </Button>
          <Popconfirm title="确定要删除吗？" onConfirm={onDelete}>
            <Button danger>删除确认</Button>
          </Popconfirm>
          <Button onClick={onFail}>模拟失败</Button>
        </Space>
        <Spin spinning={loading}>
          <div style={{ minHeight: 80 }}>
            {list === null ? (
              <Typography.Text type="secondary">尚未请求</Typography.Text>
            ) : list.length === 0 ? (
              <Empty description="空态：暂无数据" />
            ) : (
              <ul style={{ margin: 0 }}>
                {list.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            )}
          </div>
        </Spin>
        <Typography.Text type="secondary">
          本项目：表格 loading、删除确认、聊天流式/暂停、错误边界兜底
        </Typography.Text>
      </div>

      <p className="jzzm-section__oral">
        口述：加载中、结果提示、二次确认、空态、防重复提交——中后台反馈标配。
      </p>
    </div>
  );
};

export default Q34;
