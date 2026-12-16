import type { ChatMessage } from '@/types/chat';

/** @interview Q46 | 消息树/分支：可见路径与版本切换，纯函数易测 · react-interview-prep.md */
/** 从叶子沿 parentId 回溯到根，再 reverse 得到当前展示路径 */
export function getActivePath(
  all: ChatMessage[],
  leafId: string | null | undefined,
): ChatMessage[] {
  if (!leafId || !all.length) return [];
  const byId = new Map(all.map((m) => [m.id, m]));
  if (!byId.has(leafId)) return [];

  const path: ChatMessage[] = [];
  let cur: ChatMessage | undefined = byId.get(leafId);
  const seen = new Set<string>();
  while (cur) {
    if (seen.has(cur.id)) break;
    seen.add(cur.id);
    path.push(cur);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return path.reverse();
}

/** 同 siblingGroupId + 同 role 的兄弟版本，按 versionIndex 升序 */
export function listSiblings(
  all: ChatMessage[],
  msg: ChatMessage,
): ChatMessage[] {
  const groupId = msg.siblingGroupId || msg.id;
  return all
    .filter(
      (m) =>
        m.role === msg.role && (m.siblingGroupId || m.id) === groupId,
    )
    .sort(
      (a, b) =>
        (a.versionIndex ?? 0) - (b.versionIndex ?? 0) ||
        (a.createdAt ?? 0) - (b.createdAt ?? 0),
    );
}

/**
 * 取某 user 版本下优先子树的叶子：
 * 优先走其 assistant 子节点，再沿「每个节点取最新创建的子节点」走到最深。
 */
export function leafForUserVersion(
  all: ChatMessage[],
  userId: string,
): string {
  const childrenOf = (parentId: string) =>
    all
      .filter((m) => m.parentId === parentId)
      .sort(
        (a, b) =>
          (b.createdAt ?? 0) - (a.createdAt ?? 0) ||
          (b.versionIndex ?? 0) - (a.versionIndex ?? 0),
      );

  let curId = userId;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const kids = childrenOf(curId);
    if (!kids.length) return curId;
    const assistant = kids.find((k) => k.role === 'assistant');
    curId = (assistant ?? kids[0]).id;
  }
}

/**
 * 旧数据无树元数据时，按 createdAt 顺序串成单链，并补 siblingGroupId / versionIndex。
 * 已有 parent 边 / 兄弟版本时保持不变（仅补缺省字段）。
 * 注意：首轮多个 user 兄弟的 parentId 都是 null，不能仅凭「全员 parentId 空」去重串。
 */
export function linkLinearParents(messages: ChatMessage[]): ChatMessage[] {
  if (!messages.length) return messages;

  // 任意非空 parent、兄弟版本号、或已写入 siblingGroupId → 新模型，勿按时间重串
  const hasTreeMeta = messages.some(
    (m) =>
      m.parentId != null ||
      m.siblingGroupId != null ||
      (m.versionIndex ?? 0) > 0,
  );

  if (hasTreeMeta) {
    return messages.map((m) => ({
      ...m,
      siblingGroupId: m.siblingGroupId || m.id,
      versionIndex: m.versionIndex ?? 0,
      parentId: m.parentId ?? null,
    }));
  }

  const ordered = [...messages].sort(
    (a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0),
  );

  return ordered.map((m, i) => ({
    ...m,
    parentId: i === 0 ? null : ordered[i - 1].id,
    siblingGroupId: m.siblingGroupId || m.id,
    versionIndex: m.versionIndex ?? 0,
  }));
}

/** 推断默认叶子：优先 session 已存；否则取时间最新的一条 */
export function resolveActiveLeafId(
  messages: ChatMessage[],
  preferred?: string | null,
): string | null {
  if (preferred && messages.some((m) => m.id === preferred)) return preferred;
  if (!messages.length) return null;
  const latest = [...messages].sort(
    (a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0),
  )[0];
  return latest?.id ?? null;
}

/** 组内下一 versionIndex */
export function nextVersionIndex(
  all: ChatMessage[],
  siblingGroupId: string,
  role: ChatMessage['role'] = 'user',
): number {
  const siblings = all.filter(
    (m) => m.role === role && (m.siblingGroupId || m.id) === siblingGroupId,
  );
  if (!siblings.length) return 0;
  return Math.max(...siblings.map((m) => m.versionIndex ?? 0)) + 1;
}
