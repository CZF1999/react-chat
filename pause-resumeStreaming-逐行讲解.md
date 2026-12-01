# pauseStreaming / resumeStreaming 逐行讲解

讲解对象：[`src/store/useChatStore.ts`](src/store/useChatStore.ts) 约 698–1024 行。  
调用方：[`src/components/Chat/ChatPanel.tsx`](src/components/Chat/ChatPanel.tsx)（暂停 / 继续按钮）。

---

## 先搞清：这两个方法在整条链里干什么

```mermaid
sequenceDiagram
  participant UI as ChatPanel
  participant Store as useChatStore
  participant API as Backend
  participant SSE as consumeChatSSE

  UI->>Store: pauseStreaming(sessionId)
  Store->>Store: 本地 isPaused=true, isStreaming=false
  Store->>API: stop_stream(sessionId, messageId)
  API-->>Store: eventCount
  Store->>API: persistMessages 半成品落库

  UI->>Store: resumeStreaming(sessionId)
  Store->>Store: bumpStreamEpoch, 恢复 isStreaming
  Store->>API: POST /chat/continue
  API-->>SSE: SSE 续流
  SSE-->>Store: throttledFlush 更新气泡
```

### 设计要点

- **暂停 ≠ abort 聊天 SSE**：`pauseStreaming` 故意不调用 `controller.abort()`，而是调 `stopStreamAPI` 让服务端优雅停流；旧连接自然结束。
- **继续 = 新开 `/chat/continue`**：用已消费事件数 `resumeFrom` / 半成品 `assistantPrefix` 续写**同一条** assistant 消息。
- **和 `stopStreaming` 的区别**：`stopStreaming` 是硬停（`abort()` + 清 event 计数），通常不再按 continue 语义恢复；`pauseStreaming` 保留半成品和 eventCount，可续写。

### 关键模块级内存态（不可进 zustand 序列化）

| 变量 | 作用 |
|------|------|
| `streamEventCounts` | 当前流已消费的 SSE 事件数（实时） |
| `resumeEventCounts` | 暂停 / 异常时记下的续写起点 |
| `abortControllers` | 绑定「当前这条」fetch/SSE，供硬停 abort |
| `streamEpochs` | 流世代；防旧 `sendMessage` 的 `finally` 踩踏 `resume` 的收尾 |

---

## 一、`pauseStreaming`（698–752）逐行

```ts
pauseStreaming: async (sessionId: string) => {
```

**698**：定义异步 store action。UI 点「暂停」时传入当前 `sessionId`。用 `async` 是因为后面要 `await stopStreamAPI`。

```ts
    const session = get().getSession(sessionId);
```

**699**：用 zustand 的 `get()` 取最新状态，再按 id 查出会话对象。后面定位 user / assistant、写 pause 元数据都依赖它。

```ts
    const userMsg = session
      ? getCurrentRoundUserMessage(session.messages)
      : undefined;
```

**700–702**：有 session 时，从消息列表里找「本轮用户问题」。`getCurrentRoundUserMessage` 会按对话轮次规则定位，而不是简单取最后一条 user。没有 session 则为 `undefined`，避免空引用。

```ts
    const lastAssistant = session
      ? [...session.messages].reverse().find((m) => m.role === "assistant")
      : undefined;
```

**703–705**：从消息末尾往前找最近一条 `assistant`（通常就是正在生成的半成品气泡）。先 `[...].reverse()` 再 `find`，不改原数组。无 session 则为 `undefined`。

```ts
    const messageId = session?.pausedAssistantId || lastAssistant?.id;
```

**706**：确定要停的那条 assistant 的 id。优先用会话上已记录的 `pausedAssistantId`（例如曾经暂停过、或失败态留下的指针）；否则用刚找到的最近 assistant。后续清 `isStreaming`、调 `stop_stream` 都钉住这个 id。

```ts
    const pausedMessage = userMsg?.content;
```

**707**：把本轮用户问题原文记下来。resume 时、以及服务端 pause 元数据都可能用到；没有 userMsg 则为 `undefined`。

```ts
    const count = streamEventCounts.get(sessionId) || 0;
    resumeEventCounts.set(sessionId, count);
```

