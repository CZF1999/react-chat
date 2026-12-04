import { Readable } from 'node:stream';
import { Router, type Request, type Response } from 'express';
import {
  generateStream,
  isMockDemoMessage,
  type SSEEvent,
} from '../services/aiService.js';
import {
  hasDeepSeekKey,
  streamDeepSeekChat,
  type ChatHistoryMessage,
} from '../services/deepseekService.js';
import {
  appendStreamText,
  bumpStreamEventCount,
  clearStoppedSnapshot,
  getActiveStream,
  getStoppedSnapshot,
  registerStream,
  requestStop,
  unregisterStream,
} from '../services/streamRegistry.js';
import {
  applySseEventToAccum,
  plainTextFromBlocks,
  rebuildBlockIdMap,
  type ContentBlock,
  type ThinkingStage,
} from '../services/streamContentAccum.js';
import {
  allocateMessagePair,
  buildHistoryFromLeaf,
  getMessageById,
  nextUserVersionIndex,
  toMessageId,
  updateSessionLeaf,
  upsertMessage,
  type MessageId,
} from '../services/messageStore.js';
import { assertSessionOwner } from '../services/sessionAccess.js';
import type { AuthedRequest } from '../middleware/auth.js';
import db from '../db.js';

const PERSIST_INTERVAL_MS = 2500;

async function guardChatSession(
  req: AuthedRequest,
  res: Response,
  sessionId: string,
): Promise<boolean> {
  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ error: '未登录或缺少 Authorization' });
    return false;
  }
  const result = await assertSessionOwner(sessionId, userId);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return false;
  }
  return true;
}

const router = Router();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function setupSseHeaders(req: Request, res: Response): void {
  res.status(200);
  res.set('Content-Type', 'text/event-stream; charset=utf-8');
  res.set('Cache-Control', 'no-cache');
  res.set('Connection', 'keep-alive');
  res.set('X-Accel-Buffering', 'no');
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Headers', 'Content-Type');

  if (req.socket) {
    req.socket.setNoDelay(true);
  }
}

function createSseReadable(res: Response): {
  readable: Readable;
  pushEvent: (event: SSEEvent | string) => void;
  end: () => void;
} {
  const readable = new Readable({
    read() {
      /* 由外部 push 驱动 */
    },
  });
  readable.pipe(res);

  return {
    readable,
    pushEvent(event) {
      if (typeof event === 'string') {
        readable.push(`data: ${event}\n\n`);
      } else {
        readable.push(`data: ${JSON.stringify(event)}\n\n`);
      }
    },
    end() {
      readable.push(null);
    },
  };
}

async function updateSessionPause(
  sessionId: string | undefined,
  state: {
    isPaused: boolean;
    pausedMessage?: string | null;
    resumeEventCount?: number | null;
  },
): Promise<void> {
  if (!sessionId || !db.pool) return;
  try {
    const fields: string[] = ['is_paused = ?', 'updated_at = ?'];
    const values: any[] = [state.isPaused ? 1 : 0, Date.now()];
    // 仅在显式传入时更新，避免 found:false 时把 paused_message 写成 null
    if ('pausedMessage' in state) {
      fields.push('paused_message = ?');
      values.push(state.pausedMessage ?? null);
    }
    if ('resumeEventCount' in state) {
      fields.push('resume_event_count = ?');
      values.push(state.resumeEventCount ?? null);
    }
    values.push(sessionId);
    await db.pool.query(
      `UPDATE sessions SET ${fields.join(', ')} WHERE id = ?`,
      values,
    );
  } catch (err) {
    console.error('[chat] 更新暂停元数据失败:', err);
  }
}

async function persistAssistantFromEntry(sessionId: string): Promise<void> {
  const entry = getActiveStream(sessionId);
  if (!entry) return;
  const content =
    entry.accumulatedText || plainTextFromBlocks(entry.contentBlocks);
  await upsertMessage({
    id: entry.messageId,
    sessionId,
    role: 'assistant',
    content,
    contentBlocks: entry.contentBlocks.length ? entry.contentBlocks : undefined,
    thinkingStages: entry.thinkingStages.length
      ? entry.thinkingStages
      : undefined,
    createdAt: Date.now(),
    parentId: entry.userMessageId ?? null,
    siblingGroupId: entry.messageId,
    versionIndex: 0,
  });
  entry.lastPersistAt = Date.now();
}

