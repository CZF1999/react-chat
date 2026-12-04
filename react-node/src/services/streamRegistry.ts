import type { SSEEvent } from './aiService.js';
import type { ContentBlock, ThinkingStage } from './streamContentAccum.js';

export type PushEventFn = (event: SSEEvent | string) => void;
export type EndFn = () => void;

export interface ActiveStreamEntry {
  sessionId: string;
  /** 会话内 assistant 消息序号 */
  messageId: number;
  userMessageId?: number;
  /** 本轮 user 之前的叶子，用于查库拼 history */
  previousMessageId?: number | null;
  userMessage: string;
  useMock: boolean;
  /** 本轮 Skill 规范（续写需保持一致） */
  skillsPrompt?: string;
  stopRequested: boolean;
  upstreamAbort: AbortController;
  pushEvent: PushEventFn;
  end: EndFn;
  accumulatedText: string;
  eventCount: number;
  contentBlocks: ContentBlock[];
  thinkingStages: ThinkingStage[];
  blockIdMap: Map<string, number>;
  /** 半成品落库节流 */
  lastPersistAt: number;
}

/** 暂停后保留的半成品，供 continue 使用（每 session 至多一条） */
export interface StoppedSnapshot {
  sessionId: string;
  messageId: number;
  userMessageId?: number;
  previousMessageId?: number | null;
  userMessage: string;
  useMock: boolean;
  skillsPrompt?: string;
  accumulatedText: string;
  eventCount: number;
  contentBlocks: ContentBlock[];
  thinkingStages: ThinkingStage[];
  stoppedAt: number;
}

/** 每会话同时仅一条活跃流 */
const activeStreams = new Map<string, ActiveStreamEntry>();
const stoppedSnapshots = new Map<string, StoppedSnapshot>();

export function registerStream(
  entry: Omit<
    ActiveStreamEntry,
    | 'stopRequested'
    | 'accumulatedText'
    | 'eventCount'
    | 'contentBlocks'
    | 'thinkingStages'
    | 'blockIdMap'
    | 'lastPersistAt'
  > & {
    accumulatedText?: string;
    eventCount?: number;
    contentBlocks?: ContentBlock[];
    thinkingStages?: ThinkingStage[];
    blockIdMap?: Map<string, number>;
  },
): ActiveStreamEntry {
  const existing = activeStreams.get(entry.sessionId);
  if (existing) {
    existing.stopRequested = true;
    existing.upstreamAbort.abort();
  }

  const full: ActiveStreamEntry = {
    ...entry,
    stopRequested: false,
    accumulatedText: entry.accumulatedText ?? '',
    eventCount: entry.eventCount ?? 0,
    contentBlocks: entry.contentBlocks ?? [],
    thinkingStages: entry.thinkingStages ?? [],
    blockIdMap: entry.blockIdMap ?? new Map(),
    lastPersistAt: 0,
  };
  activeStreams.set(entry.sessionId, full);
  stoppedSnapshots.delete(entry.sessionId);
  return full;
}

export function getActiveStream(
  sessionId: string,
): ActiveStreamEntry | undefined {
  return activeStreams.get(sessionId);
}

export function appendStreamText(sessionId: string, text: string): void {
  const entry = activeStreams.get(sessionId);
  if (!entry || !text) return;
  entry.accumulatedText += text;
}

export function bumpStreamEventCount(sessionId: string): number {
  const entry = activeStreams.get(sessionId);
  if (!entry) return 0;
  entry.eventCount += 1;
  return entry.eventCount;
}

export function requestStop(
  sessionId: string,
): { found: boolean; entry?: ActiveStreamEntry } {
  const entry = activeStreams.get(sessionId);
  if (!entry) return { found: false };
  entry.stopRequested = true;
  entry.upstreamAbort.abort();
  return { found: true, entry };
}

export function saveStoppedSnapshot(entry: ActiveStreamEntry): StoppedSnapshot {
  const snap: StoppedSnapshot = {
    sessionId: entry.sessionId,
    messageId: entry.messageId,
    userMessageId: entry.userMessageId,
    previousMessageId: entry.previousMessageId,
    userMessage: entry.userMessage,
    useMock: entry.useMock,
    skillsPrompt: entry.skillsPrompt,
    accumulatedText: entry.accumulatedText,
    eventCount: entry.eventCount,
    contentBlocks: entry.contentBlocks.map((b) => ({ ...b })),
    thinkingStages: entry.thinkingStages.map((s) => ({ ...s })),
    stoppedAt: Date.now(),
  };
  stoppedSnapshots.set(entry.sessionId, snap);
  return snap;
}

export function getStoppedSnapshot(
  sessionId: string,
): StoppedSnapshot | undefined {
  return stoppedSnapshots.get(sessionId);
}

export function clearStoppedSnapshot(sessionId: string): void {
  stoppedSnapshots.delete(sessionId);
}

export function unregisterStream(
  sessionId: string,
  opts?: { saveSnapshotIfStopped?: boolean },
): void {
  const entry = activeStreams.get(sessionId);
  if (!entry) return;
  if (opts?.saveSnapshotIfStopped && entry.stopRequested) {
    saveStoppedSnapshot(entry);
  }
  activeStreams.delete(sessionId);
}

export function isStopRequested(sessionId: string): boolean {
  return Boolean(activeStreams.get(sessionId)?.stopRequested);
}