**708**：从模块级 Map 读「当前流已消费多少个 SSE 事件」。没有记录就当 0。这个数是续写时的 `resumeFrom` 初值。  
**709**：立刻写入 `resumeEventCounts`。resume 时优先读内存 Map（比只靠 session 字段更及时，也避免只改了 store、Map 还没同步的窗口期）。

```ts
    // 本地立刻进入暂停态，并清掉 assistant 的 isStreaming
    set((state) => ({
      sessions: state.sessions.map((s) => {
```

**711**：注释说明策略——先改本地 UI，再等网络。  
**712–713**：用 `set` 不可变更新 `sessions`；对数组 `map`，只改目标会话。

```ts
        if (s.id !== sessionId) return s;
```

**714**：其它会话原样返回，避免无意义的新对象引用触发无关重渲染。

```ts
        const messages = s.messages.map((m) =>
          messageId && m.id === messageId ? { ...m, isStreaming: false } : m,
        );
```

**715–717**：遍历该会话消息。只有命中 `messageId` 的那条才拷贝并设 `isStreaming: false`，关掉气泡上的流式光标/动画。`messageId &&` 防止 id 为空时误伤。

```ts
        return {
          ...s,
          messages,
          isStreaming: false,
          isPaused: true,
          streamFailed: false,
          pausedMessage,
          pausedAssistantId: messageId ?? s.pausedAssistantId,
          pausedParentMessageId: userMsg?.id ?? s.pausedParentMessageId,
          resumeEventCount: count,
        };
```

**718–728**：返回更新后的 session：

| 字段 | 含义 |
|------|------|
| `...s` | 保留其它字段 |
| `messages` | 已关掉 assistant 流式标记的消息列表 |
| `isStreaming: false` | 会话级「正在生成」关掉，UI 切到暂停/继续 |
| `isPaused: true` | 标记为可续写的暂停态 |
| `streamFailed: false` | 用户主动暂停不算失败，清失败旗标 |
| `pausedMessage` | 本轮用户原文 |
| `pausedAssistantId` | 用 `??`：有新 `messageId` 就写；没有则保留旧指针，避免抹掉 |
| `pausedParentMessageId` | 本轮 user 的 id；没有则保留旧值 |
| `resumeEventCount` | 把本地 count 同步进可持久化的 session 字段 |

```ts
      }),
    }));
```

**729–730**：结束 `map` 与 `set`。到这里 UI 已经是暂停态，即使用户马上点继续，本地条件也满足。

```ts
    // 服务端优雅停流：不 abort 聊天 SSE
    if (messageId) {
```

**732**：关键注释——不 `abortControllers.get(...).abort()`，让旧聊天 SSE 自然收尾。  
**733**：没有 `messageId` 就无法告诉后端停哪条消息，跳过网络调用。

```ts
      try {
        const result = await stopStreamAPI(sessionId, messageId);
```

**734–735**：`POST /chat/stop_stream`，请求体含 `sessionId` + `messageId`，让后端停止该消息的生成。`await` 拿到 `{ success, found, eventCount? }`。

```ts
        if (typeof result.eventCount === "number") {
          resumeEventCounts.set(sessionId, result.eventCount);
          set((state) => ({
            sessions: state.sessions.map((s) =>
              s.id === sessionId
                ? { ...s, resumeEventCount: result.eventCount }
                : s,
            ),
          }));
        }
```

**736–744**：若服务端返回了数字型 `eventCount`，认为比本地 count 更准（后端是事件源）。覆盖内存 `resumeEventCounts`，并再 `set` 一次只更新该 session 的 `resumeEventCount`。

```ts
      } catch (err) {
        console.error("[store] stop_stream 失败:", err);
      }
    }
```

**746–749**：停流失败只打日志，不抛死、不回滚本地暂停态。用户仍可稍后点继续（可能走 fallback）；本地体验优先保证「已停」。

```ts
    // 立刻落库半成品，避免刷新/重试时 DB 只有 user、找不到 assistant
    void get().persistMessages(sessionId);
  },
```

**750–752**：把当前消息列表（含半成品 assistant）立刻持久化。注释点明动机：刷新后若 DB 只有 user，resume 会找不到 assistant。`void` 表示故意不 `await`，不阻塞 `pauseStreaming` 返回；fire-and-forget 落库。

### 暂停小结

本地 UI 立即暂停 →（有 messageId）优雅 `stop_stream` 校准 eventCount → 半成品落库。全程**不 abort**现有聊天 fetch。

