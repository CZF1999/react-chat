import { describe, it, expect } from 'vitest';
import { consumeChatSSE, rebuildBlockIdMap } from './consumeChatSSE';
import type { MessageContent } from '@/types/chat';

/** @interview Q50 | SSE 解析单测：贴期望/实际，先定位再改 · react-interview-prep.md */
describe('rebuildBlockIdMap', () => {
  it('为已有 table/chart 建立 resume 用下标映射', () => {
    const blocks: MessageContent[] = [
      { type: 'text', text: '前言' },
      {
        type: 'table',
        columns: [{ key: 'a', title: 'A', dataIndex: 'a' }],
        data: [],
      },
      {
        type: 'chart',
        chartType: 'bar',
        config: { series: [] },
      },
    ];
    const map = rebuildBlockIdMap(blocks);
    expect(map.get('resume_table_1')).toBe(1);
    expect(map.get('resume_chart_2')).toBe(2);
  });
});

describe('resumeFrom slice 语义', () => {
  it('跳过已消费事件，剩余从断点继续', () => {
    const all = ['e0', 'e1', 'e2', 'e3', 'e4'];
    const resumeFrom = 3;
    expect(all.slice(resumeFrom)).toEqual(['e3', 'e4']);
  });
});

describe('consumeChatSSE meta', () => {
  it('收到 meta 时回调正式 id 且不写入内容块', async () => {
    const payload =
      'data: {"type":"meta","data":{"userMessageId":1,"messageId":2,"parentMessageId":null}}\n\n' +
      'data: {"type":"text","data":{"content":"hi"}}\n\n' +
      'data: {"type":"done","data":null}\n\n';
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(payload));
        controller.close();
      },
    });
    const response = new Response(stream, {
      headers: { 'Content-Type': 'text/event-stream' },
    });
    const contentBlocks: MessageContent[] = [];
    const thinkingStages: never[] = [];
    let meta: { userMessageId: number; messageId: number } | null = null;
    const result = await consumeChatSSE({
      response,
      contentBlocks,
      thinkingStages,
      generateId: (p) => `${p}_1`,
      onMeta: (data) => {
        meta = data;
      },
    });
    expect(meta).toEqual({
      userMessageId: 1,
      messageId: 2,
      parentMessageId: null,
    });
    expect(contentBlocksToText(contentBlocks)).toContain('hi');
    expect(result.receivedDone).toBe(true);
  });
});

describe('consumeChatSSE incomplete', () => {
  it('收到 incomplete 时标记 incomplete 且不当作 abort', async () => {
    const payload =
      'data: {"type":"text","data":{"content":"你好"}}\n\n' +
      'data: {"type":"incomplete","data":{"reason":"user_stop","messageId":"m1"}}\n\n' +
      'data: {"type":"done","data":null}\n\n';
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(payload));
        controller.close();
      },
    });
    const response = new Response(stream, {
      headers: { 'Content-Type': 'text/event-stream' },
    });
    const contentBlocks: MessageContent[] = [];
    const thinkingStages: never[] = [];
    const result = await consumeChatSSE({
      response,
      contentBlocks,
      thinkingStages,
      generateId: (p) => `${p}_1`,
    });
    expect(result.incomplete).toBe(true);
    expect(result.aborted).toBe(false);
    expect(result.receivedDone).toBe(true);
    expect(result.prematureEnd).toBe(false);
    expect(contentBlocksToText(contentBlocks)).toContain('你好');
  });

  it('无 done 且无 incomplete 时标记 prematureEnd', async () => {
    const payload =
      'data: {"type":"text","data":{"content":"半成品"}}\n\n';
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(payload));
        controller.close();
      },
    });
    const response = new Response(stream, {
      headers: { 'Content-Type': 'text/event-stream' },
    });
    const contentBlocks: MessageContent[] = [];
    const thinkingStages: never[] = [];
    const result = await consumeChatSSE({
      response,
      contentBlocks,
      thinkingStages,
      generateId: (p) => `${p}_1`,
    });
    expect(result.prematureEnd).toBe(true);
    expect(result.receivedDone).toBe(false);
    expect(result.incomplete).toBe(false);
    expect(result.aborted).toBe(false);
  });
});

function contentBlocksToText(blocks: MessageContent[]): string {
  return blocks
    .filter((b) => b.type === 'text')
    .map((b) => (b as { text: string }).text)
    .join('');
}
