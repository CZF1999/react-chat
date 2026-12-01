# AI 问答项目 · 面试题与详解（面试官视角）

> **定位：** 5 年前端岗，围绕本仓库真实实现出题；偏「面试官会怎么问你」。  
> **互补文档：**  
> - 按时间线讲代码 → [`发消息全链路-面试口述.md`](./发消息全链路-面试口述.md)  
> - Store 设计口述 → [`useChatStore-面试讲解.md`](./useChatStore-面试讲解.md)  
> - 端到端全景 / 简历话术 → [`AI对话功能-完整学习文档.md`](./AI对话功能-完整学习文档.md)

每题固定三段：**考察点** → **参考回答** → **加分追问与标准答**。

---

## 0. 开场：2 分钟电梯稿 + 建议时间分配

### 电梯稿（可直接背）

> 我独立做了一个产品内 AI 对话：前端 React 18 + TypeScript + Zustand + Virtuoso，后端 Express + SSE，对接 DeepSeek（OpenAI 兼容流），无 Key 时走结构化 mock。  
> 核心能力是多会话、流式输出（思考过程 / Markdown / 表格 / 图表 / Mermaid）、每会话独立取消、产品级暂停续传（`stop_stream` + `/continue`）、消息树编辑重问，以及 Skill 注入 system prompt。  
> 技术取舍上：不用 EventSource 因为要 POST 带 history；流式中间态放闭包、约 33ms 节流刷 UI；半成品约 2.5s 落库，刷新可恢复。密钥只放服务端。

### 建议时间分配（约 38′）

| 段落 | 时长 | 对应题号 |
|------|------|----------|
| 架构总览 | 5′ | Q1–Q2 |
| SSE 流式 | 10′ | Q3–Q5 |
| 状态 / 暂停续传 | 10′ | Q6–Q9 |
| 消息树 / 渲染 | 8′ | Q10–Q14 |
| Skill / 开放题 | 5′ | Q15–Q17 |

---

## 一、产品与架构总览

### Q1. 请用自己的话讲一下：用户点「发送」之后，从前端到模型再回到气泡，整条链路怎么走？

**考察点**

- 能否画出清晰的端到端路径，而不是只说「调了个 API」
- 是否分清 UI / Store / 网络 / 渲染职责

**参考回答**

入口在 `ChatPanel.handleSend`：校验会话、非空、未在流式后，调用 `useChatStore.sendMessage`，并立刻 `setDraftInput` 清空草稿（**不 await** 发送）。

Store 里先做三件事：

1. 用 `getActivePath` + `buildChatHistory` 截最近 20 条纯文本多轮（必须在 append **之前**，否则会把空的 streaming assistant 塞进 history）
2. 乐观插入 `userMsg` + `isStreaming: true` 的 `assistantMsg`（assistant 保证是 messages 最后一条）
3. `AbortController` 按 `sessionId` 登记，`fetch POST ${API_BASE}/chat`，body 带 `message / sessionId / history / skillsPrompt`

后端 `react-node/src/routes/chat.ts` 设 SSE 头，真模型走 DeepSeek 流，演示关键词走 mock；事件以 `data: JSON\n\n` 推送。

前端 `consumeChatSSE` 读 `ReadableStream`，按事件累加闭包里的 `contentBlocks` / `thinkingStages`，约 33ms 调 `flushMessages` 写回 Store；列表用 Virtuoso → `ChatMessageItem` 按块类型渲染。流结束再最终 flush + `persistMessages`。

一句话：**UI 只触发和订阅；业务与读流在 Store；渲染按 contentBlocks 分发。**

**加分追问与标准答**

- *为什么发送不 await？*  
  发消息是长连接；await 会堵死 `handleSend` 后续清草稿等逻辑。错误和收尾都在 Store 内部处理。
- *四个必须能脱口而出的名字？*  
  `ChatPanel` → `useChatStore.sendMessage` → `routes/chat.ts` → `ChatMessageItem`。

---

### Q2. 为什么不用浏览器原生 `EventSource`？状态为什么用 Zustand 而不是把流式全塞进组件 / Redux？

**考察点**

- 对 SSE 传输约束的理解
- 状态分层与不可序列化句柄的处理

**参考回答**

