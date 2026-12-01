# useChatStore 执行顺序详解

> 按**真实运行时序**说明 [`src/store/useChatStore.ts`](src/store/useChatStore.ts)。  
> 假定你已理解 [`consumeChatSSE`](src/utils/consumeChatSSE.ts)：它只负责读 SSE、原地改 `contentBlocks` / `thinkingStages`，并通过回调把「计数」和「该刷 UI」通知 store。

---

## 文档怎么读

本文按用户使用产品的时间线展开：

1. 模块加载（闭包准备好）
2. App 启动 → `initStore`
3. 切会话 → `loadMessages` / 上翻 → `loadMoreMessages`
4. 发消息 → `sendMessage`（含流式中的 flush / 落库）
5. 中途分支：`pauseStreaming` / `resumeStreaming` / `stopStreaming`
6. 其它 CRUD（创建 / 删除 / 重命名 / 草稿）

每一步写清：**谁调用 → 读了什么 → 写了什么 → 下一步跳哪**。

---

## 阶段 0：模块加载时发生什么

文件一被 import，立刻执行顶层代码（早于任何 React 渲染）：

```ts
const abortControllers = new Map<string, AbortController>();
const resumeEventCounts = new Map<string, number>();
const streamEventCounts = new Map<string, number>();
const lastPersistAt = new Map<string, number>();
const streamEpochs = new Map<string, number>(); // 防旧 sendMessage 收尾踩踏 resume
const PERSIST_INTERVAL_MS = 2500;
let idCounter = 0;
const generateId = (prefix) => `${prefix}_${++idCounter}_${Date.now()}`;
```

| 符号 | 生命周期 | 作用 |
|------|----------|------|
| `abortControllers` | 一次 SSE 连接期间 | **强制中断**（删会话 / `stopStreaming` / 连接断开兜底）；**产品暂停不走 abort** |
| `streamEventCounts` | 正在流式时 | 实时已消费事件数 |
| `resumeEventCounts` | 暂停之后、继续之前 | 续传用的 `resumeFrom` |
| `lastPersistAt` | 流式中 | 限制半成品 `persistMessages` 频率（约 2.5s） |
| `streamEpochs` | 每轮 send / resume 自增 | 旧 `sendMessage` finally 若 epoch 已变则不再 flush/清 pause |
| `generateId` | 全局 | session / msg / block 的本地 id |

这些**不进** Zustand `set`，原因：

1. `AbortController` 不可序列化  
2. 事件计数可能每秒上百次，放进 store 会拖垮渲染  
3. 按 `sessionId` 隔离，支持多会话并行 SSE  

**产品暂停口径（全文统一）：** 暂停 = `POST /api/chat/stop_stream` → 后端 Registry 停上游 → 原 SSE 推 `incomplete`+`done`（HTTP 200）。继续 = `POST /api/chat/continue`（服务端 snapshot 优先，客户端 `fallback_to_resume`）。

随后 `create(...)(devtools((set, get) => ({ ... })))` 注册所有 action；**此时还没有会话数据**，`sessions = []`，`activeSessionId = null`。

---

## 阶段 1：应用启动 → `initStore`

典型调用：根组件 `useEffect` → `initStore()`。

### 执行顺序

```
1. await fetchSessions()          // GET /api/sessions
2a. 有会话 → set({ sessions, activeSessionId: sessions[0].id })
     → await loadMessages(activeId)   // 刷新后自动拉历史，避免暂停态缺 user/assistant
2b. 无会话 → await createSession("新对话")
3. 若 API 抛错 → 降级：本地 generateId("session") 造一条空会话
```

`fetchSessions` 回来的 session **不含 messages**（`messages: []`），但可能带服务端 pause 元数据：

- `isPaused`
- `pausedMessage`
- `resumeEventCount`

`loadMessages` 会：写入 messages；`isStreaming=false`；保留 `isPaused` / `streamFailed`；用「最近一条 assistant」补 `pausedAssistantId`；用本轮 user 补 `pausedMessage`；若有 `resumeEventCount` 则写入 `resumeEventCounts` Map。

### `createSession` 内部顺序（被 init 或用户点击触发）

```
1. id = generateId("session")
2. try createSessionAPI(id, title)   // 失败只 log，仍继续本地
3. set：sessions append 新会话，activeSessionId = id
4. return id
```

