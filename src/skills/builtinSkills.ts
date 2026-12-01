import type { ChatSkill } from '@/types/skill';

/** 内置 Skill：只读可勾选，影响报告结构 / 图表表格口径 */
export const BUILTIN_SKILLS: ChatSkill[] = [
  {
    id: 'report-md',
    name: '结构化报告',
    description: '按标题、结论、依据、建议输出分析报告',
    builtin: true,
    prompt: `【结构化报告规范】
请使用 Markdown 输出，建议结构：
1. 标题
2. 结论（3 条以内）
3. 依据与分析
4. 建议与下一步
条理清晰，避免空话。`,
  },
  {
    id: 'chart-first',
    name: '图表优先',
    description: '优先表格/图表，统一标题与字段口径',
    builtin: true,
    prompt: `【图库/表格规范】
在合适时优先给出结构化表格或图表说明：
- 表格需有明确标题与列名
- 图表需说明对比维度与单位
- 正文先给结论，再引用表/图要点
关键词：chart-first。`,
  },
  {
    id: 'fund-flow',
    name: '资金流向口径',
    description: '用表/图描述资金链路与流向分析',
    builtin: true,
    prompt: `【资金流向分析口径】
围绕资金链路进行分析：主体、方向、金额、时间、异常点。
尽量用表格或图表呈现流向关系；文字补充风险点与核查建议。
关键词：fund-flow。`,
  },
  {
    id: 'concise',
    name: '精简结论',
    description: '结论优先，控制篇幅',
    builtin: true,
    prompt: `【精简输出】
优先给出可执行结论；细节用短列表；默认不超过必要篇幅。`,
  },
];

export const BUILTIN_SKILL_MAP = new Map(
  BUILTIN_SKILLS.map((s) => [s.id, s]),
);