---

## 二、`resumeStreaming`（754–1024）逐行

### 2.1 前置校验与定位半成品（754–821）

```ts
  resumeStreaming: async (sessionId: string) => {
    const session = get().getSession(sessionId);
    if (!session || (!session.isPaused && !session.streamFailed)) {
      console.warn("[store] resumeStreaming: 会话不可续写", sessionId);
      return;
    }
```

**754**：继续生成入口，同样是异步 action。  
**755**：取会话快照。  
**756–758**：守卫：没有会话，或者「既没暂停也没流失败」→ 不可续写，打 warn 并 `return`。允许的两种态：`isPaused`（用户暂停）或 `streamFailed`（异常可重试）。

```ts
    // 消息未加载时先拉历史，再续写
    if (session.messages.length === 0) {
      await get().loadMessages(sessionId);
    }
    const fresh = get().getSession(sessionId);
    if (!fresh) return;
```

**761–764**：刷新后可能只恢复了 pause 元数据、消息数组还是空的。先 `loadMessages` 再续写。  
**765–766**：重新 `getSession` 得到 `fresh`，避免继续用加载前的旧 snapshot。会话若已被删则直接 return。

```ts
    // 不要死盯 messages.at(-1)：末尾可能是 user；用 pausedAssistantId / 最近 assistant
    const assistantMsg =
      (fresh.pausedAssistantId
        ? fresh.messages.find((m) => m.id === fresh.pausedAssistantId)
        : undefined) ||
      [...fresh.messages].reverse().find((m) => m.role === "assistant");
```

**768–773**：定位要续写的那条 assistant。优先按 `pausedAssistantId` 精确查找；找不到或没有该字段时，再从后往前找最近 assistant。注释强调：不能假定 `messages.at(-1)` 一定是 assistant（末尾可能是后发的 user）。

```ts
    if (!assistantMsg || assistantMsg.role !== "assistant") {
      console.warn(
        "[store] resumeStreaming: 找不到可续写的 assistant 消息",
        {
          pausedAssistantId: fresh.pausedAssistantId,
          roles: fresh.messages.map((m) => m.role),
        },
      );
      set((state) => ({
        sessions: state.sessions.map((s) =>
          s.id === sessionId
            ? { ...s, streamFailed: true, isPaused: true }
            : s,
        ),
      }));
      return;
    }
```

**775–791**：仍找不到可续写 assistant（或 role 不对）→ 打带诊断信息的 warn（paused id + 各消息 role）→ 强制 `streamFailed + isPaused`，让 UI 显示可重试/失败态 → `return`，不再发 continue。

```ts
    const localId = assistantMsg.id;
    const parentMessageId =
      fresh.pausedParentMessageId ||
      getCurrentRoundUserMessage(fresh.messages)?.id;
    const message =
      fresh.pausedMessage ||
      getCurrentRoundUserMessage(fresh.messages)?.content;
```

**793**：`localId` 钉死本条 assistant，后续 flush / continue 的 `messageId` 都用它。  
**794–796**：父消息（本轮 user）id：优先暂停时记下的，否则现场再算。  
**797–799**：用户问题文本：优先 `pausedMessage`，否则取本轮 user 的 content。

```ts
    if (!message?.trim()) {
      const errText = "\n\n❌ 无法续写：缺少本轮用户问题，请重新发送。";
      const contentBlocks: MessageContent[] = assistantMsg.contentBlocks
        ? [...assistantMsg.contentBlocks, { type: "text", text: errText }]
        : [{ type: "text", text: errText }];
      get().flushMessages(
        sessionId,
        localId,
        contentBlocks,
        assistantMsg.thinkingStages || [],
        false,
      );
      set((state) => ({
        sessions: state.sessions.map((s) =>
          s.id === sessionId
            ? { ...s, streamFailed: true, isPaused: true, isStreaming: false }
            : s,
        ),
      }));
      return;
    }
```

**801**：没有有效用户问题文本，无法无上下文续写。  
**802–805**：准备错误文案；有旧 contentBlocks 则拷贝后追加一段 text，否则新建只含错误的块。  
**806–812**：`flushMessages(..., false)` 把错误立刻写上屏（最后一个参数 `false` 表示非流式中的最终态刷新语义）。  
**813–819**：标 `streamFailed`、保持/设为 paused、关 streaming。  
**820**：提前 return，不发起网络请求。

