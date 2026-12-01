import { describe, expect, it } from 'vitest';
import { composeSkillPrompt, resolveSkillsByIds } from './composeSkillPrompt';

describe('composeSkillPrompt', () => {
  it('空选返回空串', () => {
    expect(composeSkillPrompt([])).toBe('');
    expect(composeSkillPrompt(undefined)).toBe('');
  });

  it('解析内置 skill 并生成 Active Skills 段', () => {
    const skills = resolveSkillsByIds(['chart-first', 'concise']);
    expect(skills.map((s) => s.id)).toEqual(['chart-first', 'concise']);
    const text = composeSkillPrompt(['chart-first']);
    expect(text).toContain('## Active Skills');
    expect(text).toContain('图表优先');
    expect(text).toContain('chart-first');
  });
});
