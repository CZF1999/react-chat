/**
 * 纯函数单测：用 node --experimental-strip-types 或 tsx 运行
 * pnpm exec tsx src/services/messageStore.history.test.ts
 */
import assert from 'node:assert/strict';
import { historyFromNodes, type DbMessageNode } from './messageStore.js';

function run() {
  const byId = new Map<string, DbMessageNode>([
    ['u1', { id: 'u1', role: 'user', content: '第一问', parentId: null }],
    [
      'a1',
      { id: 'a1', role: 'assistant', content: '第一答', parentId: 'u1' },
    ],
    ['u2', { id: 'u2', role: 'user', content: '第二问', parentId: 'a1' }],
    [
      'a2',
      { id: 'a2', role: 'assistant', content: '第二答', parentId: 'u2' },
    ],
    // 旁支不应出现在从 a2 回溯的路径外
    [
      'u1b',
      { id: 'u1b', role: 'user', content: '旁支问', parentId: null },
    ],
  ]);

  const hist = historyFromNodes(byId, 'a2', 20);
  assert.deepEqual(hist, [
    { role: 'user', content: '第一问' },
    { role: 'assistant', content: '第一答' },
    { role: 'user', content: '第二问' },
    { role: 'assistant', content: '第二答' },
  ]);

  assert.deepEqual(historyFromNodes(byId, null), []);
  assert.deepEqual(historyFromNodes(byId, 'missing'), []);

  // limit
  const limited = historyFromNodes(byId, 'a2', 2);
  assert.deepEqual(limited, [
    { role: 'user', content: '第二问' },
    { role: 'assistant', content: '第二答' },
  ]);

  // 环：不应死循环
  const cycle = new Map<string, DbMessageNode>([
    ['a', { id: 'a', role: 'user', content: 'A', parentId: 'b' }],
    ['b', { id: 'b', role: 'assistant', content: 'B', parentId: 'a' }],
  ]);
  const cycHist = historyFromNodes(cycle, 'a', 20);
  assert.equal(cycHist.length, 2);

  console.log('messageStore.history.test.ts: all passed');
}

run();
