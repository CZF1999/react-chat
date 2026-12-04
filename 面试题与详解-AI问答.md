# AI 问答项目 · 面试题与详解（面试官视角）

> **定位：** 5 年前端岗，围绕本仓库**当前**实现出题；偏「面试官会怎么问你」。  
> **实现基线（服务端会话内序号 + 多用户护栏）：**  
> - 前端**不再**上传 20 条 `history`；请求锚点为 `parentMessageId`（上一级叶子，供查库拼 history），勿与消息树字段 `parentId` 混淆  
> - 本轮 `userMessageId` / `messageId` 由服务端事务分配（会话内 `1、2、3…`，表主键 `(session_id, id)` + `sessions.next_message_seq`）；SSE 首包 `meta` 下发后，前端把乐观 `temp_*` id **remap** 为正式序号  
> - 后端 `buildHistoryFromLeaf` 查库拼多轮，并在 `/chat` 开流 / 流式节流 / 收尾时 `upsert` 落库；前端 `persistMessages` 为 no-op  
> - `streamRegistry` / `stop_stream` / `continue` **按 `sessionId`** 定位当前流（每会话一条活跃流）  
> - 对话 API 需 `Authorization`；后端按 token 映射 `user_id` 隔离会话；前端 `chatFetch` 统一处理 401/403/429  
> **互补文档：**  
>
> - 按时间线讲代码 → [`发消息全链路-面试口述.md`](./发消息全链路-面试口述.md)  
> - Store 设计口述 → [`useChatStore-面试讲解.md`](./useChatStore-面试讲解.md)  
> - 端到端全景 / 简历话术 → [`AI对话功能-完整学习文档.md`](./AI对话功能-完整学习文档.md)
>
> **注意：** 若旧口述文档仍写「前端生成正式 messageId / 上传 history / 热路径 persistMessages / `sessionId::messageId` 流 key」，以**本题库**为准。

每题固定三段：**考察点** → **参考回答** → **加分追问与标准答**。

---

## 0. 开场：2 分钟电梯稿 + 建议时间分配

### 电梯稿（可直接背）

> 我独立做了一个产品内 AI 对话：前端 React 18 + TypeScript + Zustand + Virtuoso，后端 Express + SSE，对接 DeepSeek（OpenAI 兼容流），无 Key 时走结构化 mock。  
> 核心能力是多会话、流式输出（思考过程 / Markdown / 表格 / 图表 / Mermaid）、每会话独立取消、产品级暂停续传（`stop_stream` + `/continue`）、消息树编辑重问，以及 Skill 注入 system prompt。  
> 会话记忆上：请求只带 `parentMessageId`（上一级叶子）；服务端分配会话内递增 message id，SSE `meta` 回传后前端 remap；后端按 `parent_id` 回溯拼最近 20 条喂模型，并在开流 / 流式节流 / 收尾时 upsert；停续传按 session。密钥只放服务端。流式 UI 侧约 33ms 节流 `flushMessages`，中间态放闭包。  
> 上线侧：多用户会话归属与限流、`chatFetch` 鉴权错误处理、Markdown 消毒、流式刷新提示与移动端侧栏。

### 建议时间分配（约 46′）

| 段落 | 时长 | 对应题号 |
|------|------|----------|
| 架构总览 | 6′ | Q1–Q2 |
| SSE 流式 | 10′ | Q3–Q5 |
| 状态 / 落库 | 8′ | Q6–Q8 |
| 暂停续传 | 4′ | Q9 |
| 发号 / 消息树 | 8′ | Q10–Q12 |
| 渲染 | 4′ | Q13–Q14 |
| Skill / 模型 | 4′ | Q15–Q16 |
| 综合场景 | 4′ | Q17–Q18 |
| 多用户 / 上线 | 6′ | Q19–Q22 |

---

## 一、产品与架构总览

### Q1. 请用自己的话讲一下：用户点「发送」之后，从前端到模型再回到气泡，整条链路怎么走？

**考察点**

- 能否画出清晰的端到端路径，而不是只说「调了个 API」
- 是否分清 UI / Store / 服务端发号落库 / 渲染职责

**参考回答**

入口在 `ChatPanel.handleSend`：校验会话、非空、未在流式后，调用 `useChatStore.sendMessage`，并立刻 `setDraftInput` 清空草稿（**不 await** 发送）。

Store 里先做三件事：