---

## 阶段 2：进入某个会话 → `setActiveSession` → `loadMessages`

### 2.1 `setActiveSession(id)`

```
1. set({ activeSessionId: id })
2. 读 getSession(id)
3. 若 messages.length === 0 且 !isStreaming → loadMessages(id)
```

切换会话**不会**自动 abort 其它会话上的 SSE（后台会话可以继续流）。

### 2.2 `loadMessages(sessionId)` 顺序

```
1. set isLoadingMessages = true
2. await fetchMessages(sessionId)  → { messages, hasMoreOlder }
3. set 对该 session：
   - messages = 服务端消息
   - hasMoreOlder
   - isStreaming = false          // 刷新后不可能还挂着旧 reader
   - 若 s.isPaused && resumeEventCount 有值
       → resumeEventCounts.set(sessionId, s.resumeEventCount)
         （把服务端记住的进度灌回模块 Map，供「继续」）
   - 补齐 pausedAssistantId / pausedParentMessageId / pausedMessage
       （缺则用最后一条 assistant / 本轮 user 推断）
4. finally：isLoadingMessages = false
```

本轮 user 的推断用的是 `getCurrentRoundUserMessage`：从消息列表**从后往前**找最近一条非空 `user`。

### 2.3 上翻更早历史 → `loadMoreMessages`

```
1. 无 session / 正在 loading / !hasMoreOlder → return 0
2. set isLoadingOlder = true
3. pageNum = floor(已有条数 / 10) + 1
4. await fetchMessages(sessionId, pageNum, 10)
5. 按 id 去重后 prepend 到 messages 前面
6. 更新 hasMoreOlder，isLoadingOlder = false
7. return 新增条数（0 表示没有更多）
```

---

## 阶段 3：用户发送 → `sendMessage`（主路径）

这是全文最重要的执行链。下面按**行级时序**拆开。

### 3.1 入口校验

```
getSession(sessionId) 不存在 → return
content 全空白 → return
```

### 3.2 准备本轮身份与历史（尚未 set）

```
localId          = generateId("msg")     // assistant 消息 id
parentMessageId  = generateId("msg")     // user 消息 id
history          = buildChatHistory(session.messages)
                   // 过滤：只要 user/assistant、有 content、且 !isStreaming
                   // 再 slice 最后 20 条 → 给 DeepSeek 多轮
isFirstUser      = 当前还没有任何 user 消息
```

注意：`history` **不包含**即将发出的本轮 user；本轮原文走请求体里的 `message`。

### 3.3 构造两条消息对象

```
userMsg:      { id: parentMessageId, role: "user", content, createdAt }
assistantMsg: {
  id: localId,
  role: "assistant",
  content: "",
  contentBlocks: [],
  thinkingStages: [],
  isStreaming: true,
  createdAt
}
```

### 3.4 第一次 `set`：乐观上屏 + bump epoch

对该 `sessionId`：

| 字段 | 新值 |
|------|------|
| `messages` | 旧列表 + user + assistant |
| `isStreaming` | `true` |
| `isPaused` | `false` |
| `streamFailed` | `false` |
| `pausedMessage` | 本轮 `content`（方便中途暂停） |
| `pausedAssistantId` | `localId` |
| `pausedParentMessageId` | `parentMessageId` |
| `updatedAt` | now |

同时：`streamEpoch = (streamEpochs.get(sessionId)||0)+1`，`streamEpochs.set(sessionId, streamEpoch)`。后续收尾用该 epoch 判断是否已被 `resumeStreaming` 接手。

**此时 UI 已经能看到用户气泡 + 空的助手气泡（streaming）。**

### 3.5 首条消息改标题（异步 fire-and-forget）

```
if (isFirstUser) {
  void renameSession(sessionId, content.slice(0, 20) || "新对话")
}
```

`renameSession` 自己的顺序：先本地改 title → 再 `renameSessionAPI`。

### 3.6 建立「本次 send」私有闭包（不进 store）

```
contentBlocks   = []     // 之后交给 consumeChatSSE 原地 push/改
thinkingStages  = []
sseEventCount   = 0
lastFlushTime   = 0
pendingFlush    = false
FLUSH_INTERVAL_MS = 33
```