function wrapTrackedPush(
  sessionId: string,
  pushEvent: (event: SSEEvent | string) => void,
): (event: SSEEvent | string) => void {
  return (event) => {
    const entry = getActiveStream(sessionId);
    if (entry) {
      // meta 不进入内容累加 / eventCount
      if (typeof event !== 'string' && event.type === 'meta') {
        pushEvent(event);
        return;
      }
      applySseEventToAccum(
        event,
        entry.contentBlocks,
        entry.thinkingStages,
        entry.blockIdMap,
      );
      if (typeof event !== 'string') {
        if (event.type === 'text' && event.data && 'content' in event.data) {
          appendStreamText(
            sessionId,
            (event.data as { content: string }).content || '',
          );
        }
        if (event.type !== 'incomplete') {
          bumpStreamEventCount(sessionId);
        }
      } else {
        appendStreamText(sessionId, event);
        bumpStreamEventCount(sessionId);
      }

      const now = Date.now();
      if (now - entry.lastPersistAt >= PERSIST_INTERVAL_MS) {
        void persistAssistantFromEntry(sessionId);
      }
    } else if (
      typeof event !== 'string' &&
      event.type !== 'incomplete' &&
      event.type !== 'meta'
    ) {
      bumpStreamEventCount(sessionId);
    }
    pushEvent(event);
  };
}

async function pushMockStream(options: {
  message: string;
  sessionId?: string;
  resumeFrom?: number;
  skillsPrompt?: string;
  isAborted: () => boolean;
  pushEvent: (event: SSEEvent | string) => void;
}): Promise<{ stopped: boolean }> {
  const { message, sessionId, resumeFrom, skillsPrompt, isAborted, pushEvent } =
    options;

  const allEvents = generateStream(message, skillsPrompt);
  let from = resumeFrom && resumeFrom > 0 ? resumeFrom : 0;
  // 越界则回退到 0，避免空 slice 立刻 done、前端像「点了没反应」
  if (from >= allEvents.length) {
    console.warn(
      `[chat:mock] resumeFrom=${from} >= 总事件 ${allEvents.length}，回退到 0`,
    );
    from = 0;
  }
  const events = from > 0 ? allEvents.slice(from) : allEvents;
  console.log(
    `[chat:mock] session=${sessionId || 'anonymous'} 总事件 ${allEvents.length}，` +
      (from > 0
        ? `跳过前 ${from} 个，剩余 ${events.length} 个`
        : `全部 ${events.length} 个`) +
      `，SSE 结构化流式输出`,
  );

  const isJsonFallbackTest = /json.*错误|容错|fallback/.test(
    message.toLowerCase(),
  );

  let eventIndex = 0;
  for (const event of events) {
    if (isAborted()) break;

    pushEvent(event);
    eventIndex++;

    if (isJsonFallbackTest && eventIndex === 3) {
      await sleep(200);
      pushEvent(
        '这是一段原始文本（未包装为 JSON），用于测试前端 JSON.parse 容错。',
      );
      console.log('[chat:mock] 已注入原始文本（JSON 容错测试）');
      await sleep(150);
      pushEvent('{"type":"unknown_event","data":{"x":1}');
      console.log('[chat:mock] 已注入不完整 JSON（JSON 容错测试）');
    }

    let delay = 30;
    if (event.type === 'thinking') {
      delay = 600;
    } else if (event.type === 'table_loading' || event.type === 'chart_loading') {
      delay = 1000;
    } else if (event.type === 'data_chunk') {
      delay = 1200;
    } else if (event.type === 'text') {
      const hasChinese = /[一-鿿]/.test(event.data.content);
      delay = hasChinese ? 50 : 25;
    } else if (event.type === 'table_data' || event.type === 'chart_data') {
      delay = 100;
    } else if (event.type === 'done') {
      delay = 10;
    }

    await sleep(delay);
  }

  const stopped = isAborted();
  if (
    !stopped &&
    (events.length === 0 || events[events.length - 1].type !== 'done')
  ) {
    pushEvent({ type: 'done', data: null });
  }

  console.log(
    `[chat:mock] SSE 结构化输出${stopped ? '已停止(incomplete)' : '完成'}`,
  );
  return { stopped };
}

