import type {
  MessageContent,
  ThinkingStage,
  TextContent,
  TableContent,
  ChartContent,
  SSEDataChunkData,
  SSEMetaData,
} from '@/types/chat';

/** @interview Q45 | ReadableStream 解析：增量块 / done / 中断语义 · react-interview-prep.md */
/** @interview Q50 | AI 协作可讲：SSE 解析单测、贴最小复现再改 · react-interview-prep.md */
export type GenerateId = (prefix: string) => string;

export interface ConsumeChatSSEParams {
  response: Response;
  signal?: AbortSignal;
  contentBlocks: MessageContent[];  // 内容块数组
  thinkingStages: ThinkingStage[];  // 思考阶段数组
  /** 已有 table/chart 下标映射（resume 时从已有 blocks 重建） */
  blockIdMap?: Map<string, number>;
  generateId: GenerateId;
  /** 每消费一个业务事件回调（用于 resumeFrom 计数） */
  onEventConsumed?: (totalCount: number) => void;
  /** 起始事件计数（续传时从已有 count 继续） */
  initialEventCount?: number;
  /** 有内容更新时回调（由外部做节流 flush） */
  onUpdate?: () => void;
  /** 服务端首包 meta：正式 message id */
  onMeta?: (data: SSEMetaData) => void;
}

export interface ConsumeChatSSEResult {
  eventCount: number;
  aborted: boolean;
  /** 服务端 stop_stream 优雅收尾（非客户端 abort） */
  incomplete: boolean;
  /** 是否收到过 type=done */
  receivedDone: boolean;
  /** 连接结束但既非 abort、也非 incomplete、也未收到 done（后端挂掉/断流） */
  prematureEnd: boolean;
}

function handleDataChunk(
  chunk: SSEDataChunkData,
  contentBlocks: MessageContent[],
  blockIdMap: Map<string, number>,
): void {
  if (import.meta.env.DEV) {
    console.log('handleDataChunk', chunk);
  }
  if (chunk.chunkType === 'table') {
    if (chunk.index === 0) {
      const idx = contentBlocks.length;
      blockIdMap.set(chunk.blockId, idx);
      contentBlocks.push({
        type: 'table',
        columns: chunk.columns!,
        data: chunk.rows || [],
        title: chunk.title,
      } as TableContent);
    } else {
      const idx = blockIdMap.get(chunk.blockId);
      if (idx === undefined) return;
      const block = contentBlocks[idx] as TableContent;
      contentBlocks[idx] = {
        ...block,
        data: [...block.data, ...(chunk.rows || [])],
      } as TableContent;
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
        chartType: chunk.chartType!,
        title: chunk.title,
        config: baseConfig,
      } as ChartContent);
    } else {
      const idx = blockIdMap.get(chunk.blockId);
      if (idx === undefined) return;
      const existing = contentBlocks[idx] as ChartContent;
      const newSeries = [
        ...(existing.config.series || []),
        ...(chunk.series || []),
      ];
      const newXAxis = chunk.xAxisData
        ? {
            ...(existing.config.xAxis || {}),
            data: [
              ...((existing.config.xAxis as { data?: string[] })?.data || []),
              ...chunk.xAxisData,
            ],
          }
        : existing.config.xAxis;
      contentBlocks[idx] = {
        ...existing,
        config: { ...existing.config, xAxis: newXAxis, series: newSeries },
      } as ChartContent;
    }
  }
}

function appendText(contentBlocks: MessageContent[], textContent: string) {
  const lastBlock = contentBlocks[contentBlocks.length - 1];
  if (lastBlock && lastBlock.type === 'text') {
    contentBlocks[contentBlocks.length - 1] = {
      type: 'text',
      text: (lastBlock as TextContent).text + textContent,
    };
  } else {
    contentBlocks.push({ type: 'text', text: textContent });
  }
}