1. 记下 **`parentMessageId`**（普通发送 = 发前 `activeLeafId`；编辑重问 = 被编辑 user 的 `parentId`），**不再**本地拼 20 条 history 上传  
2. 乐观插入 **`temp_u` / `temp_a`** 的 user + `isStreaming: true` 的 assistant（assistant 保证是 messages 最后一条）  
3. `AbortController` 按 `sessionId` 登记，`chatFetch POST /chat`，body 带 `message / sessionId / parentMessageId / skillsPrompt` 等（编辑可带正式 `siblingGroupId`）；**不传正式 messageId**

后端 `react-node/src/routes/chat.ts`：

1. 事务 `allocateMessagePair`：分配会话内 `userMessageId` / `messageId`，推进 `next_message_seq`  
2. `buildHistoryFromLeaf(sessionId, parentMessageId)` 从 MySQL 沿 `parent_id` 回溯拼上下文  
3. `upsertMessage` 本轮 user + assistant 占位，并更新 `active_leaf_id`  
4. 设 SSE 头，**首包 `meta`** 下发正式 id；随后真模型走 DeepSeek / mock；流式中累加 blocks 并约 2.5s 节流落库  

前端 `consumeChatSSE`：收到 `meta` 后 `remapMessageIds`（含 `activeLeafId` / `paused*`）；再按事件累加闭包里的 `contentBlocks` / `thinkingStages`，约 33ms `flushMessages`；Virtuoso → `ChatMessageItem` 按块渲染。流结束最终 flush；**持久化已由后端完成**。

一句话：**UI 触发与订阅；读流与会话态在 Store；发号、多轮记忆与落库在后端；渲染按 contentBlocks 分发。**

**加分追问与标准答**

- *为什么发送不 await？*  
发消息是长连接；await 会堵死 `handleSend` 后续清草稿等逻辑。错误和收尾都在 Store 内部处理。  
- *四个必须能脱口而出的名字？*  
`ChatPanel` → `useChatStore.sendMessage` → `routes/chat.ts`（+ `messageStore`）→ `ChatMessageItem`。

---

### Q2. 为什么不用浏览器原生 `EventSource`？状态为什么用 Zustand？

**考察点**

- 对 SSE 传输约束的理解
- 状态分层与不可序列化句柄的处理

**参考回答**

**不用 EventSource：** 原生 EventSource 基本是 **GET**，难带复杂 body 与自定义 Header。我们要 POST：`message`、`parentMessageId`、`skillsPrompt`、`resumeFrom` / `assistantPrefix` 等，还要带 `Authorization`。正式 message id 由服务端分配，经 SSE `meta` 回传。所以用 `fetch`（经 `chatFetch`）+ `response.body.getReader()`，自己按 `\n\n` 切帧，并用 `AbortSignal` 取消。

**用 Zustand：** 多会话 CRUD、活跃会话、流式标志、暂停元数据、分页历史要跨侧栏 / 面板 / 输入框共享。流式大量临时句柄（AbortController、事件计数、epoch）**不该进可序列化 state**；Zustand + 模块级 Map 更轻。组件只订自己需要的 selector。

前后端边界：**DeepSeek API Key 只在 `react-node` 环境变量**；会话记忆以服务端 DB 为准。

**加分追问与标准答**

- *切到别的会话会不会杀掉当前流？*  
不会。`abortControllers` 按 `sessionId` 隔离；`setActiveSession` 只换 UI。硬停 / 删会话才会 abort。  
- *和项目里其它 Redux（CMS）怎么共存？*  
AI 对话是相对独立子域，单独 Zustand；CMS 页继续用既有 Redux。

---

## 二、SSE 流式协议与消费

### Q3. 你们的 SSE 事件有哪些类型？前端怎么解析半包？

**考察点**

- 协议设计意识（结构化事件 vs 纯文本打字机）
- TCP/流式拆包基本功；是否记得 `meta`

**参考回答**

常见事件（前端 `consumeChatSSE`；服务端 `streamContentAccum` 对称累加内容类事件）：

| type | 作用 |
|------|------|
| `meta` | **首包**：正式 `userMessageId` / `messageId` / `parentMessageId`；前端 remap，不计入内容 / eventCount |
| `thinking` | 思考阶段文案，进 `thinkingStages` |
| `text` | Markdown / 纯文本增量 |
| `table_data` / `chart_data` | 一次性表 / 图 |
| `data_chunk` | 表 / 图分片追加（`blockId` + `index`） |
| `incomplete` | 服务端优雅停流（产品暂停） |
| `done` | 正常结束标记 |