async function pushDeepSeekStream(options: {
  message: string;
  sessionId?: string;
  history?: ChatHistoryMessage[];
  assistantPrefix?: string;
  skillsPrompt?: string;
  messageId?: MessageId;
  userMessageId?: MessageId;
  isAborted: () => boolean;
  signal: AbortSignal;
  pushEvent: (event: SSEEvent | string) => void;
}): Promise<{ stopped: boolean }> {
  const {
    message,
    sessionId,
    history,
    assistantPrefix,
    skillsPrompt,
    messageId,
    userMessageId,
    isAborted,
    signal,
    pushEvent,
  } = options;

  console.log(
    `[chat:deepseek] session=${sessionId || 'anonymous'} model=${process.env.DEEPSEEK_MODEL || 'deepseek-chat'} history=${history?.length ?? 0} prefixLen=${assistantPrefix?.length ?? 0} skills=${skillsPrompt ? 'yes' : 'no'} messageId=${messageId ?? '-'} userMessageId=${userMessageId ?? '-'}`,
  );

  try {
    for await (const event of streamDeepSeekChat(
      message,
      signal,
      history,
      assistantPrefix,
      skillsPrompt,
    )) {
      if (isAborted() || signal.aborted) break;
      pushEvent(event);
    }
  } catch (err) {
    if (signal.aborted || isAborted()) {
      console.log('[chat:deepseek] 上游已中止（stop_stream / 断开）');
      return { stopped: true };
    }
    console.error('[chat:deepseek] 调用失败:', err);
    const msg = err instanceof Error ? err.message : String(err);
    pushEvent({
      type: 'text',
      data: { content: `\n\n⚠️ DeepSeek 调用失败：${msg}` },
    });
    pushEvent({ type: 'done', data: null });
    return { stopped: false };
  }

  const stopped = isAborted() || signal.aborted;
  if (!stopped) {
    // streamDeepSeekChat 通常已含 done；若无则补一个
    // 这里不强制补，避免双 done；前端对 done 仅 bump
  }
  console.log(
    `[chat:deepseek] SSE 输出${stopped ? '已停止(incomplete)' : '完成'}`,
  );
  return { stopped };
}

type RunStreamOptions = {
  message: string;
  sessionId: string;
  messageId: MessageId;
  userMessageId?: MessageId;
  /** 本轮 user 之前的叶子；后端据此查库拼 history */
  previousMessageId?: MessageId | null;
  assistantPrefix?: string;
  skillsPrompt?: string;
  resumeFrom?: number;
  useMock: boolean;
  req: Request;
  res: Response;
  /** continue 时带入已有半成品计数/前缀 */
  initialAccumulatedText?: string;
  initialEventCount?: number;
  initialContentBlocks?: ContentBlock[];
  initialThinkingStages?: ThinkingStage[];
  /** 是否在开流时写入本轮 user（continue 为 false） */
  persistUser?: boolean;
  userSiblingGroupId?: MessageId;
  userVersionIndex?: number;
  /** 是否推送 meta（新发送为 true，continue 为 false） */
  emitMeta?: boolean;
};