定义 `throttledFlush`：

```
若距上次 flush ≥ 33ms：
  lastFlushTime = now
  flushMessages(sessionId, localId, contentBlocks, thinkingStages, true)
  pendingFlush = false
否则：
  pendingFlush = true   // 标记：流结束后要补刷一次
```

含义：SSE 再密，UI 大约 30fps 更新一次。

---

### 3.7 重试循环：`for (attempt = 0; attempt <= 3; attempt++)`

`MAX_RETRIES = 3`，加上首次共最多 **4** 次连接。

#### 3.7.A `attempt > 0` 时先等待

```
1. set isReconnecting = true
2. await sleep(RETRY_DELAYS[attempt-1])   // 1s / 2s / 4s
3. set isReconnecting = false
```

**不清空**已展示的 `contentBlocks`——重试是续传，不是重来。

#### 3.7.B 挂上 AbortController

```
controller = new AbortController()
abortControllers.set(sessionId, controller)
```

`signal` 仍挂在 fetch 上：**删除会话 / 点「停止」/ 兜底断连** 会 `abort()`；**产品「暂停」不 abort**，改走 `stop_stream`（见阶段 5）。

#### 3.7.C 计算续传参数

| 变量 | attempt === 0 | attempt > 0 |
|------|---------------|-------------|
| `resumeFrom` | `0`（不传） | 当前 `sseEventCount` |
| `assistantPrefix` | 不传 | `contentBlocksToPlainText(contentBlocks)` |
| `history` | 传阶段 3.2 算好的 | **不传** |

#### 3.7.D `fetch` POST `/api/chat`

Body：

```json
{
  "message": "<用户原文>",
  "sessionId": "...",
  "history": [...],              // 仅首次
  "resumeFrom": <number>,        // 仅重试且 >0
  "messageId": "<localId>",
  "parentMessageId": "<parentMessageId>",
  "assistantPrefix": "..."       // 仅重试且有文本
}
```

`signal: controller.signal` —— abort 会取消这个 fetch，也会让后续 `reader.read` 抛 `AbortError`。

`!response.ok` → throw，进入 catch。

#### 3.7.E 进入 `consumeChatSSE`（阻塞直到流结束或 abort）

```
blockIdMap = rebuildBlockIdMap(contentBlocks)
  // 首次：空 Map
  // 重试：按已有 table/chart 下标写入 resume_table_i / resume_chart_i

result = await consumeChatSSE({
  response,
  contentBlocks,          // 同一引用，原地改
  thinkingStages,
  blockIdMap,
  generateId,
  initialEventCount: sseEventCount,
  onEventConsumed: (n) => {
    sseEventCount = n
    streamEventCounts.set(sessionId, n)
  },
  onUpdate: throttledFlush   // 每次 read 有更新就尝试 33ms flush
})
```

**在这段 await 期间，真正发生的微观循环是：**

```
TCP 到一块数据
  → consume 拆 SSE 帧、applyEvent、改 contentBlocks
  → bump → 更新 sseEventCount / streamEventCounts
  → onUpdate → throttledFlush
       →（过 33ms 门槛则）flushMessages(..., isStreaming: true)
            → set 不可变更新 UI
            → 若距上次落库 ≥ 2.5s → scheduleThrottledPersist
                 → 仅 persistMessages（半成品）
                 → 不再软写 PATCH .../pause
```

`consumeChatSSE` 返回：`{ eventCount, aborted, incomplete, receivedDone, prematureEnd }`。

#### 3.7.F consume 返回之后

```
sseEventCount = result.eventCount
streamEventCounts.set(sessionId, sseEventCount)

if (pendingFlush) {
  flushMessages(..., true)   // 补上节流丢掉的最后一帧
}

if (result.incomplete) {
  // 用户 stop_stream 优雅停：保持 isPaused，不重试
  resumeEventCounts.set(...); set isPaused=true; break
}
if (result.aborted) break   // 强制 abort（删会话/停止）
if (result.prematureEnd) {
  // 连接断且无 done：可重试；耗尽则 streamFailed+isPaused
  attempt < MAX → continue；否则标失败 break
}
break  // 正常完成
```

#### 3.7.G `catch`