解析：`TextDecoder({ stream: true })` → 拼 `lineBuffer` → `split('\n\n')`，**最后一段可能不完整 → pop 回 buffer** → 认 `data:` 前缀 JSON.parse；失败则当纯文本兜底。有内容更新才 `onUpdate`（外层节流 flush）。

**加分追问与标准答**

- *`incomplete` 后为什么还继续读？*  
服务端通常还会跟一帧 `done`；提前 cancel 容易丢收尾语义。  
- *`done` 在 incomplete 之后还计入 eventCount 吗？*  
不计入，避免 `resumeFrom` 偏大。  
- *meta 会 bump eventCount 吗？*  
不会；否则 mock 的 `resumeFrom` 切片会偏一格。

---

### Q4. `contentBlocks` + `blockIdMap` 解决什么问题？

**考察点**

- 结构化流 vs 单一字符串的产品取舍
- 前后端各自累加 blocks 的原因

**参考回答**

一条 assistant 不是只有 `content` 字符串，而是 **`contentBlocks`**（text / table / chart…）。UI 按类型分发；派生 `content` 只拼 text，给续写前缀 / 纯文本展示用。

`data_chunk` 用 `blockIdMap` 记住块下标：首帧 push，后续不可变式扩 rows/series。

前端在 `consumeChatSSE` 累加；**后端**在 `wrapTrackedPush` → `applySseEventToAccum` 同步累加，以便 upsert 进 MySQL，刷新后表/图不丢。`meta` 不进累加器。

**加分追问与标准答**

- *为什么 flush 时还要拷贝数组？*  
闭包可变累加；写入 Store 必须拷贝，否则引用被下一次 mutate。  
- *喂给模型的上下文为什么是纯文本？*  
控 token；Chat Completions 是 role/content。表格图表是展示层，history 只取 `content` 字段。

---

### Q5. `aborted` / `incomplete` / `prematureEnd` / `receivedDone` 怎么区分？

**考察点**

- 异常分类（产品暂停 ≠ 断网 ≠ 用户硬停）

**参考回答**

| 标志 | 含义 | 典型后续 |
|------|------|----------|
| `aborted` | 客户端 AbortError（硬停 / 删会话） | 结束流 |
| `incomplete` | 收到服务端 `incomplete`（`stop_stream`） | `isPaused`，可 continue |
| `receivedDone` | 收到 `done` | 正常收尾 |
| `prematureEnd` | 非 abort、非 incomplete、也没 done | `streamFailed`，可重试 |

`prematureEnd = !aborted && !incomplete && !receivedDone`。

**加分追问与标准答**

- *断线重试和产品暂停有何不同？*  
`sendMessage` 对网络错误最多 3 次退避，带 `resumeFrom` + `assistantPrefix`；`AbortError` 立刻退出。产品暂停走 `pauseStreaming` → `stop_stream`，**故意不 abort** 聊天 SSE。

---

## 三、状态管理、性能与落库职责

### Q6. 为什么 `abortControllers` / `streamEventCounts` / `streamEpochs` 放模块级 Map？

**考察点**

- 「会驱动 UI 的进 Store；命令式句柄进模块闭包」

**参考回答**

`AbortController` 不可序列化；事件计数高频；`streamEpochs` 只防异步收尾踩踏，UI 不直接展示。和 Hook 里 state vs ref 同一原则，升级到模块级 Map 是为了多会话 + store action 不在 React 树里。

会驱动渲染的（`sessions`、`isStreaming`、`isPaused`、`contentBlocks` 等）才进 Zustand。

**加分追问与标准答**

- *热更新 / 多 Tab？*  
HMR 可能重置模块变量；刷新后靠 DB 半成品 + pause 元数据恢复。多 Tab 不共享内存，**以服务端发号与落库为准**（这也是递增 id 必须服务端分配的原因之一）。

---

### Q7. 为什么约 33ms 节流 `flushMessages`？消息落库现在谁负责？

**考察点**

- 流式 UI 性能
- 前后端持久化职责划分（高频考点）

**参考回答**

DeepSeek 可能每秒数十帧；每帧 `set` 会拖垮 Virtuoso + Markdown。`FLUSH_INTERVAL_MS = 33` 合并 UI 更新；利用「流式 assistant 永远是末条」做 O(1) 快路径（remap 后 id 已是正式序号，仍靠末条/按 id 定位）。

