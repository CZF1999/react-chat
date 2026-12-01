# AI 问答项目 · 面试题与详解（面试官视角）

> **定位：** 5 年前端岗，围绕本仓库**当前**实现出题；偏「面试官会怎么问你」。  
> **实现基线（方案 B）：** 前端**不再**上传 20 条 `history`；请求体传 `userMessageId`（本轮 user id）+ `previousMessageId`（上一级叶子，供查库拼 history），勿与消息树字段 `parentId` 混淆；后端 `buildHistoryFromLeaf` 查库拼多轮，并在 `/chat` 流式过程中 `upsert` 落库。前端 `persistMessages` 为 no-op。  
> **互补文档：**  
> - 按时间线讲代码 → [`发消息全链路-面试口述.md`](./发消息全链路-面试口述.md)  
> - Store 设计口述 → [`useChatStore-面试讲解.md`](./useChatStore-面试讲解.md)  
> - 端到端全景 / 简历话术 → [`AI对话功能-完整学习文档.md`](./AI对话功能-完整学习文档.md)  
>
> **注意：** 若旧口述文档仍写「前端 `buildChatHistory` 上传 history / 热路径 `persistMessages`」，以**本题库**为准。

每题固定三段：**考察点** → **参考回答** → **加分追问与标准答**。

---

## 0. 开场：2 分钟电梯稿 + 建议时间分配

### 电梯稿（可直接背）

> 我独立做了一个产品内 AI 对话：前端 React 18 + TypeScript + Zustand + Virtuoso，后端 Express + SSE，对接 DeepSeek（OpenAI 兼容流），无 Key 时走结构化 mock。  
> 核心能力是多会话、流式输出（思考过程 / Markdown / 表格 / 图表 / Mermaid）、每会话独立取消、产品级暂停续传（`stop_stream` + `/continue`）、消息树编辑重问，以及 Skill 注入 system prompt。  
> 会话记忆上：请求带 `userMessageId`（本轮 user）与 `previousMessageId`（上一级叶子）；后端按 `parent_id` 从 previous 回溯拼最近 20 条喂模型，并在开流 / 流式节流 / 收尾时 upsert；密钥只放服务端。流式 UI 侧约 33ms 节流 `flushMessages`，中间态放闭包。

### 建议时间分配（约 40′）

| 段落 | 时长 | 对应题号 |
|------|------|----------|
| 架构总览 | 6′ | Q1–Q2 |
| SSE 流式 | 10′ | Q3–Q5 |
| 状态 / 落库 / 暂停 | 10′ | Q6–Q9 |
| 消息树 / 渲染 | 8′ | Q10–Q14 |
| Skill / 开放题 | 6′ | Q15–Q18 |

---

## 一、产品与架构总览

### Q1. 请用自己的话讲一下：用户点「发送」之后，从前端到模型再回到气泡，整条链路怎么走？

**考察点**

- 能否画出清晰的端到端路径，而不是只说「调了个 API」
- 是否分清 UI / Store / 后端查库落库 / 渲染职责

**参考回答**

入口在 `ChatPanel.handleSend`：校验会话、非空、未在流式后，调用 `useChatStore.sendMessage`，并立刻 `setDraftInput` 清空草稿（**不 await** 发送）。

Store 里先做三件事：

1. 记下 **`previousMessageId`**（普通发送 = 发前 `activeLeafId`；编辑重问 = 新 user 的 `parentId`），**不再**本地拼 20 条 history 上传
2. 乐观插入 `userMsg` + `isStreaming: true` 的 `assistantMsg`（assistant 保证是 messages 最后一条）
3. `AbortController` 按 `sessionId` 登记，`fetch POST ${API_BASE}/chat`，body 带 `message / sessionId / messageId / userMessageId / previousMessageId / skillsPrompt` 等（**`userMessageId`=本轮 user 的 id；`previousMessageId`=其上一级叶子，供查库拼 history**）

后端 `react-node/src/routes/chat.ts`：

1. `buildHistoryFromLeaf(sessionId, previousMessageId)` 从 MySQL 沿 `parent_id` 回溯拼上下文
2. `upsertMessage` 本轮 user + assistant 占位，并更新 `active_leaf_id`
3. 设 SSE 头，真模型走 DeepSeek，演示关键词走 mock；流式中累加 blocks 并约 2.5s 节流落库

