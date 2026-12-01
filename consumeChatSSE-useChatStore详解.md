# consumeChatSSE 与 useChatStore 详解

> 本文说明前端 SSE 消费层与 Zustand 会话 store 的分工、数据流与暂停/续传协作。

## 总览

两者关系可以概括成：

- `consumeChatSSE`：纯 SSE **解析 + 原地拼装**（不碰 React / Zustand）
- `useChatStore`：会话状态、发请求、节流刷 UI、暂停/续传/落库；流式正文一律委托给 `consumeChatSSE`

```mermaid
flowchart TB
  UI[Chat UI] --> Store[useChatStore.sendMessage / resumeStreaming]
  Store --> FetchChat["fetch POST /api/chat"]
  Store --> FetchCont["fetch POST /api/chat/continue"]
  FetchChat --> SSE[ReadableStream]
  FetchCont --> SSE
  SSE --> Consume[consumeChatSSE]
  Consume -->|"原地改 contentBlocks / thinkingStages"| Mem[闭包数组]
  Consume -->|onUpdate| Flush[throttledFlush ~33ms]
  Flush --> StoreFlush[flushMessages]
  StoreFlush --> Zustand[sessions 不可变更新]
  Zustand --> UI
  Store -->|pause| StopAPI["POST /api/chat/stop_stream"]
  StopAPI -->|incomplete+done| SSE
```

---

## 一、`consumeChatSSE.ts`：流式协议消费层

### 1. 职责边界

它**只做三件事**：

1. 从 `Response.body` 按 SSE 帧读字节
2. 把 `data: {...}` 解析成业务事件
3. **原地写入**调用方传入的 `contentBlocks` / `thinkingStages`

它**不做**：发 HTTP、改 store、节流、重试、落库。这些全在 store。

入参关键字段：

| 字段 | 作用 |
|------|------|
| `response` | 已拿到的 fetch Response |
| `contentBlocks` / `thinkingStages` | **可变数组引用**，消费过程中直接 push / 替换 |
| `blockIdMap` | `blockId → contentBlocks 下标`，分片合并用；resume 时可外部传入 |
| `generateId` | 整包 `table_data`/`chart_data` 转成伪 `data_chunk` 时生成 blockId |
| `onEventConsumed` | 每成功处理一个业务事件，上报累计计数（给 `resumeFrom`） |
| `initialEventCount` | 续传起点计数 |
| `onUpdate` | 本轮 read 有内容变化时回调（store 用来节流 flush） |

返回：

| 字段 | 含义 |
|------|------|
| `eventCount` | 已计入的业务事件数（给 `resumeFrom`） |
| `aborted` | `AbortError`（删会话 / `stopStreaming` / 强制掐断） |
| `incomplete` | 收到 `incomplete` 事件：用户 `stop_stream` 优雅停 |
| `receivedDone` | 是否收到过 `done` |
| `prematureEnd` | 连接结束且非 abort、非 incomplete、也未收到 done → 可标 `streamFailed` 重试 |

`AbortError` → `aborted: true`；其它错误向上抛。产品暂停走 `incomplete`，**不是** `aborted`。

---

### 2. SSE 字节 → 事件帧

核心循环（概念）：

1. `reader.read()` 取字节块
2. `TextDecoder` 解码后拼进 `lineBuffer`
3. 按 `\n\n` 拆完整 SSE 帧；半帧留在 buffer
4. 帧内只处理 `data: ` 行；payload 为 `[DONE]` 则跳过
5. `JSON.parse` 成功则 `applyEvent`；失败则把裸文本塞进 text block（容错）
6. 本轮 read 若有更新，调用 `onUpdate?.()`

要点：

- **`onUpdate` 粒度**：按「一次 `reader.read()`」汇总，不是每个 token 立刻回调；再叠 store 的 33ms 节流，减轻渲染压力。
- **流结束尾巴**：若 `lineBuffer` 还有残留，只尽量补 `text`，逻辑比主循环窄（偏兜底）。
- **`bump()`**：每成功处理一个业务事件 `eventCount++` 并调 `onEventConsumed`。JSON 容错推入的裸文本不走 `bump`，不计 `resumeFrom`。