**落库：** 已迁到后端。开流 upsert user/assistant；`wrapTrackedPush` 约 **2.5s** 节流 `upsertMessage`；结束 / `incomplete` 再终写。前端 `persistMessages` 为 **no-op**，禁止再走 `saveMessagesAPI` 的「DELETE 全表 + 重插」，以免抹掉旁支或与后端 upsert 打架。

**加分追问与标准答**

- *pause 之后 throttledFlush 还会把 isStreaming 刷回 true 吗？*  
不会。开头读 `isPaused` 直接 return。  
- *前端为什么还要乐观插入？*  
首包 `meta` 到达前就要有气泡与光标；用 temp id，收到正式号再 remap。

---

### Q8. `streamEpochs` 解决什么竞态？

**考察点**

- 异步收尾踩踏 / 世代号模式

**参考回答**

`sendMessage` 与 `resumeStreaming` 都是长生命周期 async。用户可能发送中暂停再继续，旧 `sendMessage` 的 finally 稍后跑会踩新状态。每次发起流 `bumpStreamEpoch`，收尾前对比世代号，不一致则不再改 Store。

只靠 AbortController 不够：产品暂停**不 abort**，旧连接仍可能收尾。

**加分追问与标准答**

- *和 axios 取消号有何相似？*  
同一套路：只采纳「当前世代」的收尾写状态。

---

## 四、暂停 / 继续 / 硬停

### Q9. 产品「暂停」和「停止」有什么区别？continue 时 history 从哪来？

**考察点**

- 产品语义拆分
- session 级流注册与 snapshot（不再按 messageId 停流）

**参考回答**

| 操作 | 前端 | 后端 | 结果 |
|------|------|------|------|
| **暂停** | 本地 `isPaused`；`POST /stop_stream` 只带 `sessionId`；**不 abort** | `requestStop(sessionId)` 停上游，推 `incomplete`，写 `stoppedSnapshots`（按 session，无 history 数组） | 半成品可继续 |
| **继续** | `POST /chat/continue`，主体 `sessionId`（+ `fallback_to_resume` 文案 / 前缀） | 读 snapshot；再 `buildHistoryFromLeaf`；优先 snapshot 文本/blocks，否则 DB | 续写**同一**暂停中的 assistant（不新发号） |
| **硬停** | `AbortController.abort()` | 连接断开 | 一般不作为续写入口 |

`streamRegistry`：**key = `sessionId`**，每会话同时一条活跃流。续写须保持一致的 `skillsPrompt`（snapshot 或请求体）。

**加分追问与标准答**

- *resume 时为什么不能死盯 `messages.at(-1)`？*  
末尾可能是 user；应优先 `pausedAssistantId`。  
- *服务端重启丢了 snapshot？*  
`fallback_to_resume`：客户端 `assistantPrefix` + `resumeFrom` + 再查库拼 history；但无 snapshot 时 continue 无法知道要续哪条 assistant——这是当前实现的边界。  
- *为什么停流不必带 messageId？*  
发号在服务端，暂停瞬间前端可能刚 remap 或仍在 temp；按 session 停「当前活跃流」更稳，也与 DeepSeek 类产品语义接近。

---

## 五、消息树与发号

### Q10. 消息 id 为什么改成会话内 1、2、3，并且由服务端分配？前端 temp + meta remap 怎么走？

**考察点**

- 递增序号与 UUID 发号权差异（易与 DeepSeek 对照）
- 乐观 UI 与权威主键如何和解

**参考回答**

**为何像 DeepSeek 用整数：** 调试、Network、`parentMessageId` 可读；语义是 **`(sessionId, id)`**，不是全局一个 `4`。DB：`messages` 主键 `(session_id, id)`，`sessions.next_message_seq` 指向下一个可用号。

**为何必须服务端发号：** 递增整数若前端抢号，多标签会同时以为下一个是 `5` → 撞主键。UUID 时代客户端发号安全；换成连续序号后，发号权应在服务端（`SELECT … FOR UPDATE` 分配一对 user/assistant）。

**前端怎么还不卡顿：**

1. 乐观插入 `temp_u_*` / `temp_a_*`  
2. 请求不带正式 id  
3. SSE `meta` → `remapMessageIds`（消息 id / parentId / siblingGroupId / activeLeafId / paused*）  
4. 后续 `flushMessages` 用正式 assistant id  

