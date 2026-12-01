import type { SSEEvent } from './aiService.js';
import type { ContentBlock, ThinkingStage } from './streamContentAccum.js';

export type PushEventFn = (event: SSEEvent | string) => void;
export type EndFn = () => void;

export interface ActiveStreamEntry {
  sessionId: string;
  messageId: string;
  userMessageId?: string;
  /** 本轮 user 之前的叶子，用于查库拼 history */
  previousMessageId?: string | null;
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

/** 暂停后保留的半成品，供 continue 使用（不再存 history 数组） */
export interface StoppedSnapshot {
  sessionId: string;
  messageId: string;
  userMessageId?: string;
  previousMessageId?: string | null;
  userMessage: string;
  useMock: boolean;
  skillsPrompt?: string;
  accumulatedText: string;
  eventCount: number;
  contentBlocks: ContentBlock[];
  thinkingStages: ThinkingStage[];
  stoppedAt: number;
}

function streamKey(sessionId: string, messageId: string): string {
  return `${sessionId}::${messageId}`;
}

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
  const key = streamKey(entry.sessionId, entry.messageId);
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
    contentBlocks: entry.contentBlocks ?? [],
    thinkingStages: entry.thinkingStages ?? [],
    blockIdMap: entry.blockIdMap ?? new Map(),
    lastPersistAt: 0,
  };
  activeStreams.set(key, full);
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