function applyEvent(
  event: { type: string; data: any },
  ctx: {
    contentBlocks: MessageContent[];
    thinkingStages: ThinkingStage[];
    blockIdMap: Map<string, number>;
    generateId: GenerateId;
    bump: () => void;
  },
): boolean {
  const { contentBlocks, thinkingStages, blockIdMap, generateId, bump } = ctx;

  switch (event.type) {
    case 'thinking': {
      bump();
      thinkingStages.push({
        type: event.data.stage,
        message: event.data.message,
        timestamp: Date.now(),
      });
      return true;
    }
    case 'text': {
      bump();
      appendText(contentBlocks, event.data.content as string);
      return true;
    }
    case 'table_loading':
    case 'chart_loading': {
      bump();
      return true;
    }
    case 'table_data': {
      bump();
      handleDataChunk(
        {
          chunkType: 'table',
          blockId: `table_${generateId('blk')}`,
          index: 0,
          columns: event.data.columns,
          rows: event.data.data,
          title: event.data.title,
        },
        contentBlocks,
        blockIdMap,
      );
      return true;
    }
    case 'chart_data': {
      bump();
      handleDataChunk(
        {
          chunkType: 'chart',
          blockId: `chart_${generateId('blk')}`,
          index: 0,
          chartType: event.data.chartType,
          config: event.data.config,
          title: event.data.title,
        },
        contentBlocks,
        blockIdMap,
      );
      return true;
    }
    case 'data_chunk': {
      bump();
      handleDataChunk(event.data as SSEDataChunkData, contentBlocks, blockIdMap);
      return true;
    }
    case 'meta': {
      // 由外层 onMeta 处理，不计入内容更新 / eventCount
      return false;
    }
    case 'incomplete': {
      // 由外层标记 incomplete，不计入内容更新
      return false;
    }
    case 'done': {
      bump();
      return false;
    }
    default:
      return false;
  }
}

/**
 * 消费 chat SSE：按 \\n\\n 拆事件，写入 contentBlocks / thinkingStages。
 * 与 sendMessage / resumeStreaming 共用。
 */
export async function consumeChatSSE(
  params: ConsumeChatSSEParams,
): Promise<ConsumeChatSSEResult> {
  const {
    response,
    contentBlocks,
    thinkingStages,
    generateId,
    onEventConsumed,
    onUpdate,
    onMeta,
    initialEventCount = 0,
  } = params;

  if (!response.body) {
    throw new Error('不支持 ReadableStream');
  }

  const blockIdMap = params.blockIdMap ?? new Map<string, number>();
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let lineBuffer = '';
  let eventCount = initialEventCount;
  let aborted = false;
  let incomplete = false;
  let receivedDone = false;

  const bump = () => {
    eventCount++;
    onEventConsumed?.(eventCount);
  };

  const ctx = {
    contentBlocks,
    thinkingStages,
    blockIdMap,
    generateId,
    bump,
  };

  const handleParsedEvent = (event: { type: string; data: any }): boolean => {
    if (event.type === 'meta') {
      onMeta?.(event.data as SSEMetaData);
      return false;
    }
    if (event.type === 'incomplete') {
      incomplete = true;
      return false;
    }
    if (event.type === 'done') {
      receivedDone = true;
      // incomplete 后的收尾 done 不计入 eventCount，避免 resumeFrom 偏大
      if (incomplete) return false;
    }
    return applyEvent(event, ctx);
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      lineBuffer += chunk;
      const events = lineBuffer.split('\n\n');
      lineBuffer = events.pop() || '';
      let hasUpdates = false;

      for (const rawEvent of events) {
        for (const line of rawEvent.split('\n')) {
          if (!line.startsWith('data: ')) continue;
          const payload = line.slice(6);
          if (payload === '[DONE]') continue;

          try {
            const event = JSON.parse(payload) as { type: string; data: any };
            if (handleParsedEvent(event)) hasUpdates = true;
          } catch {
            contentBlocks.push({ type: 'text', text: payload });
            hasUpdates = true;
          }
        }
      }

      if (hasUpdates) onUpdate?.();
      // 收到 incomplete 后仍读完剩余帧（通常紧跟 done），不提前 cancel
    }

    if (lineBuffer.trim()) {
      for (const line of lineBuffer.split('\n')) {
        if (!line.startsWith('data: ') || line.slice(6) === '[DONE]') continue;
        const payload = line.slice(6);
        try {
          const event = JSON.parse(payload) as { type: string; data: any };
          if (event.type === 'meta') {
            onMeta?.(event.data as SSEMetaData);
            continue;
          }
          if (event.type === 'incomplete') {
            incomplete = true;
            continue;
          }
          if (event.type === 'done') {
            receivedDone = true;
            continue;
          }
          if (event.type === 'text') {
            appendText(contentBlocks, event.data.content);
            onUpdate?.();
          }
        } catch {
          contentBlocks.push({ type: 'text', text: payload });
          onUpdate?.();
        }
      }
    }
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      aborted = true;
    } else {
      throw err;
    }
  }

  const prematureEnd = !aborted && !incomplete && !receivedDone;
  return { eventCount, aborted, incomplete, receivedDone, prematureEnd };
}

/** resume 时从已有 contentBlocks 重建 blockIdMap */
export function rebuildBlockIdMap(
  contentBlocks: MessageContent[],
): Map<string, number> {
  const map = new Map<string, number>();
  for (let i = 0; i < contentBlocks.length; i++) {
    const b = contentBlocks[i];
    if (b.type === 'table') map.set(`resume_table_${i}`, i);
    else if (b.type === 'chart') map.set(`resume_chart_${i}`, i);
  }
  return map;
}