```
若 err.name === "AbortError" → break（与 aborted 同类）

若 attempt === MAX_RETRIES（最后一次仍失败）：
  contentBlocks.push(错误文本 block)
  set session：
    streamFailed = true
    isPaused = true
    pausedMessage / pausedAssistantId / pausedParentMessageId
    resumeEventCount = sseEventCount
  resumeEventCounts.set(sessionId, sseEventCount)

否则：进入下一 attempt（前面 3.7.A 会 sleep）
```

#### 3.7.H `finally`（每个 attempt 都会走）

```
abortControllers.delete(sessionId)
```

注意：成功或失败都会删；若马上又 retry，下一轮 3.7.B 会挂新的 controller。

---

### 3.8 循环结束后的收尾（`sendMessage` 尾声）

```
若 streamEpochs.get(sessionId) !== 本轮 streamEpoch → return（已被 resume 接手）
stillExists = getSession(sessionId)
若会话已被删掉 → 什么都不做，函数结束

否则：
  1. flushMessages(..., isStreaming: false)   // 最终态，关 streaming 动画
  2. persistMessages(sessionId)               // 全量落库
  3. lastPersistAt.delete(sessionId)
  4. 同步服务端 pause 元数据：
     - 若 !streamFailed && !isPaused
         → updatePauseStateAPI 清空 pause
     - 若 streamFailed || isPaused
         → updatePauseStateAPI 写入 pause + resumeEventCount
  5. streamEventCounts.delete；若 epoch 仍是本轮 → streamEpochs.delete
```

到这里，一次「发送」的主路径结束。

---

## 阶段 4：流式中的两条旁路（被 send 间接触发）

### 4.1 `flushMessages` 每次被调用时的顺序

入参：`sessionId, localId, contentBlocks, thinkingStages, isStreaming`

```
1. set(state => map 对应 session)：
   a. 取 messages 最后一条
   b. 若 last.id === localId 且 role === assistant（快路径）：
        拷贝 contentBlocks / thinkingStages
        content = 所有 text block 拼接
        该消息 isStreaming = 入参
        session.isStreaming = 入参
        updatedAt = now
   c. 否则 findIndex(localId) 慢路径，同上
2. 若 isStreaming === true：
     scheduleThrottledPersist(get, sessionId)
```

**浅拷贝必须做**：否则 store 里保存的数组引用会在下次 consume 原地修改时被改脏，React 可能发现不了变化。

### 4.2 `scheduleThrottledPersist` 顺序

```
now - lastPersistAt < 2500ms → return（跳过）
lastPersistAt.set(now)
persistMessages(sessionId)                    // 仅半成品 messages
// 不再软写 PATCH .../pause；pause 元数据只在真正暂停/失败/结束时写
```

目的：刷新后半成品消息可恢复；pause 游标留给用户暂停或流失败时再写。

### 4.3 `persistMessages` 顺序

```
getSession → 无消息则 return
await saveMessagesAPI(sessionId, session.messages)
失败只 console.error
```

---

## 阶段 5：用户点「暂停」→ `pauseStreaming`

可与阶段 3.7.E 的 await **并发**：UI 事件与正在跑的 `sendMessage` 协作，**不**对聊天 SSE 调 `AbortController.abort()`。

### 执行顺序

```
1. 读 session；若 !isStreaming → return
2. count = streamEventCounts.get(sessionId) || 0
   userMsg = getCurrentRoundUserMessage(messages)
   找半成品 assistant：
     pausedAssistantId 命中 → 用该条
     否则 messages 里从后往前找最近一条 assistant（不要求 messages.at(-1)）
3. set session：
     isStreaming = false
     isPaused = true
     streamFailed = false
     pausedMessage / pausedAssistantId / pausedParentMessageId / resumeEventCount
     将该 assistant 的 isStreaming 清 false（半成品可渲染）
4. resumeEventCounts.set(sessionId, count)
5. persistMessages(sessionId)                 // 立刻落半成品
6. updatePauseStateAPI(同上 pause 字段)
7. await stopStreamAPI({ sessionId, messageId: assistant.id })
   // POST /api/chat/stop_stream
   // 后端：Registry 置 stop → abort 上游模型 → 原 SSE 推 incomplete + done（HTTP 200）
```

### 与 `sendMessage` 的汇合

