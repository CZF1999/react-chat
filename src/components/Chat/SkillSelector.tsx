import React, { useCallback, useMemo, useState } from "react";
import { Button, Form, Input, Modal, Select, Space, message } from "antd";
import type { ChatSkill } from "@/types/skill";
import { BUILTIN_SKILLS } from "@/skills/builtinSkills";
import {
  loadCustomSkills,
  removeCustomSkill,
  upsertCustomSkill,
} from "@/utils/customSkillsStorage";

interface SkillSelectorProps {
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}

const SkillSelector: React.FC<SkillSelectorProps> = ({
  selectedIds,
  onChange,
  disabled,
}) => {
  const [customSkills, setCustomSkills] = useState<ChatSkill[]>(() =>
    loadCustomSkills(),
  );
  const [manageOpen, setManageOpen] = useState(false);
  const [form] = Form.useForm<{ name: string; prompt: string; description?: string }>();

  const allSkills = useMemo(
    () => [...BUILTIN_SKILLS, ...customSkills],
    [customSkills],
  );

  const options = useMemo(
    () =>
      allSkills.map((s) => ({
        value: s.id,
        label: `${s.name}${s.builtin ? "（内置）" : "（自定义）"}`,
      })),
    [allSkills],
  );

  const handleCreate = useCallback(async () => {
    try {
      const values = await form.validateFields();
      const id = `custom_${Date.now()}`;
      const next = upsertCustomSkill({
        id,
        name: values.name.trim(),
        description: values.description?.trim(),
        prompt: values.prompt.trim(),
        builtin: false,
      });
      setCustomSkills(next);
      form.resetFields();
      message.success("已添加自定义 Skill");
      onChange([...new Set([...selectedIds, id])]);
    } catch {
      /* validate fail */
    }
  }, [form, onChange, selectedIds]);

  const handleDelete = useCallback(
    (id: string) => {
      const next = removeCustomSkill(id);
      setCustomSkills(next);
      onChange(selectedIds.filter((x) => x !== id));
      message.success("已删除");
    },
    [onChange, selectedIds],
  );

  return (
    <div className="sbsjjc-chat__skills">
      <span className="sbsjjc-chat__skills-label">Skill</span>
      <Select
        mode="multiple"
        allowClear
        disabled={disabled}
        placeholder="选择输出规范（可多选）"
        value={selectedIds}
        onChange={onChange}
        options={options}
        optionFilterProp="label"
        maxTagCount="responsive"
        className="sbsjjc-chat__skills-select"
        popupMatchSelectWidth={false}
      />
      <Button
        type="link"
        size="small"
        disabled={disabled}
        onClick={() => setManageOpen(true)}
      >
        管理自定义
      </Button>

      <Modal
        title="自定义 Skill"
        open={manageOpen}
        onCancel={() => setManageOpen(false)}
        footer={null}
        destroyOnHidden
        width={520}
      >
        <Form form={form} layout="vertical" style={{ marginBottom: 16 }}>
          <Form.Item
            name="name"
            label="名称"
            rules={[{ required: true, message: "请输入名称" }]}
          >
            <Input placeholder="例如：汇报口吻" maxLength={40} />
          </Form.Item>
          <Form.Item name="description" label="简介">
            <Input placeholder="可选" maxLength={80} />
          </Form.Item>
          <Form.Item
            name="prompt"
            label="规范正文"
            rules={[{ required: true, message: "请输入提示词规范" }]}
          >
            <Input.TextArea
              rows={4}
              placeholder="将拼进 system，约束输出格式/风格"
              maxLength={2000}
              showCount
            />
          </Form.Item>
          <Button type="primary" onClick={() => void handleCreate()}>
            添加并勾选
          </Button>
        </Form>

        <div className="sbsjjc-chat__skills-custom-list">
          <div style={{ marginBottom: 8, color: "#666", fontSize: 13 }}>
            已保存的自定义 Skill
          </div>
          {customSkills.length === 0 ? (
            <div style={{ color: "#999", fontSize: 13 }}>暂无</div>
          ) : (
            customSkills.map((s) => (
              <div key={s.id} className="sbsjjc-chat__skills-custom-item">
                <div>
                  <strong>{s.name}</strong>
                  {s.description ? (
                    <div style={{ fontSize: 12, color: "#888" }}>
                      {s.description}
                    </div>
                  ) : null}
                </div>
                <Space>
                  <Button
                    size="small"
                    onClick={() => {
                      if (!selectedIds.includes(s.id)) {
                        onChange([...selectedIds, s.id]);
                      }
                    }}
                  >
                    勾选
                  </Button>
                  <Button
                    size="small"
                    danger
                    onClick={() => handleDelete(s.id)}
                  >
                    删除
                  </Button>
                </Space>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
};

export default SkillSelector;