对照：旧方案「前端生成正式 UUID 并上传」适合乐观零换号 + 按消息停流；当前方案优先**可读序号 + 多端正确发号 + 更瘦请求体**，用 meta remap 换取。

**加分追问与标准答**

- *sessionId 为什么还是 UUID？*  
会话是跨端资源标识，不必 1、2、3；整数序号只用于会话内消息。  
- *continue 会不会再 allocate？*  
不会。`persistUser: false`、`emitMeta: false`，沿用 snapshot / DB 里已有的 assistant id。

---

### Q11. `parentMessageId` 与树上的 `parentId`、服务端 `userMessageId` / `messageId` 怎么对齐？

**考察点**

- 请求体锚点 vs 服务端发号（高频易混）
- 分叉下 history 锚点

**参考回答**

| 名字 | 在哪 | 含义 |
|------|------|------|
| `parentMessageId` | 请求体 | **本轮 user 之前的叶子**；编辑两版 user 共用同一上一级；**查 history 锚点**（后端兼容旧名 `previousMessageId`） |
| `userMessageId` / `messageId` | SSE `meta` + DB | 服务端分配的会话内序号；user / assistant 主键 |
| `parentId` | 消息 / DB | 树边；user.`parentId === parentMessageId`，assistant.`parentId === userMessageId` |
| `siblingGroupId` + `versionIndex` | 编辑请求 + 消息 | 同轮编辑版本族（UI `2/2`）；普通发送默认 sibling=userId、version=0 |
| `activeLeafId` | 会话 | 当前展示叶子；列表 = `getActivePath(all, activeLeafId)` |

口诀：

```text
parentMessageId  →  userMessageId(本轮 user)  →  messageId(本轮 assistant)
```

编辑重问：「找上一级」和「后端查历史」都锚 **`parentMessageId`**；不能拿本轮新 `userMessageId` 当 history 叶子（那会把空/半成品路径搞乱）。

**加分追问与标准答**

- *为什么不能对会话全表按时间排序当 history？*  
旁支会混进上下文；必须沿 `parent_id` 从 `parentMessageId` 回溯。  
- *首轮 parentMessageId？*  
`null`；history 为空，只发本轮 user 内容给模型。

---

### Q12. `editAndResend` 怎么做？和普通发送有何不同？

**考察点**

- 编辑重问正确性（保留旧答案）
- siblingGroupId 与服务端 version 分配

**参考回答**

编辑某条历史 user：

1. 若有进行中流则 abort 并 bump epoch  
2. 乐观追加同组 **temp** user（`parentId` 仍为原父；`siblingGroupId` 用被编辑消息的正式组 id；本地先算 `versionIndex`）  
3. `sendMessage(..., { reuseUser })` 只再追加 temp assistant；请求带 `parentMessageId = reuseUser.parentId` + 正式 **`siblingGroupId`**  
4. 服务端 `allocateMessagePair`，`nextUserVersionIndex` 算权威 version，upsert 后 `meta` remap  

后端 history 止于编辑点之上，不会把旧答案当上下文。旧 user/assistant 仍留在树上，UI 用版本切换（`switchMessageVersion`）换叶子。

**加分追问与标准答**

- *分页与分叉？*  
展示可分页；分叉切换用较大 `BRANCH_LOAD_PAGE_SIZE` 尽量拉全节点。后端拼 history 时对该会话拉节点再回溯（正确性优先）。  
- *本地 versionIndex 和服务端不一致？*  
以服务端落库为准；正常单端操作下本地预计算与 `MAX(version_index)+1` 一致。

---

## 六、渲染与体验

### Q13. 流式 Markdown 为什么要 `sanitizeStreamingMarkdown`？

**考察点**

- 未闭合围栏 / 公式的真实坑
- 错误隔离

**参考回答**

流式中常见未闭合代码围栏 / 奇数 `$`，解析可能异常。展示层临时补闭合；Store 仍是真实累积文本。外层 `MarkdownErrorBoundary` 单气泡降级，不影响整页。另有 `rehype-sanitize` 做 XSS 消毒（见 Q21）。

**加分追问与标准答**

- *会不会改模型原意写回 DB？*  
修补只在渲染层；后端落库的是流式真实内容，不是 sanitize 后的展示串。

---

### Q14. Mermaid 为什么流式中只显示源码？为什么还要 Virtuoso？