async function runRegisteredStream(options: RunStreamOptions): Promise<void> {
  const {
    message,
    sessionId,
    messageId,
    userMessageId,
    previousMessageId = null,
    assistantPrefix,
    skillsPrompt,
    resumeFrom,
    useMock,
    req,
    res,
    initialAccumulatedText = '',
    initialEventCount = 0,
    initialContentBlocks,
    initialThinkingStages,
    persistUser = true,
    userSiblingGroupId,
    userVersionIndex,
    emitMeta = true,
  } = options;

  const history = await buildHistoryFromLeaf(sessionId, previousMessageId);
  console.log(
    `[chat] history from DB: session=${sessionId} previous=${previousMessageId ?? '-'} len=${history.length}`,
  );

  if (persistUser && userMessageId != null) {
    await upsertMessage({
      id: userMessageId,
      sessionId,
      role: 'user',
      content: message,
      createdAt: Date.now(),
      parentId: previousMessageId ?? null,
      siblingGroupId: userSiblingGroupId ?? userMessageId,
      versionIndex: userVersionIndex ?? 0,
    });
  }

  const seedText = initialAccumulatedText || assistantPrefix || '';
  const starterBlocks: ContentBlock[] =
    initialContentBlocks && initialContentBlocks.length
      ? initialContentBlocks.map((b) => ({ ...b }))
      : seedText
        ? [{ type: 'text', text: seedText }]
        : [];
  const starterThinking: ThinkingStage[] = initialThinkingStages
    ? initialThinkingStages.map((s) => ({ ...s }))
    : [];

  await upsertMessage({
    id: messageId,
    sessionId,
    role: 'assistant',
    content: seedText || plainTextFromBlocks(starterBlocks),
    contentBlocks: starterBlocks.length ? starterBlocks : undefined,
    thinkingStages: starterThinking.length ? starterThinking : undefined,
    createdAt: Date.now(),
    parentId: userMessageId ?? null,
    siblingGroupId: messageId,
    versionIndex: 0,
  });
  await updateSessionLeaf(sessionId, messageId);

  setupSseHeaders(req, res);
  const { readable, pushEvent, end } = createSseReadable(res);

  let clientAborted = false;
  const upstreamAbort = new AbortController();

  const entry = registerStream({
    sessionId,
    messageId,
    userMessageId,
    previousMessageId,
    userMessage: message,
    useMock,
    skillsPrompt,
    upstreamAbort,
    pushEvent,
    end,
    accumulatedText: seedText,
    eventCount: initialEventCount,
    contentBlocks: starterBlocks,
    thinkingStages: starterThinking,
    blockIdMap: rebuildBlockIdMap(starterBlocks),
  });
  entry.lastPersistAt = Date.now();

  req.on('aborted', () => {
    clientAborted = true;
    entry.stopRequested = true;
    upstreamAbort.abort();
    try {
      readable.destroy();
    } catch {
      /* ignore */
    }
    console.log('[chat] 客户端连接已中止');
  });

  const isAborted = () =>
    entry.stopRequested || clientAborted || Boolean(req.aborted);

  const trackedPush = wrapTrackedPush(sessionId, pushEvent);

  if (emitMeta && userMessageId != null) {
    trackedPush({
      type: 'meta',
      data: {
        userMessageId,
        messageId,
        parentMessageId: previousMessageId ?? null,
      },
    });
  }

  let stopped = false;
  try {
    if (useMock) {
      const result = await pushMockStream({
        message,
        sessionId,
        resumeFrom,
        skillsPrompt,
        isAborted,
        pushEvent: trackedPush,
      });
      stopped = result.stopped;
    } else {
      const result = await pushDeepSeekStream({
        message,
        sessionId,
        history,
        assistantPrefix,
        skillsPrompt,
        messageId,
        userMessageId,
        isAborted,
        signal: upstreamAbort.signal,
        pushEvent: trackedPush,
      });
      stopped = result.stopped;
    }

    if (stopped && entry.stopRequested && !clientAborted) {
      pushEvent({
        type: 'incomplete',
        data: { reason: 'user_stop', messageId },
      });
      pushEvent({ type: 'done', data: null });
    }
  } catch (err) {
    console.error('[chat] SSE 推送错误:', err);
    try {
      if (!clientAborted) {
        pushEvent({
          type: 'text',
          data: {
            content: `\n\n⚠️ 服务错误：${err instanceof Error ? err.message : String(err)}`,
          },
        });
        pushEvent({ type: 'done', data: null });
      }
    } catch {
      // ignore
    }
  } finally {
    await persistAssistantFromEntry(sessionId);
    const shouldSnapshot = entry.stopRequested && !clientAborted;
    unregisterStream(sessionId, {
      saveSnapshotIfStopped: shouldSnapshot,
    });
    if (!clientAborted) {
      try {
        end();
      } catch {
        /* ignore */
      }
    }
  }
}