---

### 3. `applyEvent`：事件类型分发

| `event.type` | 行为 | 返回值 |
|--------------|------|--------|
| `thinking` | push `ThinkingStage`，bump | `true`（算 UI 更新） |
| `text` | `appendText`，bump | `true` |
| `table_loading` / `chart_loading` | 只 bump，不改 blocks | `true` |
| `table_data` | 转成 `index:0` 的 table `data_chunk` 语义 | `true` |
| `chart_data` | 转成 `index:0` 的 chart `data_chunk` 语义 | `true` |
| `data_chunk` | `handleDataChunk` | `true` |
| `incomplete` | 外层标 `incomplete=true`；**不** bump | `false`（优雅停信号） |
| `done` | 正常路径 bump；若已 `incomplete` 则**不计** eventCount | `false`（结束信号） |
| 其它 | 忽略 | `false` |

说明：

- 返回 `true`：本帧算「有更新」，参与 `hasUpdates`。
- 普通 `done` 仍会计数（后端 `resumeFrom` 会跳过它），但不触发内容更新语义。
- `incomplete` 之后通常紧跟 `done`：该收尾 `done` **不计入** `eventCount`，避免 `resumeFrom` 偏大；consume **不提前 cancel**，读完剩余帧再返回。
- `table_loading` / `chart_loading`：**只计数不落块**。当前消费层刻意忽略内容，避免骨架残留（与后端「loading 中断」测试对齐）。

整包兼容路径：

- `table_data` → 伪造成 `data_chunk`：`index:0`，`rows = event.data.data`，`blockId = table_${generateId('blk')}`
- `chart_data` 同理

因此「一次整表」和「多片 data_chunk」最终都走同一套 `handleDataChunk`。

---

### 4. `appendText`：相邻 text 合并

最后一个 block 若已是 `text`，字符串拼接；否则 `push` 新 text block。

中间插了 table/chart 后，后面的 token 会开**新的** text block——`contentBlocks` 是「按出现顺序的异构段列表」，不是单一大字符串。

---

### 5. `handleDataChunk`：分片合并核心

用 `blockIdMap: Map<string, number>` 做 **O(1) 定位**。

**表格**

| index | 行为 |
|-------|------|
| `0` | `push` 新 table block；`map.set(blockId, 下标)`；带 `columns` / 首批 `rows` / `title` |
| `>0` | `map.get(blockId)`；找不到则 **静默 return**（孤儿片丢弃）；找到则 `data = [...旧行, ...新行]` |

**图表**

| index | 行为 |
|-------|------|
| `0` | 建 chart：优先用 `chunk.config`，否则用 `xAxisData` + `series` 拼最小 config |
| `>0` | 追加 `series`；若本片带 `xAxisData` 则拼到已有 xAxis.data |

交叉推送（表0→图0→表1→图1）能工作，完全因为 **不同 `blockId` 进不同下标**，同 id 只追加自己的数组。

孤儿片 `idx === undefined` 直接 return：故意 fail-soft——乱序/丢首包时不崩 UI，但该片数据丢失。

---

### 6. `rebuildBlockIdMap`

从已有 `contentBlocks` 重建 map 时，使用**本地伪造 key**：

- table → `resume_table_${i}`
- chart → `resume_chart_${i}`

**不是**服务端的 `demo-sales-table` 之类 id。

含义：续传时只能保证「已有块还在数组里」；若服务端继续用原 `blockId` 推 `index>0`，**对不上 map**，追加会失败。

实务上：

- mock 的 `resumeFrom` 是「跳过已发事件再推后续事件」
- DeepSeek 侧更多靠 `assistantPrefix` 文本续写

这是当前设计上的已知边界，面试可主动说清。

---

## 二、`useChatStore.ts`：多会话状态 + 流式编排

### 1. 模块级闭包（不进 Zustand 序列化）