**考察点**

- 昂贵异步渲染与窗口化列表

**参考回答**

`MermaidBlock`：`isStreaming` 时只展示源码；结束后动态 `import('mermaid')`，`securityLevel: 'strict'`；失败回退源码。Virtuoso 做长列表窗口化，配合 stick-to-bottom / 回到底部，避免用户翻历史时被强制拽回。

**加分追问与标准答**

- *为何 mermaid 不走普通高亮？*  
高亮会拆成 span，源码丢失画不出图（见 `MarkdownRenderer` 注释）。

---

## 七、Skill / Prompt / 模型边界

### Q15. Skill 怎么接到模型上？

**考察点**

- Prompt 组装落地

**参考回答**

会话勾选 skill ids → `composeSkillPrompt`（内置优先，再自定义）→ 请求体 `skillsPrompt` → 后端拼进 system。continue / snapshot 也要带上，保证口径一致。

**加分追问与标准答**

- *这算 Agent 吗？*  
诚实说：可组合的 system 规范注入，还不是 tool-calling Agent。演进可加服务端 tool loop + 前端展示 tool 事件。

---

### Q16. 真模型与 mock 双模式？如何体现「会用也会判断 AI」？

**考察点**

- 能力边界认知

**参考回答**

有 Key 走 DeepSeek；无 Key 或演示关键词走 mock（稳定推 thinking / 表 / 图）。演示保证结构化 UI；真实问答验证模型。密钥不进前端。

**加分追问与标准答**

- *结构化表图为何不赌 prompt？*  
模型输出不稳定；产品演示用 mock / 服务端编排更可控——这就是「会判断」。

---

## 八、综合 / 场景题（5 年岗加分）

### Q17. 为什么「只传 parentMessageId + 后端查库落库 / 发号」？相对前端上传 20 条 history 有何取舍？

**考察点**

- 架构演进表达
- 权衡：带宽、一致性、信任边界、复杂度

**参考回答**

**动机：**

1. **减负与防篡改：** 不必每次上传整包多轮；以服务端 DB 为权威  
2. **与消息树一致：** 按 `parent_id` 回溯，和分叉同一套边  
3. **落库闭环：** 开流即 upsert，半成品可刷新恢复  
4. **发号正确：** 递增 id 与查库拼 history 都在服务端，协议更接近产品级聊天（请求体更瘦）

**代价 / 风险：**

- 上一跳必须已落库；MySQL 不可用时 history 为空  
- 后端要维护与前端对称的 blocks 累加  
- 前端要做 temp → 正式 id remap  
- 禁止前端再全量覆盖保存，否则与 upsert 冲突  

**加分追问与标准答**

- *parentMessageId 传错会怎样？*  
history 路径错误，模型看到错误分支或空上下文；必须等于「本轮 user 的 parent」。

---

### Q18. 多会话并发如何隔离？刷新后暂停态如何恢复？若岗位要教育场景怎么演进？

**考察点**

- 并发模型 + 持久化恢复；架构迁移想象力与诚实边界

**参考回答**

**隔离（同用户多会话）：** 每会话独立 AbortController / 事件计数 / epoch；后端流按 `sessionId` 登记。这与 **跨用户归属隔离**（Q19）不是同一层。

**刷新恢复：** `initStore` → `loadMessages` 读已 upsert 半成品；会话表 `is_paused` / `paused_message` / `resume_event_count`；点继续走 `/chat/continue`，再 `buildHistoryFromLeaf`。内存里的 `stoppedSnapshots` 进程重启会丢，靠 DB + fallback。

**教育场景演进：**

- **可复用：** SSE 扩展事件、`contentBlocks` 新块类型、Skill 换学科规范、暂停续传与「parentMessageId + 服务端记忆 / 发号」  
- **要新做：** 题库 / 作答 / 知识点模型；批改卡与推荐交互；可能的检索+生成编排；幻觉评分的人审  
- **诚实边界：** 当前是通用 AI 对话 + 结构化演示，**还不是**教务批改产品  

**加分追问与标准答**

- *前端 persistMessages 还能干什么？*  
热路径不应调用；保留 no-op。叶子切换用 `updateActiveLeafAPI`。  
- *JD 写 Vue 3，你是 React？*  
流式消费、状态隔离、树形消息、服务端记忆是框架无关能力；可迁 Pinia。

---

## 九、多用户与上线护栏