**不用 EventSource：** 原生 EventSource 基本是 **GET**，难带复杂 body。我们要 POST：`message`、多轮 `history`、`resumeFrom`、`assistantPrefix`、`skillsPrompt`、`parentMessageId` 等。所以用 `fetch` + `response.body.getReader()`，自己按 `\n\n` 切帧，并用 `AbortSignal` 取消。

**用 Zustand：** 多会话 CRUD、活跃会话、流式标志、暂停元数据、分页历史都要跨侧栏 / 面板 / 输入框共享。Redux 也能做，但流式场景大量临时句柄（AbortController、事件计数、epoch）**不该进可序列化 state**；Zustand + 模块级 Map 更轻。组件只订自己需要的 selector，避免整树重渲染。

前后端边界：**DeepSeek API Key 只在 `react-node` 环境变量**，前端永远不碰密钥；前端只打自家 `/api/chat*`。

**加分追问与标准答**

- *切到别的会话会不会杀掉当前流？*  
  不会。`abortControllers` 按 `sessionId` 隔离；`setActiveSession` 只换 UI，不 abort。硬停 / 删会话才会 abort。
- *和项目里其它 Redux（CMS）怎么共存？*  
  AI 对话是相对独立子域，单独 Zustand store；CMS 页继续用既有 Redux，不强行统一。

---

## 二、SSE 流式协议与消费

### Q3. 你们的 SSE 事件有哪些类型？前端怎么解析半包？

**考察点**

- 协议设计意识（结构化事件 vs 纯文本打字机）
- TCP/流式拆包基本功

**参考回答**

常见业务事件（见 `consumeChatSSE.applyEvent`）：

| type | 作用 |
|------|------|
| `thinking` | 思考阶段文案，进 `thinkingStages` |
| `text` | Markdown / 纯文本增量，合并进最后一个 text block |
| `table_data` / `chart_data` | 一次性表 / 图 |
| `data_chunk` | 表 / 图分片追加（`blockId` + `index`） |
| `incomplete` | 服务端优雅停流（暂停），**不算内容更新** |
| `done` | 正常结束标记 |

解析流程：

1. `TextDecoder({ stream: true })` 解码 chunk
2. 拼到 `lineBuffer`，`split('\n\n')`，**最后一段可能不完整 → `pop` 回 buffer**
3. 每行认 `data: ` 前缀，`JSON.parse`；失败则当纯文本兜底推进 contentBlocks
4. 有内容更新才 `onUpdate`（外层做节流 flush）

**加分追问与标准答**

- *`incomplete` 后为什么还继续读？*  
  服务端通常还会跟一帧 `done`；提前 `cancel` 容易丢收尾语义。代码注释写明：incomplete 后仍读完剩余帧。
- *`done` 在 incomplete 之后还计入 eventCount 吗？*  
  不计入，避免 `resumeFrom` 偏大导致续传跳过内容。

---

### Q4. `contentBlocks` + `blockIdMap` 解决什么问题？文本块如何合并？

**考察点**

- 结构化流 vs 单一字符串的产品取舍
- 增量数据结构

**参考回答**

一条 assistant 消息不是只有 `content` 字符串，而是 **`contentBlocks: MessageContent[]`**（text / table / chart 等）。UI 按类型分发给 Markdown、表格、ECharts。派生字段 `content` 只拼 text，给 history / 续写前缀用。

`data_chunk` 场景：同一张表 / 图会分多帧到达。`blockIdMap: Map<blockId, index>` 记住块在数组中的下标：

- `index === 0`：push 新块并登记 map
- 后续帧：按 map 找到块，**不可变式**扩 `rows` / `series` / `xAxis.data`

文本用 `appendText`：若最后一块已是 `text` 则拼接，否则 push 新 text 块——这样表图插入后，后续正文不会糊进表格里。

resume 时用 `rebuildBlockIdMap` 从已有 blocks 重建映射（`resume_table_${i}` 等），再继续收 chunk。

**加分追问与标准答**

- *为什么 flush 时还要 `[...contentBlocks]`？*  
  闭包里是可变累加；写入 Store 必须拷贝，否则引用被下一次 mutate，React 可能感知不到更新或出现脏读。
- *为什么 history 只用纯文本？*  
  控 token；模型侧多轮接口是 role/content 文本。表格图表是展示层，不必整份塞进 history。

---

### Q5. `aborted` / `incomplete` / `prematureEnd` / `receivedDone` 怎么区分？分别导致什么 UI 状态？