// POST /api/chat - SSE 流式聊天；服务端分配会话内 message id，首包 meta 下发
router.post('/', async (req: AuthedRequest, res: Response) => {
  const {
    message,
    sessionId,
    resumeFrom,
    demo,
    parentMessageId,
    previousMessageId,
    assistantPrefix,
    skillsPrompt,
    siblingGroupId,
  } = req.body as {
    message?: string;
    sessionId?: string;
    resumeFrom?: number;
    demo?: boolean;
    parentMessageId?: string | number | null;
    /** @deprecated 兼容旧字段名，等同 parentMessageId */
    previousMessageId?: string | number | null;
    assistantPrefix?: string;
    skillsPrompt?: string;
    /** 编辑重问：同轮兄弟组 id（正式序号） */
    siblingGroupId?: string | number;
  };

  if (!message || typeof message !== 'string' || !message.trim()) {
    res.status(400).json({ error: 'message 字段不能为空' });
    return;
  }
  if (!sessionId) {
    res.status(400).json({ error: 'sessionId 不能为空' });
    return;
  }
  if (!(await guardChatSession(req, res, sessionId))) return;

  const trimmed = message.trim();
  const useMock =
    demo === true || !hasDeepSeekKey() || isMockDemoMessage(trimmed);

  const parentRaw =
    parentMessageId !== undefined ? parentMessageId : previousMessageId;
  const parentId = toMessageId(parentRaw ?? null);

  let allocated: { userMessageId: MessageId; messageId: MessageId };
  try {
    allocated = await allocateMessagePair(sessionId);
  } catch (err) {
    console.error('[chat] 分配 message id 失败:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : '分配 message id 失败',
    });
    return;
  }

  const groupId = toMessageId(siblingGroupId);
  let userSiblingGroupId = allocated.userMessageId;
  let userVersionIndex = 0;
  if (groupId != null) {
    userSiblingGroupId = groupId;
    userVersionIndex = await nextUserVersionIndex(sessionId, groupId);
  }

  console.log(
    `[chat] allocate session=${sessionId} user=${allocated.userMessageId} assistant=${allocated.messageId} parent=${parentId ?? '-'} siblingGroup=${userSiblingGroupId} v=${userVersionIndex}`,
  );

  await runRegisteredStream({
    message: trimmed,
    sessionId,
    messageId: allocated.messageId,
    userMessageId: allocated.userMessageId,
    previousMessageId: parentId,
    assistantPrefix,
    skillsPrompt:
      typeof skillsPrompt === 'string' && skillsPrompt.trim()
        ? skillsPrompt.trim()
        : undefined,
    resumeFrom,
    useMock,
    req,
    res,
    persistUser: true,
    userSiblingGroupId,
    userVersionIndex,
    emitMeta: true,
  });
});

/** POST /api/chat/stop_stream - 停止本会话当前活跃流 */
router.post('/stop_stream', async (req: AuthedRequest, res: Response) => {
  const { sessionId } = req.body as { sessionId?: string };

  if (!sessionId) {
    res.status(400).json({ error: 'sessionId 不能为空' });
    return;
  }
  if (!(await guardChatSession(req, res, sessionId))) return;

  const { found, entry } = requestStop(sessionId);
  if (!found || !entry) {
    await updateSessionPause(sessionId, { isPaused: true });
    res.json({ success: true, found: false });
    return;
  }

  await updateSessionPause(sessionId, {
    isPaused: true,
    pausedMessage: entry.userMessage,
    resumeEventCount: entry.eventCount,
  });

  console.log(
    `[chat:stop_stream] session=${sessionId} messageId=${entry.messageId} eventCount=${entry.eventCount}`,
  );
  res.json({
    success: true,
    found: true,
    eventCount: entry.eventCount,
    messageId: entry.messageId,
  });
});