前端 `consumeChatSSE` 读 `ReadableStream`，按事件累加闭包里的 `contentBlocks` / `thinkingStages`，约 33ms 调 `flushMessages` 写回 Store；列表用 Virtuoso → `ChatMessageItem` 按块类型渲染。流结束最终 flush；**消息持久化已由后端完成**，前端不再 `persistMessages` 全量覆盖。

一句话：**UI 触发与订阅；读流与会话态在 Store；多轮记忆与落库在后端；渲染按 contentBlocks 分发。**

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

**不用 EventSource：** 原生 EventSource 基本是 **GET**，难带复杂 body。我们要 POST：`message`、`previousMessageId`、`messageId` / `userMessageId`、树元数据、`skillsPrompt`、`resumeFrom` / `assistantPrefix` 等。所以用 `fetch` + `response.body.getReader()`，自己按 `\n\n` 切帧，并用 `AbortSignal` 取消。

**用 Zustand：** 多会话 CRUD、活跃会话、流式标志、暂停元数据、分页历史都要跨侧栏 / 面板 / 输入框共享。流式场景大量临时句柄（AbortController、事件计数、epoch）**不该进可序列化 state**；Zustand + 模块级 Map 更轻。组件只订自己需要的 selector。

前后端边界：**DeepSeek API Key 只在 `react-node` 环境变量**；会话记忆以服务端 DB 为准，前端不上传整包 history。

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
- TCP/流式拆包基本功

**参考回答**

常见业务事件（见 `consumeChatSSE.applyEvent`；服务端 `streamContentAccum` 对称累加）：

| type | 作用 |
|------|------|
| `thinking` | 思考阶段文案，进 `thinkingStages` |
| `text` | Markdown / 纯文本增量 |
| `table_data` / `chart_data` | 一次性表 / 图 |
| `data_chunk` | 表 / 图分片追加（`blockId` + `index`） |
| `incomplete` | 服务端优雅停流（暂停） |
| `done` | 正常结束标记 |

解析：`TextDecoder({ stream: true })` → 拼 `lineBuffer` → `split('\n\n')`，**最后一段可能不完整 → pop 回 buffer** → 认 `data: ` 前缀 JSON.parse；失败则当纯文本兜底。有内容更新才 `onUpdate`（外层节流 flush）。

**加分追问与标准答**

- *`incomplete` 后为什么还继续读？*  
  服务端通常还会跟一帧 `done`；提前 cancel 容易丢收尾语义。
- *`done` 在 incomplete 之后还计入 eventCount 吗？*  
  不计入，避免 `resumeFrom` 偏大。

---

### Q4. `contentBlocks` + `blockIdMap` 解决什么问题？

**考察点**

- 结构化流 vs 单一字符串的产品取舍
- 前后端各自累加 blocks 的原因

**参考回答**

一条 assistant 不是只有 `content` 字符串，而是 **`contentBlocks`**（text / table / chart…）。UI 按类型分发；派生 `content` 只拼 text，给续写前缀 / 纯文本展示用。

`data_chunk` 用 `blockIdMap` 记住块下标：首帧 push，后续不可变式扩 rows/series。

前端在 `consumeChatSSE` 累加；**后端**在 `wrapTrackedPush` → `applySseEventToAccum` 同步累加，以便 upsert 进 MySQL，刷新后表/图不丢。

**加分追问与标准答**

- *为什么 flush 时还要拷贝数组？*  
  闭包可变累加；写入 Store 必须拷贝，否则引用被下一次 mutate。
- *喂给模型的上下文为什么是纯文本？*  
  控 token；Chat Completions 是 role/content。表格图表是展示层，由后端 history 只取 `content` 字段。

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
  HMR 可能重置模块变量；刷新后靠 DB 半成品 + pause 元数据恢复。多 Tab 不共享内存，以服务端为准。

---

### Q7. 为什么约 33ms 节流 `flushMessages`？消息落库现在谁负责？

**考察点**

- 流式 UI 性能
- **前后端持久化职责划分（方案 B 高频考点）**

**参考回答**

DeepSeek 可能每秒数十帧；每帧 `set` 会拖垮 Virtuoso + Markdown。`FLUSH_INTERVAL_MS = 33` 合并 UI 更新；利用「流式 assistant 永远是末条」做 O(1) 快路径。