**考察点**

- 异常分类能力（产品暂停 ≠ 断网 ≠ 用户硬停）
- 对应恢复策略

**参考回答**（`ConsumeChatSSEResult`）

| 标志 | 含义 | 典型后续 |
|------|------|----------|
| `aborted` | 客户端 `AbortError`（硬停 / 删会话） | 结束流，不走「可继续」主路径 |
| `incomplete` | 收到服务端 `incomplete`（`stop_stream` 优雅停） | `isPaused: true`，保留半成品，可 `resumeStreaming` |
| `receivedDone` | 收到 `done` | 正常收尾，清暂停元数据并落库 |
| `prematureEnd` | 非 abort、非 incomplete、也没 done（后端挂 / 断流） | `streamFailed: true` + 可当作可重试暂停态 |

`prematureEnd = !aborted && !incomplete && !receivedDone`。

**加分追问与标准答**

- *断线重试和产品暂停有何不同？*  
  `sendMessage` 内对**网络错误**最多 3 次指数退避（1s/2s/4s），带 `resumeFrom` + `assistantPrefix` 续传；`AbortError` 立即退出。产品暂停走 `pauseStreaming` → `stop_stream`，**故意不 abort** 聊天 SSE，等服务端推 `incomplete`。

---

## 三、状态管理与性能

### Q6. 为什么 `abortControllers` / `streamEventCounts` / `streamEpochs` 放模块级 Map，而不是 Zustand state？

**考察点**

- 「会驱动 UI 的进 Store；命令式句柄进 ref/模块闭包」的原则
- 可序列化与 DevTools 边界

**参考回答**

这些对象 / 计数是**命令式运行时**：

- `AbortController` 不可序列化，进 state 无意义且污染 DevTools
- `streamEventCounts` / `resumeEventCounts` 是高频数字，每次进 state 会多订阅者更新
- `streamEpochs` 只为并发收尾防踩踏，UI 不直接展示

和 Hook 里 `useState` vs `useRef` 是同一原则，升级到**模块级 Map** 是为了：多会话并发 + store action 不是 React 组件、没有 per-hook ref。

**会驱动渲染的**（`sessions`、`isStreaming`、`isPaused`、`contentBlocks` 等）才进 Zustand。

**加分追问与标准答**

- *热更新 / 多实例会不会丢 Map？*  
  HMR 可能重置模块变量；产品上可接受，刷新后靠 DB 半成品 + pause 元数据恢复。真正多 Tab 不共享内存，各 Tab 各自 controller——暂停态以服务端 / DB 为准。

---

### Q7. 为什么约 33ms 节流 `flushMessages`？末条快路径是什么？半成品为何约 2.5s 落库？

**考察点**

- 流式 UI 性能（避免每 token 一次 setState）
- 不变式驱动的算法优化
- 持久化频率权衡

**参考回答**

DeepSeek 可能每秒数十帧；若每帧 `set`，Virtuoso + Markdown 重解析会卡。`FLUSH_INTERVAL_MS = 33`（约 30fps）合并更新；间隔内只打 `pendingFlush`，结束时再补一次。

`flushMessages` 利用不变式：**正在流式的 assistant 永远是该会话 messages 最后一条** → 直接改 `lastIdx`，O(1)；若被破坏才 `findIndex` 安全带。

`PERSIST_INTERVAL_MS = 2500`：流式中节流 `persistMessages`，刷新页面能恢复半成品；太频繁打爆写库，太稀疏刷新丢字多。暂停 / 结束 / 硬停会立刻再落一次，并同步 pause 元数据。

**加分追问与标准答**

- *pause 之后 throttledFlush 还会把 isStreaming 刷回 true 吗？*  
  不会。`throttledFlush` 开头读 `getSession(sessionId)?.isPaused`，为 true 直接 return。
- *33ms 是拍脑袋吗？*  
  经验值：人眼流畅与主线程压力折中；可改成 `requestAnimationFrame` 批量，但 33ms setTimeout/时间戳方案实现简单且与 rAF 解耦于非 React 树的 store。

---

### Q8. `streamEpochs` 解决什么竞态？

**考察点**

- 异步收尾踩踏（经典前端并发题）
- 世代号 / 请求序号模式

**参考回答**

