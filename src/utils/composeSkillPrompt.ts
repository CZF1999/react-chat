import type { ChatSkill } from '@/types/skill';
import { BUILTIN_SKILL_MAP } from '@/skills/builtinSkills';
import { loadCustomSkills } from '@/utils/customSkillsStorage';

/** 解析选中 id → Skill 列表（内置优先，再自定义） */
export function resolveSkillsByIds(ids: string[] | undefined): ChatSkill[] {
  if (!ids?.length) return [];
  const customMap = new Map(loadCustomSkills().map((s) => [s.id, s]));
  const out: ChatSkill[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    const skill = BUILTIN_SKILL_MAP.get(id) || customMap.get(id);
    if (skill) out.push(skill);
  }
  return out;
}

/**
 * 将选中 Skill 合并为一段可注入 system 的文本。
 * 空选返回空串。
 */
export function composeSkillPrompt(ids: string[] | undefined): string {
  const skills = resolveSkillsByIds(ids);
  if (!skills.length) return '';

  const body = skills
    .map((s, i) => `### ${i + 1}. ${s.name}\n${s.prompt.trim()}`)
    .join('\n\n');

  return `## Active Skills\n以下规范必须遵守，并体现在输出格式与图表/表格口径中：\n\n${body}`;
}
