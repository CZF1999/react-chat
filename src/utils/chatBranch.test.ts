import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '@/types/chat';
import {
  getActivePath,
  leafForUserVersion,
  linkLinearParents,
  listSiblings,
  nextVersionIndex,
  resolveActiveLeafId,
} from './chatBranch';

function msg(
  partial: Partial<ChatMessage> & Pick<ChatMessage, 'id' | 'role'>,
): ChatMessage {
  return {
    content: partial.content ?? partial.id,
    createdAt: partial.createdAt ?? 0,
    ...partial,
  };
}

describe('getActivePath', () => {
  it('从叶子回溯到根', () => {
    const all = [
      msg({ id: 'u1', role: 'user', parentId: null, createdAt: 1 }),
      msg({ id: 'a1', role: 'assistant', parentId: 'u1', createdAt: 2 }),
      msg({ id: 'u2', role: 'user', parentId: 'a1', createdAt: 3 }),
      msg({ id: 'a2', role: 'assistant', parentId: 'u2', createdAt: 4 }),
    ];
    expect(getActivePath(all, 'a2').map((m) => m.id)).toEqual([
      'u1',
      'a1',
      'u2',
      'a2',
    ]);
  });

  it('leaf 不存在时返回空', () => {
    expect(getActivePath([msg({ id: 'u1', role: 'user' })], 'x')).toEqual([]);
  });
});

describe('listSiblings / nextVersionIndex', () => {
  it('按 versionIndex 列出同组 user', () => {
    const all = [
      msg({
        id: 'u2a',
        role: 'user',
        siblingGroupId: 'g',
        versionIndex: 0,
        parentId: 'a1',
      }),
      msg({
        id: 'u2b',
        role: 'user',
        siblingGroupId: 'g',
        versionIndex: 1,
        parentId: 'a1',
      }),
    ];
    const siblings = listSiblings(all, all[0]);
    expect(siblings.map((m) => m.id)).toEqual(['u2a', 'u2b']);
    expect(nextVersionIndex(all, 'g')).toBe(2);
  });
});

describe('leafForUserVersion', () => {
  it('走到该 user 下最深 assistant', () => {
    const all = [
      msg({ id: 'u2a', role: 'user', parentId: 'a1', createdAt: 3 }),
      msg({ id: 'a2a', role: 'assistant', parentId: 'u2a', createdAt: 4 }),
      msg({ id: 'u3', role: 'user', parentId: 'a2a', createdAt: 5 }),
      msg({ id: 'a3', role: 'assistant', parentId: 'u3', createdAt: 6 }),
    ];
    expect(leafForUserVersion(all, 'u2a')).toBe('a3');
  });

  it('尚无回复时叶子就是 user 自己', () => {
    const all = [msg({ id: 'u2b', role: 'user', parentId: 'a1' })];
    expect(leafForUserVersion(all, 'u2b')).toBe('u2b');
  });
});

describe('linkLinearParents', () => {
  it('无边时按 createdAt 串链', () => {
    const linked = linkLinearParents([
      msg({ id: 'u1', role: 'user', content: 'q1', createdAt: 1 }),
      msg({ id: 'a1', role: 'assistant', content: 'a1', createdAt: 2 }),
      msg({ id: 'u2', role: 'user', content: 'q2', createdAt: 3 }),
    ]);
    expect(linked.map((m) => m.parentId)).toEqual([null, 'u1', 'a1']);
    expect(linked[0].siblingGroupId).toBe('u1');
  });

  it('已有 parent 边时不重串', () => {
    const all = [
      msg({ id: 'u1', role: 'user', parentId: null, siblingGroupId: 'u1' }),
      msg({
        id: 'u1b',
        role: 'user',
        parentId: null,
        siblingGroupId: 'u1',
        versionIndex: 1,
      }),
    ];
    const linked = linkLinearParents(all);
    expect(linked[1].parentId).toBeNull();
    expect(linked[1].siblingGroupId).toBe('u1');
  });
});

describe('resolveActiveLeafId', () => {
  it('优先 preferred，否则取最新', () => {
    const all = [
      msg({ id: 'a', role: 'assistant', createdAt: 1 }),
      msg({ id: 'b', role: 'assistant', createdAt: 2 }),
    ];
    expect(resolveActiveLeafId(all, 'a')).toBe('a');
    expect(resolveActiveLeafId(all, null)).toBe('b');
  });
});
