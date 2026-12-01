import type { ChatSkill } from '@/types/skill';

const STORAGE_KEY = 'chat_custom_skills';

export function loadCustomSkills(): ChatSkill[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (s): s is ChatSkill =>
          !!s &&
          typeof s === 'object' &&
          typeof (s as ChatSkill).id === 'string' &&
          typeof (s as ChatSkill).name === 'string' &&
          typeof (s as ChatSkill).prompt === 'string',
      )
      .map((s) => ({ ...s, builtin: false }));
  } catch {
    return [];
  }
}

export function saveCustomSkills(skills: ChatSkill[]): void {
  const cleaned = skills
    .filter((s) => !s.builtin)
    .map(({ id, name, description, prompt }) => ({
      id,
      name,
      description,
      prompt,
      builtin: false as const,
    }));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
}

export function upsertCustomSkill(skill: ChatSkill): ChatSkill[] {
  const list = loadCustomSkills();
  const idx = list.findIndex((s) => s.id === skill.id);
  const next = { ...skill, builtin: false };
  if (idx >= 0) list[idx] = next;
  else list.push(next);
  saveCustomSkills(list);
  return list;
}

export function removeCustomSkill(id: string): ChatSkill[] {
  const list = loadCustomSkills().filter((s) => s.id !== id);
  saveCustomSkills(list);
  return list;
}