| Map / 常量 | 作用 |
|------------|------|
| `abortControllers` | `sessionId → AbortController`；**强制中断**用，产品暂停不 abort |
| `resumeEventCounts` | 暂停时记下已消费事件数 |
| `streamEventCounts` | 当前流实时计数（给 pause / 续传） |
| `lastPersistAt` | 流式中半成品落库节流（`PERSIST_INTERVAL_MS = 2500`） |
| `streamEpochs` | 防旧 `sendMessage` finally 踩踏 `resumeStreaming` |
| `generateId` | 简单递增 + 时间戳，给 session/msg/block 用 |

---

### 2. 会话生命周期（非流式部分）

- `initStore`：拉会话列表；设 `activeSessionId` 后 **`loadMessages`**；空则创建；失败降级本地会话
- `createSession` / `deleteSession` / `renameSession`：乐观本地 + API；删会话先 abort SSE
- `setActiveSession`：空消息会话自动 `loadMessages`
- `loadMessages` / `loadMoreMessages`：分页；保留 pause；补 `pausedAssistantId`；`resumeEventCount` 写回模块 Map
- `persistMessages`：整会话消息数组存后端
- `setDraftInput`：输入框草稿

流式真正相关的是：`flushMessages`、`sendMessage`、`pauseStreaming`、`resumeStreaming`、`stopStreaming`。

---

### 3. `flushMessages`：可变数组 → 不可变 store

消费层改的是闭包里的 `contentBlocks`；UI 要更新必须 `set`。

流程：

1. 找到 `sessionId` 下 `localId` 对应的 assistant 消息（优先最后一条，失败再 `findIndex`）
2. **浅拷贝** `contentBlocks` / `thinkingStages` 写进消息（避免引用被后续原地改脏）
3. `content` = 所有 text block 拼接（列表预览、历史摘要用）
4. `isStreaming` 同步到消息和 session
5. 若仍在流式 → `scheduleThrottledPersist`（≥2.5s **只** `persistMessages` 半成品；**不再**流式中软写 `PATCH .../pause`。pause 元数据在真正暂停/失败/结束时再写）

---

### 4. `sendMessage`：主链路

#### 4.1 入场

1. 校验 session / 非空 content
2. 生成 `parentMessageId`（user）、`localId`（assistant）
3. `buildChatHistory`：旧消息给真模型当上下文（首轮 attempt 才带）
4. 本地立刻 push user + 空 assistant（`isStreaming: true`）
5. 清 pause/fail 标记；记下 `pausedMessage` / ids（方便中途暂停）
6. 首条用户消息 → 截断当会话标题

#### 4.2 闭包工作区

- `contentBlocks = []`
- `thinkingStages = []`
- `sseEventCount = 0`
- `throttledFlush`：33ms 合并到 `flushMessages(..., isStreaming: true)`

`consumeChatSSE` 的 `onUpdate` 绑的就是这个 `throttledFlush`：token 再快，UI 大约 30fps 刷一次。

#### 4.3 重试环（最多 4 次：0 + 3）

```
attempt 0: 正常 POST（带 history）
失败非 Abort → wait 1s/2s/4s → attempt>0
attempt>0: isReconnecting；resumeFrom = sseEventCount；assistantPrefix = 已有纯文本
```

请求体关键字段：

- `message` / `sessionId`
- `history`：仅首次
- `resumeFrom`：mock 跳过已推事件
- `messageId` / `parentMessageId`：消息身份
- `assistantPrefix`：DeepSeek 类续写前缀

然后：

```ts
blockIdMap = rebuildBlockIdMap(contentBlocks)  // 首次为空 Map
await consumeChatSSE({ ..., initialEventCount: sseEventCount, onEventConsumed, onUpdate })
```

按返回值分支：

- `incomplete` → 保持 `isPaused`，`break`（用户 `stop_stream`）
- `aborted` → `break`（强制掐断）
- `prematureEnd` → 可重试；耗尽则 `streamFailed` + `isPaused`
- 正常完成 → `break`
- catch 非 Abort → 退避重试；耗尽塞错误文案 + `streamFailed`

#### 4.4 收尾

若 `streamEpoch` 仍是本轮且会话还在：

