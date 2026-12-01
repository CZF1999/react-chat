export interface ChatSkill {
  id: string;
  name: string;
  description?: string;
  /** 拼进 system / 风格约束的正文 */
  prompt: string;
  builtin?: boolean;
}