### 2.2 世代、续写起点、切回流式 UI（823–857）

```ts
    const epoch = bumpStreamEpoch(sessionId);
```

**823**：会话流世代 +1，并返回新值。若旧的 `sendMessage` 还在跑 `finally`，它会发现 `getStreamEpoch() !== 自己的 epoch` 而提前退出，避免踩踏本次 resume 的收尾。

```ts
    const contentBlocks: MessageContent[] = assistantMsg.contentBlocks
      ? [...assistantMsg.contentBlocks]
      : [];
    const thinkingStages = assistantMsg.thinkingStages
      ? [...assistantMsg.thinkingStages]
      : [];
```

**824–829**：拷贝半成品内容块与思考阶段到**可变局部数组**。SSE 解析会往里 push/改；`flushMessages` 时再写回 store。拷贝是为了不直接 mutate store 里的旧引用。

```ts
    const resumeFrom =
      resumeEventCounts.get(sessionId) || fresh.resumeEventCount || 0;
    resumeEventCounts.delete(sessionId);
    streamEventCounts.set(sessionId, resumeFrom);
```

**830–831**：续写起点优先级：内存 `resumeEventCounts` > session 上的 `resumeEventCount` > `0`。  
**832**：读完就删 resume Map，避免陈旧值下次误用。  
**833**：把 `streamEventCounts` 设为同一起点；之后 `onEventConsumed` 会从此基础上更新「已消费到第几条」。

```ts
    set((state) => ({
      sessions: state.sessions.map((s) => {
        if (s.id !== sessionId) return s;
        const messages = s.messages.map((m) =>
          m.id === localId ? { ...m, isStreaming: true } : m,
        );
        return {
          ...s,
          messages,
          isStreaming: true,
          isPaused: false,
          streamFailed: false,
          isReconnecting: false,
          pausedMessage: message,
          pausedAssistantId: localId,
        };
      }),
    }));
```

**835–852**：切回流式 UI：

- 该 assistant `isStreaming: true`（光标回来）
- 会话 `isStreaming: true`，`isPaused/streamFailed/isReconnecting` 清掉
- **仍写入** `pausedMessage` / `pausedAssistantId`：续写中途再挂或 prematureEnd 时还能定位同一条与同一用户问题

```ts
    updatePauseStateAPI(sessionId, {
      isPaused: false,
      pausedMessage: null,
      resumeEventCount: null,
    }).catch((err) => console.error("[store] 清除暂停状态失败:", err));
```

**853–857**：异步清服务端暂停元数据（表示「客户端已开始继续」）。失败只打日志，不阻断本地续写。

### 2.3 新 AbortController + 节流 flush（859–881）

```ts
    const controller = new AbortController();
    abortControllers.set(sessionId, controller);
```

**859–860**：为**本次** `/chat/continue` 新建 AbortController，挂到模块 Map。用户点硬停 `stopStreaming` 时可 `abort()` 这条连接。（注意：pause 不会用它 abort 旧聊天流。）

```ts
    let lastFlushTime = 0;
    let pendingFlush = false;
    const FLUSH_INTERVAL_MS = 33;
    const throttledFlush = () => {
      if (get().getSession(sessionId)?.isPaused) return;
      const now = Date.now();
      if (now - lastFlushTime >= FLUSH_INTERVAL_MS) {
        lastFlushTime = now;
        get().flushMessages(
          sessionId,
          localId,
          contentBlocks,
          thinkingStages,
          true,
        );
        pendingFlush = false;
      } else {
        pendingFlush = true;
      }
    };
```

**862–864**：节流状态：上次 flush 时间、是否有未刷出的更新、间隔约 33ms（≈30fps）。  
**865–866**：闭包 `throttledFlush`；若会话又已暂停，直接 return，避免暂停后还刷流式 UI。  
**867–877**：距上次 ≥33ms：更新时间戳、`flushMessages(..., true)`（流式中刷新）、清 `pendingFlush`。  
**878–880**：间隔不够：只记 `pendingFlush = true`，等结束时补刷最后一帧。

### 2.4 续写请求体准备（883–887）