`sendMessage` 与 `resumeStreaming` 都是长生命周期 async。用户可能：发送中暂停 → 继续 → 旧的 `sendMessage` 的 `finally` 稍后才跑，把新一轮的 `isStreaming` / 暂停标志写坏。

做法：每次发起流 `bumpStreamEpoch(sessionId)`，把世代号闭包住；收尾 / finally 前对比 `getStreamEpoch(sessionId) === epoch`，不一致则**不再改 Store**。

这和「axios 序号丢弃过期响应」同一套路。

**加分追问与标准答**

- *只靠 AbortController 够不够？*  
  不够。产品暂停**不 abort**；旧连接可能仍会读到 `incomplete`/`done` 并进入收尾逻辑。epoch 专门防「旧收尾写新状态」。

---

## 四、暂停 / 继续 / 硬停

### Q9. 产品「暂停」和「停止」有什么区别？后端 `streamRegistry` 如何配合？

**考察点**

- 产品语义拆分
- 服务端状态机：active vs snapshot

**参考回答**

| 操作 | 前端 | 后端 | 结果 |
|------|------|------|------|
| **暂停** `pauseStreaming` | 本地先 `isPaused`；`POST /stop_stream`；**不 abort** 聊天 SSE | `requestStop`，上游 abort 模型拉流，推 `incomplete`，写入 `stoppedSnapshots` | 半成品可继续 |
| **继续** `resumeStreaming` | `POST /chat/continue`，带 `messageId`、可选 `resumeFrom` / `assistantPrefix` / `skillsPrompt` | 优先用 snapshot 续写；`fallback_to_resume` 时用客户端前缀兜底 | 同一条 assistant 接着生成 |
| **硬停** `stopStreaming` | `AbortController.abort()` | 连接断开，按 abort 路径收尾 | 一般不作为「续写」入口 |

`streamRegistry`：`activeStreams` 登记进行中流（`stopRequested`、`accumulatedText`、`eventCount`、`skillsPrompt`）；停后挪到 / 写入 `stoppedSnapshots`，新流 `registerStream` 会清掉同 key 旧 snapshot，避免误用过期半成品。key 为 `sessionId::messageId`。

**加分追问与标准答**

- *为什么 continue 还要带 skillsPrompt？*  
  续写必须与本轮规范一致，否则表格口径 / 语气可能漂移；snapshot 里也会存 `skillsPrompt`。
- *resume 时为什么不能死盯 `messages.at(-1)`？*  
  末尾可能是 user 或旁支；应优先 `pausedAssistantId`，再倒序找最近 assistant。

---

## 五、消息树与编辑重问

### Q10. 消息树上的 `parentId` / `siblingGroupId` / `versionIndex` / `activeLeafId` 各是什么？展示如何算？

**考察点**

- ChatGPT 式分叉模型理解
- 树与线性 UI 的映射

**参考回答**

- `parentId`：树边，指向父消息；根 user 可为 `null`
- `siblingGroupId`：同一轮「可切换版本」分组（多次编辑同一问）
- `versionIndex`：组内版本号，UI `< n / N >`
- `activeLeafId`：当前选中叶子；**展示列表 = `getActivePath(all, activeLeafId)`**（从叶回溯到根再 reverse）

`listSiblings` 按 group + role 取兄弟；`leafForUserVersion` 在切到某个 user 版本后，优先走其 assistant 子节点再钻到最深叶。

旧数据无树元数据时，`linkLinearParents` 按时间串成单链并补默认字段；已有树边则不重串。

**加分追问与标准答**

- *发给模型的 history 为什么必须用 active path？*  
  全量 bag 含旁支，会把未展示的旧答案也喂给模型，上下文错乱且费 token。`buildChatHistory` 注释写明：分叉请传 `getActivePath` 结果。

---

### Q11. `editAndResend` 怎么做？和普通 `sendMessage` 有何不同？

**考察点**

- 编辑重问的产品正确性（保留旧答案）
- 复用发送管线的设计

**参考回答**

编辑某条历史 user 时：

1. 创建**同组新 user 兄弟**（新 `versionIndex`，共享 `siblingGroupId`，`parentId` 仍指向原父节点）
2. `activeLeafId` 切到新分支
3. 调 `sendMessage(sessionId, newContent, { reuseUser: 新user })`——只再 append 新的 streaming assistant，不再插一条 user

