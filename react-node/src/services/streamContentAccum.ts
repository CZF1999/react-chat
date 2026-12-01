/**
 * 服务端 SSE 事件 → contentBlocks / thinkingStages 累加（对齐前端 consumeChatSSE）
 */

import type { SSEEvent } from './aiService.js';

export type ContentBlock = Record<string, unknown> & { type: string };
export type ThinkingStage = {
  type: string;
  message: string;
  timestamp: number;
};

let blkCounter = 0;
function nextBlockId(prefix: string): string {
  return `${prefix}_${++blkCounter}_${Date.now()}`;
}

function appendText(contentBlocks: ContentBlock[], textContent: string): void {
  const last = contentBlocks[contentBlocks.length - 1];
  if (last && last.type === 'text') {
    contentBlocks[contentBlocks.length - 1] = {
      type: 'text',
      text: String(last.text || '') + textContent,
    };
  } else {
    contentBlocks.push({ type: 'text', text: textContent });
  }
}

function handleDataChunk(
  chunk: Record<string, any>,
  contentBlocks: ContentBlock[],
  blockIdMap: Map<string, number>,
): void {
  if (chunk.chunkType === 'table') {
    if (chunk.index === 0) {
      const idx = contentBlocks.length;
      blockIdMap.set(chunk.blockId, idx);
      contentBlocks.push({
        type: 'table',
        columns: chunk.columns,
        data: chunk.rows || [],
        title: chunk.title,
      });
    } else {
      const idx = blockIdMap.get(chunk.blockId);
      if (idx === undefined) return;
      const block = contentBlocks[idx];
      contentBlocks[idx] = {
        ...block,
        data: [...((block.data as any[]) || []), ...(chunk.rows || [])],
      };
    }
  } else if (chunk.chunkType === 'chart') {
    if (chunk.index === 0) {
      const baseConfig =
        chunk.config ||
        (chunk.xAxisData
          ? {
              xAxis: { type: 'category', data: chunk.xAxisData },
              series: chunk.series || [],
            }
          : { series: chunk.series || [] });
      const idx = contentBlocks.length;
      blockIdMap.set(chunk.blockId, idx);
      contentBlocks.push({
        type: 'chart',
        chartType: chunk.chartType,
        title: chunk.title,
        config: baseConfig,
      });
    } else {
      const idx = blockIdMap.get(chunk.blockId);
      if (idx === undefined) return;
      const existing = contentBlocks[idx];
      const config = (existing.config as Record<string, any>) || {};
      const newSeries = [...(config.series || []), ...(chunk.series || [])];
      const newXAxis = chunk.xAxisData
        ? {
            ...(config.xAxis || {}),
            data: [...((config.xAxis as { data?: string[] })?.data || []), ...chunk.xAxisData],
          }
        : config.xAxis;
      contentBlocks[idx] = {
        ...existing,
        config: { ...config, xAxis: newXAxis, series: newSeries },
      };
    }
  }
}

/** 将一条 SSE 事件写入累加器；返回是否有内容更新 */
export function applySseEventToAccum(
  event: SSEEvent | string,
  contentBlocks: ContentBlock[],
  thinkingStages: ThinkingStage[],
  blockIdMap: Map<string, number>,
): boolean {
  if (typeof event === 'string') {
    appendText(contentBlocks, event);
    return true;
  }

  switch (event.type) {
    case 'thinking':
      thinkingStages.push({
        type: event.data.stage,
        message: event.data.message,
        timestamp: Date.now(),
      });
      return true;
    case 'text':
      appendText(contentBlocks, event.data.content || '');
      return true;
    case 'table_loading':
    case 'chart_loading':
      return false;
    case 'table_data':
      handleDataChunk(
        {
          chunkType: 'table',
          blockId: `table_${nextBlockId('blk')}`,
          index: 0,
          columns: event.data.columns,
          rows: event.data.data,
          title: event.data.title,
        },
        contentBlocks,
        blockIdMap,
      );
      return true;
    case 'chart_data':
      handleDataChunk(
        {
          chunkType: 'chart',
          blockId: `chart_${nextBlockId('blk')}`,
          index: 0,
          chartType: event.data.chartType,
          config: event.data.config,
          title: event.data.title,
        },
        contentBlocks,
        blockIdMap,
      );
      return true;
    case 'data_chunk':
      handleDataChunk(event.data as Record<string, any>, contentBlocks, blockIdMap);
      return true;
    default:
      return false;
  }
}

export function rebuildBlockIdMap(
  contentBlocks: ContentBlock[],
): Map<string, number> {
  const map = new Map<string, number>();
  for (let i = 0; i < contentBlocks.length; i++) {
    const b = contentBlocks[i];
    if (b.type === 'table') map.set(`resume_table_${i}`, i);
    else if (b.type === 'chart') map.set(`resume_chart_${i}`, i);
  }
  return map;
}

export function plainTextFromBlocks(contentBlocks: ContentBlock[]): string {
  return contentBlocks
    .filter((b) => b.type === 'text' && b.text)
    .map((b) => String(b.text))
    .join('');
}
