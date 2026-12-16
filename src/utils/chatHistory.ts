import type { ChatMessage } from '@/types/chat';

/** @interview Q46 | 历史与分支解耦：分叉场景传 getActivePath 结果 · react-interview-prep.md */
/** 发给 DeepSeek 的多轮历史条数上限（不含当前 user 消息） */
export const CHAT_HISTORY_LIMIT = 20;

export type ChatHistoryItem = { role: 'user' | 'assistant'; content: string };

/**
 * 从消息列表提取纯文本历史（排除空内容 / 流式占位）。
 * 分叉场景请传入 getActivePath(...) 的结果，勿传含旁支的全量 bag。
 */
export function buildChatHistory(messages: ChatMessage[]): ChatHistoryItem[] {
  return messages
    .filter(
      (m) =>
        (m.role === 'user' || m.role === 'assistant') &&
        Boolean(m.content?.trim()) &&
        !m.isStreaming,
    )
    .slice(-CHAT_HISTORY_LIMIT)
    .map((m) => ({ role: m.role, content: m.content.trim() }));
}

/** 取本轮触发流式的用户消息（assistant 占位前一条 user） */
export function getCurrentRoundUserMessage(
  messages: ChatMessage[],
): ChatMessage | undefined {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === 'user' && messages[i].content?.trim()) {
      return messages[i];
    }
  }
  return undefined;
}

/** 从 contentBlocks 派生纯文本（真模型续写前缀） */
export function contentBlocksToPlainText(
  blocks: { type: string; text?: string }[] | undefined,
): string {
  if (!blocks?.length) return '';
  return blocks
    .filter((b) => b.type === 'text' && b.text)
    .map((b) => b.text as string)
    .join('');
}