```
原 SSE 收到 incomplete → consume 返回 { incomplete: true, aborted: false, receivedDone: true }
sendMessage：result.incomplete → 保持 isPaused，break
进入 3.8 收尾（若 epoch 未变）：
  flushMessages(..., false)
  persistMessages
  因 isPaused === true → updatePauseStateAPI 保持 pause
```

半成品留在对应 assistant 的 `contentBlocks` 里。`abort` 留给删会话 / `stopStreaming` / 连接断开兜底。

---

## 阶段 6：用户点「继续」→ `resumeStreaming`

### 6.1 前置守卫（任一失败直接 return）

```
无 session → return
既不是 isPaused 也不是 streamFailed → return
定位 assistant：
  pausedAssistantId 命中 → 用该条
  否则从后往前找最近一条 assistant
  找不到 → return（不再死盯 messages.at(-1)）
还原不出 message 文本 → return
```

### 6.2 恢复工作区（从半成品起步）

```
localId = assistantMsg.id
parentMessageId = pausedParentMessageId || 本轮 user.id
message = pausedMessage || 本轮 user.content

contentBlocks = [...assistantMsg.contentBlocks]   // 拷贝，后续继续 append
thinkingStages = [...assistantMsg.thinkingStages]

resumeFrom = resumeEventCounts.get(sessionId)
          || session.resumeEventCount
          || 0
resumeEventCounts.delete(sessionId)
streamEventCounts.set(sessionId, resumeFrom)
streamEpoch = (streamEpochs.get || 0) + 1
streamEpochs.set(sessionId, streamEpoch)          // bump，旧 send 收尾失效
```

### 6.3 本地与服务端先清「暂停态」

```
set：isStreaming=true, isPaused=false, streamFailed=false, isReconnecting=false
updatePauseStateAPI 清空 pause
```

### 6.4 再拉一条 SSE（无重试环）

```
new AbortController → abortControllers.set
定义同样的 33ms throttledFlush
blockIdMap = rebuildBlockIdMap(contentBlocks)
assistantPrefix = contentBlocksToPlainText(contentBlocks)

fetch POST /api/chat/continue {
  sessionId,
  messageId: localId,
  // 优先服务端 stopped snapshot；若无 snapshot：
  fallback_to_resume: true,
  message, resumeFrom, parentMessageId, assistantPrefix
  // 注意：不带 history；也不再 POST /api/chat
}

await consumeChatSSE({ initialEventCount: resumeFrom, ... })
```

后端：有 snapshot 则从断点续推；否则用客户端 prefix / resumeFrom（DeepSeek = `assistantPrefix` prefill；mock = `resumeFrom` 切片 + 越界 clamp）。

### 6.5 结束

```
pendingFlush → 补 flush(..., true)
成功路径：下面 finally 里清 pause
失败（非 Abort）：
  contentBlocks 推错误文本
  set streamFailed + isPaused + resumeEventCount
  resumeEventCounts.set(...)
finally：
  abortControllers.delete
  若 streamEpoch 仍是本轮：
    flushMessages(..., false)
    persistMessages
    若未失败且未再暂停 → API 清 pause
  streamEventCounts.delete；epoch 匹配则 streamEpochs.delete
```

与 `sendMessage` 对比：

| 步骤 | sendMessage | resumeStreaming |
|------|-------------|-----------------|
| 插入 user/assistant | 是 | 否，续写同一条 |
| 接口 | `POST /api/chat` | `POST /api/chat/continue` |
| history | 首次有 | 无 |
| 起点 blocks | 空数组 | 已有半成品拷贝 |
| 自动重试 | 最多 4 次 | 单次 |
| epoch | 本轮自增 | bump，使旧 send 收尾跳过 |

---

## 阶段 7：用户点「停止」→ `stopStreaming`

硬停，**不可继续**（与产品「暂停」不同：这里才 `abort()`）：

```
1. abort + 删 abortControllers（强制掐断当前 fetch/reader）
2. 删 streamEventCounts / resumeEventCounts / lastPersistAt
3. set：
     isStreaming=false
     isPaused=false
     streamFailed=false
     清空 pausedMessage / pausedAssistantId / pausedParentMessageId / resumeEventCount
4. persistMessages
5. updatePauseStateAPI 清空
```