### Q19. 多用户会话如何隔离？前端和后端各自职责是什么？

**考察点**

- 产品化鉴权边界（裁决在哪一侧）
- 分清「同用户多会话」与「跨用户归属」

**参考回答**

**后端裁决：**

1. `requireAuth`：无 `Authorization` → 401；token 映射为 `req.userId`（当前适配器：token 即 userId，可换成 JWT/SSO 的 `sub`）  
2. 创建会话写入 `sessions.user_id`；列表 `WHERE user_id = ?`  
3. `assertSessionOwner`：读写消息 / 发 chat / stop / continue 前校验归属；非本人 → **403**

**前端配合：**

- 所有对话 API 走 `chatFetch`，自动带 `localStorage.token`  
- 不靠「藏住 sessionId」当安全边界；伪造别人的 id 也会被后端拒  

**加分追问与标准答**

- *token 直接当 userId 够不够正式？*  
演示/作品够用；正式环境应验签或换 SSO，只换身份解析，隔离查询不变。  
- *和 Q18 的「多会话隔离」啥区别？*  
Q18 是同一用户下多个会话的流式并发；Q19 是不同用户之间的数据归属。

---

### Q20. 为什么单独做 `chatFetch`？401 / 403 / 429 前端怎么处理？

**考察点**

- API 层设计与错误体验
- 曾与 CMS axios 鉴权脱节的反思

**参考回答**

对话链路原先用裸 `fetch`，CMS 用 axios 拦截器带 token，两套脱节。`chatFetch` 统一：

| 状态码 | 前端行为 |
|--------|----------|
| 401 | 清 token、`onUnauthorized`、跳 `/login` |
| 403 | Toast「无权访问」并 `initStore` 刷新列表 |
| 429 | 读 `retryAfter`，横幅倒计时、禁发送 |

会话 CRUD 与 `/chat`、`/continue`、`stop_stream` 都走同一封装。对话页挂载时 `setChatAuthHandlers` 注入 Toast / 停流副作用。

**加分追问与标准答**

- *SSE 长连接也能用 chatFetch 吗？*  
能：先拿 `Response`，再交给 `consumeChatSSE` 读 body；鉴权失败在进流之前就抛 `ChatApiError`。  
- *限流是前端做的吗？*  
计数与裁决在后端 `rateLimitByUser`；前端只消费 429 做体验。

---

### Q21. 上线护栏：Markdown XSS、beforeunload、输入限制各解决什么？

**考察点**

- 前端安全与产品细节（5 年岗加分）

**参考回答**

1. **XSS：** `react-markdown` 管道加 `rehype-sanitize`；外链 `rel="noopener noreferrer"`。流式未闭合语法另有 `sanitizeStreamingMarkdown`（展示层修补，不是消毒）。  
2. **误关页：** 任一会话 `isStreaming` 时监听 `beforeunload`；退出登录若仍在流式则 `confirm`。  
3. **输入边界：** `maxLength`、发送防连点、限流期间禁用发送。  
4. **移动端：** 侧栏抽屉 + 遮罩；输入区贴底。  
5. **可观测预留：** `reportClientError` / ErrorBoundary，可接 Sentry DSN。  

**加分追问与标准答**

- *sanitize 和 streaming 修补顺序？*  
先补闭合围栏再进 markdown；rehype 阶段再消毒 AST。

---

### Q22. 场景：用户 A 伪造用户 B 的 `sessionId` 发消息会怎样？限流打满呢？无 token 进对话页呢？

**考察点**

- 验收口径是否说得清（对齐真产品）

**参考回答**

1. **伪造 sessionId：** 后端 `assertSessionOwner` → **403**；前端 Toast 并刷新只属于 A 的列表。B 的数据不会出现在 A 的 `GET /sessions`。  
2. **限流打满：** 后端滑动窗口 QPM（默认 60，`CHAT_RATE_LIMIT_QPM`）→ **429** + `retryAfter`；前端横幅倒计时，期间禁发。  
3. **无 token：** 路由 / `sbsjjc` 守卫跳登录；即便打到 API 也是 **401**。  

**加分追问与标准答**

- *旧数据没有 user_id 怎么办？*  
首次被合法用户访问时可认领空 `user_id`（实现里有兼容）；正式迁移应批量回填，避免误认领。

---

## 附录 A. 高频金句速查

