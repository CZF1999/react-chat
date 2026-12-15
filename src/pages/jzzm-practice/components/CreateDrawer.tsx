import React, { useRef, useState } from "react";
import { Button, Drawer, Form, Input, InputNumber, Select, Space } from "antd";
import type { OrderStatus } from "../types";
import { KnowledgeTag } from "./KnowledgeTag";

interface Props {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    productName: string;
    amount: number;
    status: OrderStatus;
    remark?: string;
  }) => void;
  annotate: boolean;
  onPickKnowledge: (id: string) => void;
}

interface ControlledForm {
  productName: string;
  amount: number;
  status: OrderStatus;
}

/** Q4：主体受控；备注非受控 ref */
export const CreateDrawer: React.FC<Props> = ({
  open,
  onClose,
  onSubmit,
  annotate,
  onPickKnowledge,
}) => {
  const [form, setForm] = useState<ControlledForm>({
    productName: "",
    amount: 99,
    status: "pending",
  });
  const remarkRef = useRef<HTMLTextAreaElement | null>(null);

  /* FILL:Q3 — 不可变更新：setForm(prev => ({ ...prev, ...partial })) */
  const patch = (_partial: Partial<ControlledForm>) => {
    throw new Error("FILL Q3: patch 不可变合并 form");
  };

  const handleOk = () => {
    if (!form.productName.trim()) return;
    /* FILL:Q4 — remark 从 remarkRef.current?.value 读取（非受控） */
    throw new Error("FILL Q4: onSubmit 时带上受控字段 + ref 备注");
    // onSubmit({ ... }); 然后重置 form / textarea，onClose()
    void onSubmit;
    void remarkRef;
    void onClose;
    void setForm;
  };

  return (
    <Drawer
      title={
        <span>
          新建订单
          <KnowledgeTag
            visible={annotate}
            ids={["Q3", "Q4", "Q21"]}
            onPick={onPickKnowledge}
          />
        </span>
      }
      open={open}
      onClose={onClose}
      width={400}
      destroyOnClose={false}
      extra={
        <Space>
          <Button onClick={onClose}>取消</Button>
          <Button type="primary" onClick={handleOk}>
            提交
          </Button>
        </Space>
      }
    >
      <Form layout="vertical">
        <Form.Item label="商品名（受控）" required>
          <Input
            value={form.productName}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              patch({ productName: e.target.value })
            }
          />
        </Form.Item>
        <Form.Item label="金额（受控）">
          <InputNumber
            style={{ width: "100%" }}
            min={1}
            value={form.amount}
            onChange={(v) => patch({ amount: Number(v) || 0 })}
          />
        </Form.Item>
        <Form.Item label="状态（受控）">
          <Select
            value={form.status}
            onChange={(v) => patch({ status: v as OrderStatus })}
            options={[
              { value: "pending", label: "待支付" },
              { value: "paid", label: "已支付" },
              { value: "shipped", label: "已发货" },
              { value: "cancelled", label: "已取消" },
            ]}
          />
        </Form.Item>
        <Form.Item
          label="备注（非受控 defaultValue + ref）"
          extra="提交时从 ref 读取，不进 React state"
        >
          <textarea
            ref={remarkRef}
            className="ant-input"
            defaultValue=""
            rows={3}
            placeholder="非受控字段"
            style={{ width: "100%", padding: 8 }}
          />
        </Form.Item>
      </Form>
    </Drawer>
  );
};