若此时 `sendMessage` 仍在 await：会走 Abort → `result.aborted` → 收尾；因本地已 `isPaused=false`，收尾会清 pause API。

`stopAllStreaming`：对所有 controller abort，只把各 session 的 `isStreaming/streamFailed` 置 false，**不做**精细 pause 清理（偏全局急停）。

`deleteSession`：同样先 abort 该会话 controller，再调删除 API。

---

## 阶段 8：其它操作穿插时的顺序

### 删除会话 `deleteSession`

```
1. 若有 controller → abort + delete Map
2. deleteSessionAPI
3. set 过滤 sessions；若删的是 active → 切到剩余第一个或 null
```

### 输入草稿 `setDraftInput`

仅改对应 session 的 `draftInput`，与 SSE 无关。

---

## 总时序图（一次完整发送 + 可选暂停继续）

```mermaid
sequenceDiagram
  participant UI
  participant Store as useChatStore
  participant Maps as ModuleMaps
  participant API as Backend
  participant SSE as consumeChatSSE

  UI->>Store: initStore
  Store->>API: fetchSessions
  Store->>API: loadMessages active

  UI->>Store: sendMessage
  Store->>Store: set user+assistant 上屏
  Store->>Maps: streamEpochs bump + abortControllers.set
  Store->>API: POST /chat
  API-->>SSE: ReadableStream
  loop 每个 TCP chunk
    SSE->>SSE: applyEvent 改 contentBlocks
    SSE->>Maps: streamEventCounts
    SSE->>Store: onUpdate throttledFlush
    Store->>Store: flushMessages 33ms
    Store->>API: persistMessages ~2.5s 半成品
  end

  opt 用户暂停
    UI->>Store: pauseStreaming
    Store->>Maps: resumeEventCounts.set
    Store->>API: persist + pause 元数据
    Store->>API: POST /chat/stop_stream
    API-->>SSE: incomplete + done
    SSE-->>Store: incomplete true
  end

  Store->>Store: flush false + persistMessages

  opt 用户继续
    UI->>Store: resumeStreaming
    Store->>Maps: streamEpochs bump
    Store->>API: POST /chat/continue
    Store->>SSE: consume 追加半成品
  end
```

---

## 请求字段在整条链上的位置（速查）

| 字段 | 写入时机 | 消费方 |
|------|----------|--------|
| `message` | send / continue fallback | mock 选流；DeepSeek 当前问句 |
| `history` | 仅 send 的 attempt 0 | DeepSeek 多轮 |
| `resumeFrom` | send 重试 / continue fallback | mock 跳过已推事件 |
| `assistantPrefix` | send 重试 / continue fallback | DeepSeek 文本续写（prefill） |
| `messageId` | 始终 / stop_stream / continue | 本条 assistant 身份 |
| `parentMessageId` | 始终 | 本轮 user 身份 |
| `sessionId` | stop_stream / continue | 活动流 Registry 定位 |

---

## 一句话串起执行顺序

> 模块备好 Abort/计数/`streamEpochs` Map → `initStore` 拉会话并 `loadMessages` → `sendMessage` 插入 user/assistant、挂 controller、`POST /chat`、交给 `consumeChatSSE`；流式中 33ms `flushMessages`、约 2.5s 只 `persistMessages`；产品暂停走 `stop_stream` → SSE `incomplete`（不 abort）；继续走 `POST /continue`（snapshot 或 fallback），按 `pausedAssistantId`/最近 assistant 定位半成品并 bump epoch；结束时 flush false + persist，并按暂停/失败同步 pause 元数据。

---

## 相关文件

- [`src/store/useChatStore.ts`](src/store/useChatStore.ts)（搜 `pauseStreaming` / `resumeStreaming` / `scheduleThrottledPersist`）
- [`src/utils/consumeChatSSE.ts`](src/utils/consumeChatSSE.ts)
- [`src/utils/chatHistory.ts`](src/utils/chatHistory.ts)
- [`src/api/chat.ts`](src/api/chat.ts)（`stopStreamAPI` / `continueChatAPI`）
- [`src/types/chat.ts`](src/types/chat.ts)
- 后端：`react-node` 的 `streamRegistry`、`POST /api/chat/stop_stream`、`POST /api/chat/continue`