**落库：** 已迁到后端。开流 upsert user/assistant；`wrapTrackedPush` 约 **2.5s** 节流 `upsertMessage`；结束 / `incomplete` 再终写。前端 `persistMessages` 为 **no-op**，禁止再走 `saveMessagesAPI` 的「DELETE 全表 + 重插」，以免抹掉旁支或与后端 upsert 打架。

**加分追问与标准答**

- *pause 之后 throttledFlush 还会把 isStreaming 刷回 true 吗？*  
  不会。开头读 `isPaused` 直接 return。
- *前端为什么还要乐观插入消息？*  
  首包到达前就要有气泡与光标；DB 写入是后端职责，UI 即时性仍靠 Store。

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
- 方案 B 下 snapshot 不再携带 history 数组

**参考回答**

| 操作 | 前端 | 后端 | 结果 |
|------|------|------|------|
| **暂停** | 本地 `isPaused`；`POST /stop_stream`；**不 abort** | 停上游，推 `incomplete`，写 `stoppedSnapshots`（无 history 数组） | 半成品可继续 |
| **继续** | `POST /chat/continue`，带 `userMessageId` / `previousMessageId` 等 | 再 `buildHistoryFromLeaf`；优先 snapshot 的文本/blocks，否则 DB | 同 messageId 续写 |
| **硬停** | `AbortController.abort()` | 连接断开 | 一般不作为续写入口 |

`streamRegistry` key = `sessionId::messageId`。续写必须带上一致的 `skillsPrompt`（snapshot 或请求体）。

**加分追问与标准答**

- *resume 时为什么不能死盯 `messages.at(-1)`？*  
  末尾可能是 user；应优先 `pausedAssistantId`。
- *服务端重启丢了 snapshot？*  
  `fallback_to_resume`：客户端 `assistantPrefix` + `resumeFrom` + 再查库拼 history。

---

## 五、消息树与编辑重问

### Q10. `userMessageId` 和 `previousMessageId` 有何区别？和树上的 `parentId` / 编辑版本怎么对齐？

**考察点**

- 请求体命名是否说得清（高频易混）
- ChatGPT 式分叉 + 后端查库路径对齐

**参考回答**

| 名字 | 在哪 | 含义 |
|------|------|------|
| `userMessageId` | 请求体 | **本轮 user 消息的 id**；assistant 的父亲指向它；后端 upsert user 的主键 |
| `previousMessageId` | 请求体 | **本轮 user 之前的叶子**（= 该 user 的 `parentId`）；编辑重问两版 user 共用同一上一级；**查 history 也锚在这里** |
| `messageId` | 请求体 | 本轮 **assistant** id |
| `parentId` | 消息对象 / DB | 树边；user 的 `parentId === previousMessageId`，assistant 的 `parentId === userMessageId` |
| `siblingGroupId` + `versionIndex` | 请求体 + 消息 | 同轮编辑版本族（UI `2/2`）；与拼 history 无关 |
| `activeLeafId` | 会话 | 当前展示叶子；列表 = `getActivePath(all, activeLeafId)` |

关系（口述画这三行即可）：

```text
previousMessageId  →  userMessageId(本轮 user)  →  messageId(本轮 assistant)
```

编辑重问：「找上一级」和「后端查历史」**都用 `previousMessageId`**；`userMessageId` 只标识本轮这条新 user，不能拿来当 history 锚点。

**加分追问与标准答**

- *两个请求字段能合成一个吗？*  
  不能合成同一个**值**（一次请求里必须是两个不同 id）。可以改 API 形状，但现行设计就是各司其职。
- *为什么不能对「会话全表按时间排序」当 history？*  
  旁支会混进上下文；必须沿 `parent_id` 从 `previousMessageId` 回溯（语义对齐从前的 active path）。

---

### Q11. `editAndResend` 怎么做？和普通发送有何不同？

**考察点**

- 编辑重问正确性（保留旧答案）
- previousMessageId 在分叉下的取值

**参考回答**

编辑某条历史 user：创建同组新 user 兄弟（新 `versionIndex`），`parentId` 仍指向原父节点；再 `sendMessage(..., { reuseUser })` 只追加新 assistant。

此时 **`previousMessageId = reuseUser.parentId`**，后端 history 止于编辑点之上，不会把旧答案当上下文。新 user / assistant 由 `/chat` upsert 写入，前端不再全量 persist。