`sendMessage` 在 `reuseUser` 时：history 的 leaf 取 **新 user 的 parent**（路径止于编辑点之上），避免把旧答案当上下文。

**加分追问与标准答**

- *分页历史和分叉如何兼顾？*  
  普通聊天可分页；涉及分叉切换时用较大的 `BRANCH_LOAD_PAGE_SIZE`（如 5000）尽量拉全节点，避免旁支被截断导致 path 断裂。这是**正确性优先于省流量**的取舍；数据极大时可改为「按需加载子树」演进。

---

## 六、渲染与体验

### Q12. 流式 Markdown 为什么要 `sanitizeStreamingMarkdown`？还能解决什么渲染风险？

**考察点**

- 流式未闭合语法的真实坑
- 错误隔离

**参考回答**

流式过程中常见「开了 \`\`\` 还没闭合」「`$$` / `$` 奇数个」，`react-markdown` + KaTeX / 高亮可能解析异常甚至拖垮局部树。`sanitizeStreamingMarkdown` 在渲染前补闭合围栏与数学定界符，流结束后自然是完备源码，修补无害。

外层还有 `MarkdownErrorBoundary`：单条气泡渲染炸掉时回退纯文本，不影响整页（另有 `RootErrorBoundary`）。

**加分追问与标准答**

- *补闭合会不会改模型原意？*  
  只在**展示层**临时修补，Store 里仍是真实累积文本；下一帧有闭合符后展示与存储一致。不会回写「伪造」进持久化逻辑去改模型输出语义。

---

### Q13. Mermaid 为什么在流式中只显示源码，结束后才画图？

**考察点**

- 昂贵异步渲染与流式的配合
- 失败降级

**参考回答**

`CodeBlock` 识别 `mermaid` 语言后交 `MermaidBlock`：

- `isStreaming === true`：清空 SVG 容器，只展示源码（避免每帧 `mermaid.render`）
- 流结束：动态 `import('mermaid')`，`securityLevel: 'strict'`，渲染 SVG
- 语法错误：状态落 error，**回退源码**（项目有「坏流程图」演示）

高亮路径刻意避开把 mermaid 拆成 span，否则源码丢失画不出来（`MarkdownRenderer` 注释）。

**加分追问与标准答**

- *为什么还要 Virtuoso？*  
  长会话 DOM 会很大；Virtuoso 做窗口化。流式时配合 stick-to-bottom /「回到底部」按钮（`ScrollToBottomButton`），避免用户翻历史时被强制拽回底部——这是体验细节，面试可主动提。

---

## 七、Skill / Prompt / 模型边界

### Q14. Skill 是怎么接到模型上的？自定义 Skill 存在哪？

**考察点**

- Prompt 组装落地（不是空谈 Agent）
- 前后端契约

**参考回答**

会话勾选 skill ids → `composeSkillPrompt`：内置 `BUILTIN_SKILL_MAP` 优先，再读 `customSkillsStorage` 的自定义；拼成 `## Active Skills` 文本，随请求作 `skillsPrompt` 交给后端注入 system。

续写 `/continue` **同样带上** `skillsPrompt`，registry snapshot 也会存，保证口径一致。

自定义 Skill 在前端本地存储维护；内置在 `src/skills/builtinSkills.ts`。

**加分追问与标准答**

- *这算 Agent 吗？*  
  诚实说：这是 **可组合的 system 规范注入**，还不是工具调用 / 多步 Agent。但能证明「会写 Prompt、知道输出格式要约束」。若演进 Agent，会在服务端加 tool loop，前端改为展示 tool 轨迹事件。

---

### Q15. 真模型与 mock 双模式怎么设计？如何体现「会用也会判断 AI」？

**考察点**

- 能力边界认知（JD 高频）
- 演示可控性 vs 真实能力

**参考回答**

- 有 `DEEPSEEK_API_KEY`：普通问题走 DeepSeek 流式
- 无 Key，或命中演示关键词（如「分析销售数据」「mermaid」）：走本地 mock，按帧推 thinking / text / table / chart

产品价值：演示环境**稳定展示**表格图表交互；真实问答验证模型能力。面试可说：

> 我会区分「模型不确定能稳定产出的结构化 UI」和「必须用 mock / 服务端编排保证的体验」——这就是会判断 AI，而不是把一切赌在 prompt 上。