1. 「UI 触发和订阅；读流在 Store；发号、多轮记忆和落库在后端。」  
2. 「不用 EventSource，因为要 POST 带 parentMessageId / skills / resume；正式 id 看 SSE meta。」  
3. 「会驱动 UI 的进 Store；Abort / 计数 / epoch 用模块级 Map。」  
4. 「产品暂停走 stop_stream（按 session）→ incomplete；硬停才 abort。」  
5. 「只传 parentMessageId 做锚点，后端按 parent_id 回溯最近 20 条——不再上传整包 history。」  
6. 「消息 id 是会话内 1、2、3，服务端发号；前端 temp + meta remap。」  
7. 「递增序号不能客户端抢号——多标签会撞号；UUID 时代才适合前端发号。」  
8. 「前端 persistMessages 已 no-op；半成品靠后端 upsert，禁止全删重插。」  
9. 「真模型答开放问题，mock 保结构化演示——会用也会判断 AI。」  
10. 「归属与限流裁决在后端；前端 chatFetch 只带 token、消费 401/403/429。」  
11. 「同用户多会话是流隔离；跨用户是 user_id 归属——别混成一句话。」  
12. 「Markdown 要消毒；流式中要防误关页——这是前端上线护栏。」

## 附录 B. 源码地图（口述时指向）

| 主题 | 路径 |
|------|------|
| 发送 / 暂停 / 继续 / meta remap | `src/store/useChatStore.ts` |
| 对话鉴权 fetch | `src/api/chatFetch.ts` |
| 会话 REST / stopStreamAPI | `src/api/chat.ts` |
| SSE 消费（含 onMeta） | `src/utils/consumeChatSSE.ts` |
| 消息树 | `src/utils/chatBranch.ts` |
| Skill 组装 | `src/utils/composeSkillPrompt.ts` |
| 流式 MD 修补 | `src/utils/sanitizeStreamingMarkdown.ts` |
| 错误上报预留 | `src/utils/reportClientError.ts` |
| 气泡 / MD / Mermaid | `src/components/Chat/*` |
| 对话页守卫 / 限流 UI | `src/pages/sbsjjc/index.tsx` |
| SSE 路由 + 发号 + meta | `react-node/src/routes/chat.ts` |
| 会话 CRUD（按用户） | `react-node/src/routes/sessions.ts` |
| 分配序号 / 查库 history / upsert | `react-node/src/services/messageStore.ts` |
| Schema / next_message_seq | `react-node/src/db.ts` |
| 会话归属校验 | `react-node/src/services/sessionAccess.ts` |
| 服务端 blocks 累加 | `react-node/src/services/streamContentAccum.ts` |
| 流注册表（按 session） | `react-node/src/services/streamRegistry.ts` |
| 鉴权中间件 | `react-node/src/middleware/auth.ts` |
| 限流中间件 | `react-node/src/middleware/rateLimit.ts` |
| DeepSeek | `react-node/src/services/deepseekService.ts` |

## 附录 C. 协议字段速查

### POST `/api/chat`

| 字段 | 含义 |
|------|------|
| `message` | 本轮用户问题正文 |
| `sessionId` | 会话 id（UUID） |
| `parentMessageId` | 本轮 user **之前**的叶子；`buildHistoryFromLeaf` 锚点；首轮可为 `null`（兼容旧名 `previousMessageId`） |
| `siblingGroupId` | 可选；编辑重问时传正式组 id，服务端算 `version_index` |
| `skillsPrompt` | 可选；勾选 Skill 后拼好的 system 补充 |
| `resumeFrom` / `assistantPrefix` | 可选；断线重试半成品时用 |

**不再由客户端上传：** 正式 `messageId` / `userMessageId` / `userCreatedAt` / 普通发送的 `versionIndex`。

### SSE 首包 `meta`

```json
{ "type": "meta", "data": { "userMessageId": 1, "messageId": 2, "parentMessageId": null } }
```

会话内整数；前端据此 remap 乐观 temp id。

### POST `/api/chat/stop_stream` / `/api/chat/continue`

主体只需 `sessionId`。continue 可带 `fallback_to_resume`、`message`、`assistantPrefix`、`resumeFrom`、`skillsPrompt`。

树关系口诀：`parentMessageId → userMessageId → messageId`。

---

*文档随仓库「服务端会话内序号 + parentMessageId + meta remap + session 级停续传」+ 多用户上线护栏维护；协议或函数名变更时优先更新本题库。*