```ts
    const blockIdMap = rebuildBlockIdMap(contentBlocks);
    const assistantPrefix = contentBlocksToPlainText(contentBlocks);
    const history = buildChatHistory(
      fresh.messages.filter((m) => m.id !== localId),
    );
```

**883**：根据已有 contentBlocks 重建块 id 映射，让 SSE 增量能对齐半成品里已有块，而不是从头新建冲突的块。  
**884**：半成品转纯文本前缀，作为服务端 snapshot 失败时的 fallback。  
**885–887**：构建发给模型的 history；**过滤掉当前半成品 assistant**（`id !== localId`），避免上下文里重复出现正在续写的那条。

### 2.5 fetch continue + consumeChatSSE（889–962）

```ts
    try {
      // DeepSeek 风格：走 /continue，半成品优先服务端 snapshot；本地作 fallback
      const response = await fetch(`${API_BASE}/chat/continue`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          messageId: localId,
          fallback_to_resume: true,
          message,
          parentMessageId,
          assistantPrefix: assistantPrefix || undefined,
          resumeFrom: resumeFrom > 0 ? resumeFrom : undefined,
          history,
        }),
        signal: controller.signal,
      });
```

**889**：进入 try，网络与解析错误进 catch。  
**890**：注释：DeepSeek 风格续写；服务端优先用自己的 snapshot，本地 prefix / resumeFrom 作 fallback。  
**891–905**：`POST /chat/continue`：

| 字段 | 作用 |
|------|------|
| `sessionId` / `messageId` | 续写哪次会话的哪条 assistant |
| `fallback_to_resume` | 允许走 resume 兼容路径 |
| `message` | 本轮用户问题 |
| `parentMessageId` | 关联的 user 消息 |
| `assistantPrefix` | 空串则 `undefined`，不传废字段 |
| `resumeFrom` | `>0` 才传，告诉后端从第几个事件之后继续 |
| `history` | 不含半成品的对话历史 |
| `signal` | 绑定 AbortController，硬停可取消 |

```ts
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
```

**907**：非 2xx 直接抛错，进入 catch 的失败 UI 路径。

```ts
      const result = await consumeChatSSE({
        response,
        contentBlocks,
        thinkingStages,
        blockIdMap,
        generateId,
        initialEventCount: resumeFrom,
        onEventConsumed: (n) => streamEventCounts.set(sessionId, n),
        onUpdate: throttledFlush,
      });
```

**909–918**：与 `sendMessage` 共用的 SSE 消费器：

- 往同一个 `contentBlocks` / `thinkingStages` 上增量
- `initialEventCount: resumeFrom`：计数从续写点起算
- 每消费事件更新 `streamEventCounts`
- 有内容更新时走 `throttledFlush`

```ts
      if (pendingFlush) {
        get().flushMessages(
          sessionId,
          localId,
          contentBlocks,
          thinkingStages,
          true,
        );
      }
```

**920–928**：SSE 正常结束后，若节流窗口里还有未刷帧，再 flush 一次，避免最后几个 token 卡在内存里不上屏。

```ts
      if (result.incomplete) {
        resumeEventCounts.set(sessionId, result.eventCount);
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  isPaused: true,
                  isStreaming: false,
                  streamFailed: false,
                  resumeEventCount: result.eventCount,
                }
              : s,
          ),
        }));
      } else if (result.prematureEnd) {
        // 后端挂掉 / 连接异常结束：可重试
        resumeEventCounts.set(sessionId, result.eventCount);
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  streamFailed: true,
                  isPaused: true,
                  isStreaming: false,
                  pausedMessage: message,
                  resumeEventCount: result.eventCount,
                }
              : s,
          ),
        }));
      }
```

**930–944**：`incomplete`——流未完整结束（例如再次优雅停）：写入 resume 计数，本地回到「暂停可继续」，不算失败。  
**945–961**：`prematureEnd`——后端挂 / 连接异常断开：`streamFailed + isPaused`，保留 `pausedMessage` 与 eventCount，UI 可再点继续重试。

### 2.6 catch / finally（963–1023）

```ts
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        const errMsg = err instanceof Error ? err.message : String(err);
        contentBlocks.push({
          type: "text",
          text: `\n\n❌ 继续请求失败：${errMsg}`,
        });
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  streamFailed: true,
                  isPaused: true,
                  pausedMessage: message,
                  resumeEventCount: streamEventCounts.get(sessionId) || resumeFrom,
                }
              : s,
          ),
        }));
        resumeEventCounts.set(
          sessionId,
          streamEventCounts.get(sessionId) || resumeFrom,
        );
      }
    }
```