**加分追问与标准答**

- *密钥为什么不能放前端？*  
  浏览器可见；会泄露额度与数据风险。统一走自家后端还能做鉴权、限流、审计。

---

## 八、综合 / 场景题（5 年岗加分）

### Q16. 多会话并发流如何隔离？刷新页面后暂停态如何恢复？

**考察点**

- 并发模型完整性
- 持久化恢复闭环

**参考回答**

**并发隔离：**

- 每会话独立 `AbortController`、独立 `streamEventCounts` / epoch
- 每会话自己的 `isStreaming` / `isPaused`；切会话不停止后台流
- 后端流 key = `sessionId::messageId`，同 key 新流会停旧流

**刷新恢复：**

1. `initStore` 拉会话列表；切到某会话 `loadMessages`
2. 消息里可能有未完成的 assistant 半成品（流中 2.5s 节流落库 + 暂停时强制落库）
3. 会话表上的 `is_paused` / `paused_message` / `resume_event_count` 恢复到 Store
4. 用户点继续 → `resumeStreaming`（必要时先 `loadMessages`）→ `/chat/continue`

**加分追问与标准答**

- *服务端进程重启丢失 snapshot 怎么办？*  
  continue 支持 `fallback_to_resume`：用客户端 `assistantPrefix` + `resumeFrom` / history 兜底，不能依赖内存 snapshot 永远在。

---

### Q17. 若岗位要「教育场景：作业批改 / 练习推荐」，以你现有架构怎么演进？缺什么要诚实说清。

**考察点**

- 架构迁移想象力
- 诚实边界（对照 [`岗位匹配度评估-AI问答.md`](./岗位匹配度评估-AI问答.md)）

**参考回答**

**可复用：** SSE 协议扩展事件类型（如 `rubric`、`score`、`exercise_card`）、`contentBlocks` 增加批改卡 / 推荐列表块、Skill 换成「学科批改规范」、暂停续传与多会话不变。

**要新做：**

- 业务数据：题目、学生作答、知识点 id（不是通用 chat 文本）
- 交互：批改结果可编辑、一键「生成同类练习」、老师态 / 学生态权限
- 可能的服务端编排：先检索题库再生成，而不是单次 chat 碰运气
- 评估与安全：幻觉评分的人工确认、提示词注入与内容审核

**诚实边界：** 当前项目是通用 AI 对话 + 结构化演示，**还不是**教务批改产品；面试应说「交互与流式底座可迁移到答疑 / 学情解读」，不要硬称已上线作业系统。

**加分追问与标准答**

- *前端栈是 React，JD 写 Vue 3 怎么办？*  
  强调：流式消费、状态隔离、树形消息、富渲染是框架无关能力；组件与 store 思路可迁移到 Pinia + Vue。可补一句短期能上手 Vue 3 语法与生态。

---

## 附录 A. 高频金句速查

1. 「UI 只负责触发和订阅；发消息业务全在 Store。」
2. 「不用 EventSource，因为要 POST 带 message / history / resumeFrom。」
3. 「会驱动 UI 的进 Store；Abort / 计数 / epoch 用模块级 Map。」
4. 「产品暂停走 stop_stream → incomplete；硬停才 abort。」
5. 「history 在 append 之前截 active path 最近 20 条，排除 streaming 占位。」
6. 「真模型答开放问题，mock 保结构化演示——会用也会判断 AI。」

## 附录 B. 源码地图（口述时指向）

| 主题 | 路径 |
|------|------|
| 发送 / 暂停 / 继续 | `src/store/useChatStore.ts` |
| SSE 消费 | `src/utils/consumeChatSSE.ts` |
| 历史裁剪 | `src/utils/chatHistory.ts` |
| 消息树 | `src/utils/chatBranch.ts` |
| Skill 组装 | `src/utils/composeSkillPrompt.ts` |
| 流式 MD 修补 | `src/utils/sanitizeStreamingMarkdown.ts` |
| 气泡 / MD / Mermaid | `src/components/Chat/*` |
| SSE 路由 | `react-node/src/routes/chat.ts` |
| 流注册表 | `react-node/src/services/streamRegistry.ts` |
| DeepSeek | `react-node/src/services/deepseekService.ts` |

---

*文档随仓库实现维护；若协议或函数名变更，优先改本文件与口述文档中的交叉引用。*
