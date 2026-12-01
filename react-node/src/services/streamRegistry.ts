import type { ChatHistoryMessage } from './deepseekService.js';
import type { SSEEvent } from './aiService.js';

export type PushEventFn = (event: SSEEvent | string) => void;
export type EndFn = () => void;

export interface ActiveStreamEntry {
  sessionId: string;
  messageId: string;
  parentMessageId?: string;
  userMessage: string;
  history?: ChatHistoryMessage[];
  useMock: boolean;
  /** 本轮 Skill 规范（续写需保持一致） */
  skillsPrompt?: string;
  stopRequested: boolean;
  upstreamAbort: AbortController;
  pushEvent: PushEventFn;
  end: EndFn;
  accumulatedText: string;
  eventCount: number;
}

/** 暂停后保留的半成品，供 continue 使用 */
export interface StoppedSnapshot {
  sessionId: string;
  messageId: string;
  parentMessageId?: string;
  userMessage: string;
  history?: ChatHistoryMessage[];
  useMock: boolean;
  skillsPrompt?: string;
  accumulatedText: string;
  eventCount: number;
  stoppedAt: number;
}

function streamKey(sessionId: string, messageId: string): string {
  return `${sessionId}::${messageId}`;
}

const activeStreams = new Map<string, ActiveStreamEntry>();
const stoppedSnapshots = new Map<string, StoppedSnapshot>();

export function registerStream(
  entry: Omit<ActiveStreamEntry, 'stopRequested' | 'accumulatedText' | 'eventCount'> & {
    accumulatedText?: string;
    eventCount?: number;
  },
): ActiveStreamEntry {
  const key = streamKey(entry.sessionId, entry.messageId);
  // 同 key 若已有活动流，先请求停止旧流
  const existing = activeStreams.get(key);
  if (existing) {
    existing.stopRequested = true;
    existing.upstreamAbort.abort();
  }

  const full: ActiveStreamEntry = {
    ...entry,
    stopRequested: false,
    accumulatedText: entry.accumulatedText ?? '',
    eventCount: entry.eventCount ?? 0,
  };
  activeStreams.set(key, full);
  // 开始新流时清掉旧 snapshot，避免误用过期半成品
  stoppedSnapshots.delete(key);
  return full;
}

export function getActiveStream(
  sessionId: string,
  messageId: string,
): ActiveStreamEntry | undefined {
  return activeStreams.get(streamKey(sessionId, messageId));
}

export function appendStreamText(
  sessionId: string,
  messageId: string,
  text: string,
): void {
  const entry = activeStreams.get(streamKey(sessionId, messageId));
  if (!entry || !text) return;
  entry.accumulatedText += text;
}

export function bumpStreamEventCount(
  sessionId: string,
  messageId: string,
): number {
  const entry = activeStreams.get(streamKey(sessionId, messageId));
  if (!entry) return 0;
  entry.eventCount += 1;
  return entry.eventCount;
}

export function setStreamEventCount(
  sessionId: string,
  messageId: string,
  count: number,
): void {
  const entry = activeStreams.get(streamKey(sessionId, messageId));
  if (!entry) return;
  entry.eventCount = count;
}

/** 请求停止活动流；返回是否找到活动流 */
export function requestStop(
  sessionId: string,
  messageId: string,
): { found: boolean; entry?: ActiveStreamEntry } {
  const entry = activeStreams.get(streamKey(sessionId, messageId));
  if (!entry) return { found: false };
  entry.stopRequested = true;
  entry.upstreamAbort.abort();
  return { found: true, entry };
}

export function saveStoppedSnapshot(entry: ActiveStreamEntry): StoppedSnapshot {
  const snap: StoppedSnapshot = {
    sessionId: entry.sessionId,
    messageId: entry.messageId,
    parentMessageId: entry.parentMessageId,
    userMessage: entry.userMessage,
    history: entry.history,
    useMock: entry.useMock,
    skillsPrompt: entry.skillsPrompt,
    accumulatedText: entry.accumulatedText,
    eventCount: entry.eventCount,
    stoppedAt: Date.now(),
  };
  stoppedSnapshots.set(streamKey(entry.sessionId, entry.messageId), snap);
  return snap;
}

export function getStoppedSnapshot(
  sessionId: string,
  messageId: string,
): StoppedSnapshot | undefined {
  return stoppedSnapshots.get(streamKey(sessionId, messageId));
}

export function clearStoppedSnapshot(
  sessionId: string,
  messageId: string,
): void {
  stoppedSnapshots.delete(streamKey(sessionId, messageId));
}

export function unregisterStream(
  sessionId: string,
  messageId: string,
  opts?: { saveSnapshotIfStopped?: boolean },
): void {
  const key = streamKey(sessionId, messageId);
  const entry = activeStreams.get(key);
  if (!entry) return;
  if (opts?.saveSnapshotIfStopped && entry.stopRequested) {
    saveStoppedSnapshot(entry);
  }
  activeStreams.delete(key);
}

export function isStopRequested(
  sessionId: string,
  messageId: string,
): boolean {
  return Boolean(activeStreams.get(streamKey(sessionId, messageId))?.stopRequested);
}
