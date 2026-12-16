import React, { useRef, useState } from "react";
import { Button, Drawer, Input, InputNumber, Select, Space } from "antd";
import type { TextAreaRef } from "antd/es/input/TextArea";
import type { CaseStatus } from "../types";
import { KnowledgeTag } from "./KnowledgeTag";

interface Props {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    owner: string;
    amount: number;
    status: CaseStatus;
    remark?: string;
  }) => void;
  annotate: boolean;
  onPickKnowledge: (id: string) => void;
}

interface ControlledForm {
  title: string;
  owner: string;
  amount: number;
  status: CaseStatus;
}

/** Q4：主体受控；备注用非受控 ref 对照 */
export const CreateDrawer: React.FC<Props> = ({
  open,
  onClose,
  onSubmit,
  annotate,
  onPickKnowledge,
}) => {
  const [form, setForm] = useState<ControlledForm>({
    title: "",
    owner: "张三",
    amount: 99,
    status: "draft",
  });
  const remarkRef = useRef<TextAreaRef>(null);

  const patch = (partial: Partial<ControlledForm>) => {
    setForm((prev) => ({ ...prev, ...partial }));
  };

  const handleOk = () => {
    if (!form.title.trim()) return;
    onSubmit({
      ...form,
      title: form.title.trim(),
      remark: remarkRef.current?.resizableTextArea?.textArea.value || undefined,
    });
    setForm({ title: "", owner: "张三", amount: 99, status: "draft" });
    const ta = remarkRef.current?.resizableTextArea?.textArea;
    if (ta) ta.value = "";
    onClose();
  };

  return (
    <Drawer
      title={
        <span>
          新建案例
          <KnowledgeTag
            visible={annotate}
            ids={["Q4", "Q21"]}
            onPick={onPickKnowledge}
          />
        </span>
      }
      open={open}
      onClose={onClose}
      width={400}
      destroyOnClose
    >
      <Space direction="vertical" style={{ width: "100%" }} size="middle">
        <label>
          标题（受控）
          <Input
            value={form.title}
            onChange={(e) => patch({ title: e.target.value })}
            placeholder="案例标题"
          />
        </label>
        <label>
          负责人（受控）
          <Input
            value={form.owner}
            onChange={(e) => patch({ owner: e.target.value })}
          />
        </label>
        <label>
          估算金额（受控）
          <InputNumber
            style={{ width: "100%" }}
            min={0}
            value={form.amount}
            onChange={(v) => patch({ amount: Number(v) || 0 })}
          />
        </label>
        <label>
          状态（受控）
          <Select
            style={{ width: "100%" }}
            value={form.status}
            onChange={(status) => patch({ status })}
            options={[
              { value: "draft", label: "草稿" },
              { value: "review", label: "评审中" },
              { value: "published", label: "已发布" },
              { value: "archived", label: "已归档" },
            ]}
          />
        </label>
        <label>
          备注（非受控 ref）
          <Input.TextArea ref={remarkRef} rows={3} placeholder="不进受控 state" />
        </label>
        <Button type="primary" block onClick={handleOk}>
          提交
        </Button>
      </Space>
    </Drawer>
  );
};