**963**：捕获 fetch / 解析等异常。  
**964**：`AbortError`（用户硬停）**不**走失败文案——硬停另有 `stopStreaming` 语义。  
**965–969**：非 abort：拼错误信息，push 进 contentBlocks。  
**970–982**：session 标失败+暂停，保留用户问题与 resume 计数（优先实时 stream 计数，否则用本次起点）。  
**983–986**：同步写内存 `resumeEventCounts`，方便下次 resume。

```ts
    } finally {
      abortControllers.delete(sessionId);
      if (getStreamEpoch(sessionId) !== epoch) {
        streamEventCounts.delete(sessionId);
        return;
      }
```

**988–989**：无论成败，摘掉本会话的 AbortController，连接生命周期结束。  
**990–993**：若当前世代已经不是本次 `epoch`（说明又有新的 send/resume 接手）→ 只清自己的 stream 计数并 `return`，**不要**再 flush/persist/改 pause 元数据，避免踩新流。

```ts
      const stillExists = get().getSession(sessionId);
      if (stillExists) {
        get().flushMessages(
          sessionId,
          localId,
          contentBlocks,
          thinkingStages,
          false,
        );
        get().persistMessages(sessionId);
        lastPersistAt.delete(sessionId);
```

**994–1004**：会话还在：最终 `flushMessages(..., false)` 定稿上屏 → `persistMessages` 落库 → 清节流落库时间戳，避免残留间隔影响下次。

```ts
        if (!stillExists.streamFailed && !stillExists.isPaused) {
          updatePauseStateAPI(sessionId, {
            isPaused: false,
            pausedMessage: null,
            resumeEventCount: null,
          }).catch(() => {});
        } else if (stillExists.isPaused || stillExists.streamFailed) {
          updatePauseStateAPI(sessionId, {
            isPaused: true,
            pausedMessage: message,
            resumeEventCount:
              streamEventCounts.get(sessionId) ||
              resumeEventCounts.get(sessionId) ||
              resumeFrom,
          }).catch(() => {});
        }
      }
      streamEventCounts.delete(sessionId);
    }
  },
```

**1005–1010**：正常完整结束（既没 failed 也没 paused）→ 清服务端 pause 元数据。  
**1011–1019**：仍处于暂停或失败 → 把 `pausedMessage` + 最佳可知的 `resumeEventCount` 写回服务端，刷新后还能续。  
**1020–1022**：`.catch(() => {})` 吞掉元数据 API 失败；最后删掉本轮 `streamEventCounts`。  
**1023–1024**：结束 `finally` 与 `resumeStreaming`。

### 继续小结

校验可续写 → 定位同一条 assistant → `bumpStreamEpoch` → 用 `resumeFrom` 开新 `/chat/continue` SSE → 节流刷 UI → `finally` 按成功 / 暂停 / 失败落库与 pause 元数据；靠 epoch 防竞态。

---

## 三、和 `stopStreaming` 对照

| | `pauseStreaming` | `stopStreaming` |
|--|------------------|-----------------|
| 目的 | 可续写的暂停 | 硬停 |
| 聊天 SSE | 不 abort；调 `stop_stream` | `controller.abort()` |
| event 计数 | 写入 `resumeEventCounts` | 删除 stream/resume 计数 |
| 半成品 | 保留并 `persistMessages` | 结束流式态，一般不再 continue |
| 之后 | 可 `resumeStreaming` | 通常需重新发消息 |

---

## 相关文件

- [`src/store/useChatStore.ts`](src/store/useChatStore.ts)（本讲解主体）
- [`src/api/chat.ts`](src/api/chat.ts)（`stopStreamAPI` / `updatePauseStateAPI`）
- [`src/utils/consumeChatSSE.ts`](src/utils/consumeChatSSE.ts)（与 send/resume 共用的 SSE 消费）
- [`src/components/Chat/ChatPanel.tsx`](src/components/Chat/ChatPanel.tsx)（暂停 / 继续绑定）
- [`useChatStore-执行顺序详解.md`](useChatStore-执行顺序详解.md)（全链路阶段视图，可与本文对照）