1. `flushMessages(..., isStreaming: false)` 最终态
2. `persistMessages`
3. 若非失败且非暂停 → API 清 pause；否则把 pause 元数据再写一次

---

### 5. `pauseStreaming` vs `stopStreaming`

| | pause（产品暂停） | stop（硬停） |
|--|-------|------|
| 打断方式 | `POST /api/chat/stop_stream` → SSE `incomplete` | `AbortController.abort()` |
| 保留半成品 | 是 | 是（消息还在） |
| `isPaused` | true | false |
| `resumeEventCount` | 写入 Map + session | 清空 |
| 能否继续 | `resumeStreaming` → `/continue` | 需重新发，不算续传 |

pause 还会：找「本轮」user（`getCurrentRoundUserMessage`）；按 `pausedAssistantId` 或「最近一条 assistant」定位半成品；立刻 `persistMessages` + pause API；**不** abort 聊天 SSE。

---

### 6. `resumeStreaming`

前置：`isPaused || streamFailed`；用 `pausedAssistantId` 或从后往前找最近 assistant（**不**死盯 `messages.at(-1)`）；能还原 `message` 文本。

1. **克隆**已有 `contentBlocks` / `thinkingStages`（继续在同一数组上 append）
2. `resumeFrom` 来自模块 Map 或 session 字段；**bump `streamEpochs`**
3. 本地清 pause UI；API 清 pause
4. 新 AbortController + `POST /api/chat/continue`（服务端 snapshot 优先；无则 `fallback_to_resume` 带 `resumeFrom` / `assistantPrefix`）
5. 再次 `consumeChatSSE`（`initialEventCount: resumeFrom`，`rebuildBlockIdMap`）
6. 结束同样 flush + persist（受 epoch 守卫）；失败则回到 paused/failed

与 `sendMessage` 的差异：不再插入新 user/assistant；接口是 `/continue`；不带完整 `history`；只续同一条 assistant。

---

### 7. 两文件如何咬合

| 关注点 | consumeChatSSE | useChatStore |
|--------|----------------|--------------|
| 读流 | `getReader` + 拆帧 | 不管 |
| 拼 table/chart | `handleDataChunk` + blockIdMap | 只传数组引用 |
| 刷新 UI | `onUpdate` 回调 | 33ms `flushMessages` |
| 事件计数 | `bump` / `eventCount` | 写入 `streamEventCounts` → pause/resume |
| 暂停 | 标 `incomplete`（非 aborted） | `stop_stream` + 存 count + 落半成品 |
| 继续 | 无感知 | `POST /continue` + snapshot/fallback |
| 重试 | `prematureEnd` 供上层判断 | 循环 + `resumeFrom` / prefix |
| 持久化 | 无 | 2.5s 仅 messages；结束/暂停再写 pause |

数据流一句话：

> Store 建空 assistant → `POST /chat` SSE → consume **原地**填 blocks → 节流 flush 进 Zustand；暂停走 `stop_stream`→`incomplete`；继续走 `/continue` 再 consume；约 2.5s 只落半成品 messages。

---

### 8. 与 mock 交叉推送的关系

后端 `yieldRoundRobin` 发出：`table idx0 → chart idx0 → table idx1 → …`

前端不关心顺序，只认：

1. `index===0` 建块并登记 `blockId`
2. 后续同 `blockId` 追加 rows/series

交叉推送是**验证 blockId 合并**的最好路径；`consumeChatSSE` 无需为交叉单独改逻辑。

---

## 相关源码

- [`src/utils/consumeChatSSE.ts`](src/utils/consumeChatSSE.ts)
- [`src/store/useChatStore.ts`](src/store/useChatStore.ts)（搜 `pauseStreaming` / `resumeStreaming`）
- [`src/api/chat.ts`](src/api/chat.ts)（`stopStreamAPI` / `continueChatAPI`）
- 后端：`streamRegistry`、`POST /api/chat/stop_stream`、`POST /api/chat/continue`

更细的运行时序见 [`useChatStore-执行顺序详解.md`](useChatStore-执行顺序详解.md)。