**加分追问与标准答**

- *分页与分叉？*  
  展示可分页；分叉切换用较大 `BRANCH_LOAD_PAGE_SIZE` 尽量拉全节点，避免 path 断裂。后端拼 history 时对该会话拉节点再回溯（正确性优先）。

---

## 六、渲染与体验

### Q12. 流式 Markdown 为什么要 `sanitizeStreamingMarkdown`？

**考察点**

- 未闭合围栏 / 公式的真实坑
- 错误隔离

**参考回答**

流式中常见未闭合 \`\`\` / 奇数 `$`，解析可能异常。展示层临时补闭合；Store 仍是真实累积文本。外层 `MarkdownErrorBoundary` 单气泡降级，不影响整页。

**加分追问与标准答**

- *会不会改模型原意写回 DB？*  
  修补只在渲染层；后端落库的是流式真实内容，不是 sanitize 后的展示串。

---

### Q13. Mermaid 为什么流式中只显示源码？为什么还要 Virtuoso？

**考察点**

- 昂贵异步渲染与窗口化列表

**参考回答**

`MermaidBlock`：`isStreaming` 时只展示源码；结束后动态 `import('mermaid')`，`securityLevel: 'strict'`；失败回退源码。Virtuoso 做长列表窗口化，配合 stick-to-bottom / 回到底部，避免用户翻历史时被强制拽回。

**加分追问与标准答**

- *为何 mermaid 不走普通高亮？*  
  高亮会拆成 span，源码丢失画不出图（见 `MarkdownRenderer` 注释）。

---

## 七、Skill / Prompt / 模型边界

### Q14. Skill 怎么接到模型上？

**考察点**

- Prompt 组装落地

**参考回答**

会话勾选 skill ids → `composeSkillPrompt`（内置优先，再自定义）→ 请求体 `skillsPrompt` → 后端拼进 system。continue / snapshot 也要带上，保证口径一致。

**加分追问与标准答**

- *这算 Agent 吗？*  
  诚实说：可组合的 system 规范注入，还不是 tool-calling Agent。演进可加服务端 tool loop + 前端展示 tool 事件。

---

### Q15. 真模型与 mock 双模式？如何体现「会用也会判断 AI」？

**考察点**

- 能力边界认知

**参考回答**

有 Key 走 DeepSeek；无 Key 或演示关键词走 mock（稳定推 thinking / 表 / 图）。演示保证结构化 UI；真实问答验证模型。密钥不进前端。

**加分追问与标准答**

- *结构化表图为何不赌 prompt？*  
  模型输出不稳定；产品演示用 mock / 服务端编排更可控——这就是「会判断」。

---

## 八、综合 / 场景题（5 年岗加分）

### Q16. 为什么把会话记忆改成「只传 previousMessageId + 后端查库落库」？相对前端上传 20 条 history 有何取舍？

**考察点**

- 架构演进表达（本题对应方案 B，优先准备）
- 权衡：带宽、一致性、信任边界、复杂度

**参考回答**

**动机：**

1. **减负与防篡改：** 客户端不必每次上传整包多轮；以服务端 DB 为权威，避免前端漏传 / 传旁支 / 伪造上下文  
2. **与消息树一致：** 后端按 `parent_id` 回溯，和分叉模型同一套边  
3. **落库闭环：** 开流即 upsert，流式半成品可刷新恢复，不必依赖前端全删重插

**代价 / 风险：**

- 上一跳必须已落库；MySQL 不可用时 history 为空（降级）  
- 后端要维护与前端对称的 blocks 累加  
- 禁止前端再全量覆盖保存，否则与 upsert 冲突

**加分追问与标准答**

- *previousMessageId 传错会怎样？*  
  history 路径错误，模型会看到错误分支或空上下文；所以必须等于「本轮 user 的 parent」，编辑重问尤其不能传旧 assistant id 当 previous 却又带上旧答案。

---

### Q17. 多会话并发如何隔离？刷新后暂停态如何恢复？

**考察点**

- 并发模型 + 持久化恢复闭环

**参考回答**

**隔离：** 每会话独立 AbortController / 事件计数 / epoch；后端流 key = `sessionId::messageId`。

**刷新恢复：** `initStore` → `loadMessages` 读已 upsert 的半成品；会话表 `is_paused` / `paused_message` / `resume_event_count` 恢复；点继续走 `/chat/continue`，再 `buildHistoryFromLeaf`。

**加分追问与标准答**

- *前端 persistMessages 还能干什么？*  
  热路径不应调用；保留 no-op 仅兼容旧调用点。叶子切换用 `updateActiveLeafAPI`。

---

### Q18. 若岗位要「教育场景：作业批改 / 练习推荐」，以现有架构怎么演进？缺什么要诚实说清。

**考察点**

- 架构迁移想象力 + 诚实边界

**参考回答**

**可复用：** SSE 扩展事件、`contentBlocks` 新块类型、Skill 换学科规范、暂停续传与「previousMessageId + 服务端记忆」不变。

**要新做：** 题库 / 作答 / 知识点数据模型；批改卡与推荐列表交互；可能的检索+生成编排；幻觉评分的人审与安全。

**诚实边界：** 当前是通用 AI 对话 + 结构化演示，**还不是**教务批改产品；应说底座可迁到答疑 / 学情解读，不要硬称已上线作业系统。

**加分追问与标准答**

- *JD 写 Vue 3，你是 React？*  
  流式消费、状态隔离、树形消息、服务端记忆是框架无关能力；组件与 store 思路可迁 Pinia。

---

## 附录 A. 高频金句速查

1. 「UI 触发和订阅；读流在 Store；多轮记忆和落库在后端。」
2. 「不用 EventSource，因为要 POST 带 previousMessageId / userMessageId / skills / resume。」
3. 「会驱动 UI 的进 Store；Abort / 计数 / epoch 用模块级 Map。」
4. 「产品暂停走 stop_stream → incomplete；硬停才 abort。」
5. 「只传 previousMessageId 做锚点，后端按 parent_id 回溯最近 20 条——不再上传整包 history。」
6. 「userMessageId 是本轮 user；previousMessageId 是其上一级——查历史和编辑找父都锚 previous。」
7. 「前端 persistMessages 已 no-op；半成品靠后端 upsert，禁止全删重插。」
8. 「真模型答开放问题，mock 保结构化演示——会用也会判断 AI。」

## 附录 B. 源码地图（口述时指向）

| 主题 | 路径 |
|------|------|
| 发送 / 暂停 / 继续 | `src/store/useChatStore.ts` |
| SSE 消费（前端） | `src/utils/consumeChatSSE.ts` |
| 消息树 | `src/utils/chatBranch.ts` |
| Skill 组装 | `src/utils/composeSkillPrompt.ts` |
| 流式 MD 修补 | `src/utils/sanitizeStreamingMarkdown.ts` |
| 气泡 / MD / Mermaid | `src/components/Chat/*` |
| SSE 路由 + 开流落库 | `react-node/src/routes/chat.ts` |
| 查库拼 history / upsert | `react-node/src/services/messageStore.ts` |
| 服务端 blocks 累加 | `react-node/src/services/streamContentAccum.ts` |
| 流注册表 | `react-node/src/services/streamRegistry.ts` |
| DeepSeek | `react-node/src/services/deepseekService.ts` |

## 附录 C. POST /api/chat Payload 字段速查

对齐浏览器 Network → Payload（继续接口另带 `fallback_to_resume` / `assistantPrefix` 等，锚点字段同义）。

| 字段 | 含义 |
|------|------|
| `message` | 本轮用户问题正文 |
| `sessionId` | 会话 id |
| `messageId` | 本轮 assistant 消息 id |
| `userMessageId` | 本轮 **user** 消息 id（assistant 的父亲） |
| `previousMessageId` | 本轮 user **之前**的叶子；`buildHistoryFromLeaf` 锚点；首轮可为 `null` |
| `siblingGroupId` | 本轮 user 的编辑版本组 id（首版常等于 `userMessageId`） |
| `versionIndex` | 组内版本号，从 `0` 起；UI「2/2」对应 `versionIndex === 1` |
| `userCreatedAt` | 本轮 user 的 `createdAt`，供落库 |
| `skillsPrompt` | 可选；勾选 Skill 后拼好的 system 补充 |
| `resumeFrom` / `assistantPrefix` | 可选；断线重试或续写半成品时用 |

树关系口诀：`previousMessageId → userMessageId → messageId`。

---

*文档随仓库方案 B + `userMessageId` 命名维护；协议或函数名变更时优先更新本题库。*
