import { describe, it, expect } from 'vitest';
import {
  buildChatHistory,
  contentBlocksToPlainText,
  getCurrentRoundUserMessage,
} from './chatHistory';
import type { ChatMessage } from '@/types/chat';

describe('buildChatHistory', () => {
  it('排除空内容与流式占位，并截取最近历史', () => {
    const messages: ChatMessage[] = [
      { id: '1', role: 'user', content: '你好' },
      { id: '2', role: 'assistant', content: '你好呀' },
      { id: '3', role: 'assistant', content: '', isStreaming: true },
      { id: '4', role: 'user', content: '   ' },
    ];
    expect(buildChatHistory(messages)).toEqual([
      { role: 'user', content: '你好' },
      { role: 'assistant', content: '你好呀' },
    ]);
  });
});

describe('getCurrentRoundUserMessage', () => {
  it('取最后一条有内容的 user，而不是第一条', () => {
    const messages: ChatMessage[] = [
      { id: 'u1', role: 'user', content: '旧问题' },
      { id: 'a1', role: 'assistant', content: '旧回答' },
      { id: 'u2', role: 'user', content: '本轮问题' },
      { id: 'a2', role: 'assistant', content: '半成品', isStreaming: true },
    ];
    expect(getCurrentRoundUserMessage(messages)?.id).toBe('u2');
    expect(getCurrentRoundUserMessage(messages)?.content).toBe('本轮问题');
  });
});

describe('contentBlocksToPlainText', () => {
  it('只拼接 text 块，供真模型续写前缀', () => {
    expect(
      contentBlocksToPlainText([
        { type: 'text', text: '你好' },
        { type: 'table' } as any,
        { type: 'text', text: '世界' },
      ]),
    ).toBe('你好世界');
  });
});