/** POST /api/chat/continue - 按 session 续写当前暂停的 assistant */
router.post('/continue', async (req: AuthedRequest, res: Response) => {
  const {
    sessionId,
    fallback_to_resume,
    message,
    assistantPrefix,
    resumeFrom,
    demo,
    skillsPrompt,
  } = req.body as {
    sessionId?: string;
    fallback_to_resume?: boolean;
    message?: string;
    assistantPrefix?: string;
    resumeFrom?: number;
    demo?: boolean;
    skillsPrompt?: string;
  };

  if (!sessionId) {
    res.status(400).json({ error: 'sessionId 不能为空' });
    return;
  }
  if (!(await guardChatSession(req, res, sessionId))) return;

  const snap = getStoppedSnapshot(sessionId);
  const useFallback = Boolean(fallback_to_resume);

  const userMessage = snap?.userMessage || (useFallback ? message : undefined);
  if (!userMessage || !String(userMessage).trim()) {
    res.status(400).json({
      error: '无法续写：缺少半成品快照，且未提供 fallback message',
    });
    return;
  }

  const messageId = snap?.messageId;
  if (messageId == null) {
    res.status(400).json({
      error: '无法续写：缺少 messageId（无快照）',
    });
    return;
  }

  const trimmed = String(userMessage).trim();
  const prefix =
    snap?.accumulatedText ||
    (useFallback ? assistantPrefix || '' : '') ||
    '';
  const eventCount =
    snap?.eventCount ??
    (useFallback && typeof resumeFrom === 'number' ? resumeFrom : 0);
  const resolvedParent = snap?.userMessageId;

  let resolvedPrevious =
    snap?.previousMessageId !== undefined ? snap.previousMessageId : null;
  if (resolvedPrevious == null && resolvedParent != null) {
    const userRow = await getMessageById(sessionId, resolvedParent);
    resolvedPrevious = userRow?.parentId ?? null;
  }

  let initialBlocks = snap?.contentBlocks;
  let initialThinking = snap?.thinkingStages;
  if ((!initialBlocks || !initialBlocks.length) && prefix) {
    const dbAssistant = await getMessageById(sessionId, messageId);
    if (dbAssistant?.contentBlocks && Array.isArray(dbAssistant.contentBlocks)) {
      initialBlocks = dbAssistant.contentBlocks as ContentBlock[];
    }
    if (
      dbAssistant?.thinkingStages &&
      Array.isArray(dbAssistant.thinkingStages)
    ) {
      initialThinking = dbAssistant.thinkingStages as ThinkingStage[];
    }
  }

  const resolvedSkills =
    snap?.skillsPrompt ||
    (typeof skillsPrompt === 'string' && skillsPrompt.trim()
      ? skillsPrompt.trim()
      : undefined);
  const useMock =
    snap?.useMock ??
    (demo === true || !hasDeepSeekKey() || isMockDemoMessage(trimmed));

  clearStoppedSnapshot(sessionId);
  await updateSessionPause(sessionId, {
    isPaused: false,
    pausedMessage: null,
    resumeEventCount: null,
  });

  console.log(
    `[chat:continue] session=${sessionId} messageId=${messageId} prefixLen=${prefix.length} resumeFrom=${eventCount} mock=${useMock} fromSnap=${Boolean(snap)} previous=${resolvedPrevious ?? '-'}`,
  );

  await runRegisteredStream({
    message: trimmed,
    sessionId,
    messageId,
    userMessageId: resolvedParent,
    previousMessageId: resolvedPrevious,
    assistantPrefix: prefix || undefined,
    skillsPrompt: resolvedSkills,
    resumeFrom: useMock ? eventCount : undefined,
    useMock,
    req,
    res,
    initialAccumulatedText: prefix,
    initialEventCount: eventCount,
    initialContentBlocks: initialBlocks,
    initialThinkingStages: initialThinking,
    persistUser: false,
    emitMeta: false,
  });
});

export default router;
