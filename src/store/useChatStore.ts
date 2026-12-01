import { create } from "zustand";
import type {
  ChatMessage,
  ChatSession,
  MessageContent,
  ThinkingStage,
  TextContent,
} from "@/types/chat";
import {
  API_BASE,
  fetchSessions,
  createSessionAPI,
  deleteSessionAPI,
  renameSessionAPI,
  fetchMessages,
  saveMessagesAPI,
  updatePauseStateAPI,
  updateActiveLeafAPI,
  stopStreamAPI,
} from "@/api/chat";
import { devtools } from "zustand/middleware";
import {
  buildChatHistory,
  contentBlocksToPlainText,
  getCurrentRoundUserMessage,
} from "@/utils/chatHistory";
import {
  getActivePath,
  leafForUserVersion,
  linkLinearParents,
  nextVersionIndex,
  resolveActiveLeafId,
} from "@/utils/chatBranch";
import { composeSkillPrompt } from "@/utils/composeSkillPrompt";
import {
  consumeChatSSE,
  rebuildBlockIdMap,
} from "@/utils/consumeChatSSE";

/** 全量拉取分叉节点，避免旁支被分页截断 */
const BRANCH_LOAD_PAGE_SIZE = 5000;

// ==================== 模块级闭包（不可序列化） ====================

/** 每个会话独立的 AbortController，支持多 SSE 连接并发 */
const abortControllers = new Map<string, AbortController>();

/** 暂停时保存已消费的 SSE 事件数，用于继续回复时跳过 */
const resumeEventCounts = new Map<string, number>();

/** 当前流式会话的实时事件计数 */
const streamEventCounts = new Map<string, number>();

/** 流式中节流落库时间戳 */
const lastPersistAt = new Map<string, number>();
const PERSIST_INTERVAL_MS = 2500;

/** 每个会话的流式世代：防止旧 sendMessage finally 踩踏 resume */
const streamEpochs = new Map<string, number>();
function bumpStreamEpoch(sessionId: string): number {
  const next = (streamEpochs.get(sessionId) || 0) + 1;
  streamEpochs.set(sessionId, next);
  return next;
}
function getStreamEpoch(sessionId: string): number {
  return streamEpochs.get(sessionId) || 0;
}

let idCounter = 0;
const generateId = (prefix: string) => `${prefix}_${++idCounter}_${Date.now()}`;

function scheduleThrottledPersist(
  getState: () => ChatStoreState,
  sessionId: string,
) {
  const now = Date.now();
  const last = lastPersistAt.get(sessionId) || 0;
  if (now - last < PERSIST_INTERVAL_MS) return;
  lastPersistAt.set(sessionId, now);

  // 仅节流落半成品消息；pause 元数据留给 stop_stream / SSE 收尾再写
  void getState().persistMessages(sessionId);
}

// ==================== Store 类型 ====================

interface ChatStoreState {
  sessions: ChatSession[];
  activeSessionId: string | null;
  /** 是否正在从后端加载历史消息 */
  isLoadingMessages: boolean;

  // ---- 派生 ----
  getActiveSession: () => ChatSession | undefined;
  getSession: (id: string) => ChatSession | undefined;

  // ---- 初始化 ----
  initStore: () => Promise<void>;

  // ---- 会话 CRUD ----
  createSession: (title?: string) => Promise<string>;
  deleteSession: (id: string) => Promise<void>;
  renameSession: (id: string, title: string) => Promise<void>;
  setActiveSession: (id: string) => void;

  // ---- 输入草稿 ----
  setDraftInput: (sessionId: string, value: string) => void;
  /** 设置本会话勾选的 Skill */
  setSessionSkills: (sessionId: string, skillIds: string[]) => void;

  // ---- 消息操作 ----
  loadMessages: (sessionId: string) => Promise<void>;
  /** 加载更早的历史消息（分页），返回实际新增条数（0 表示无更多） */
  loadMoreMessages: (sessionId: string) => Promise<number>;
  flushMessages: (
    sessionId: string,
    localId: string,
    contentBlocks: MessageContent[],
    thinkingStages: ThinkingStage[],
    isStreaming: boolean,
  ) => void;
  /** 将内存中的消息持久化到后端 */
  persistMessages: (sessionId: string) => Promise<void>;

  // ---- 流式控制 ----
  sendMessage: (
    sessionId: string,
    content: string,
    options?: { reuseUser?: ChatMessage },
  ) => Promise<void>;
  /**
   * 编辑历史用户消息并重新提问：创建同轮兄弟版本（保留旧答案），再流式生成新回复。
   */
  editAndResend: (
    sessionId: string,
    messageId: string,
    newContent: string,
  ) => Promise<void>;
  /** 切换同轮用户消息版本（UI: < n / N >） */
  switchMessageVersion: (
    sessionId: string,
    siblingGroupId: string,
    versionIndex: number,
  ) => Promise<void>;
  /** 暂停流式输出（stop_stream 优雅停流，保留半成品可继续） */
  pauseStreaming: (sessionId: string) => Promise<void>;
  /** 继续被暂停的流式输出 */
  resumeStreaming: (sessionId: string) => Promise<void>;
  stopStreaming: (sessionId: string) => void;
  stopAllStreaming: () => void;
}

// ==================== Store 实现 ====================

export const useChatStore = create<ChatStoreState>()(devtools((set, get) => ({

  sessions: [],  // 所有会话
  activeSessionId: null,  // 当前活跃会话指针
  isLoadingMessages: false,  // 是否正在加载历史消息

  // ---- 派生 ----

  getActiveSession: () => {
    const { sessions, activeSessionId } = get();
    return sessions.find((s) => s.id === activeSessionId);
  },

  getSession: (id: string) => {
    return get().sessions.find((s) => s.id === id);
  },

  // ---- 初始化 ----

  initStore: async () => {
    try {
      const sessions = await fetchSessions();
      if (sessions.length > 0) {
        const activeId = sessions[0].id;
        set({
          sessions,
          activeSessionId: activeId,
        });
        // 刷新后自动加载消息，避免 paused 会话缺 user 文案导致继续静默失败
        await get().loadMessages(activeId);
      } else {
        // 后端无会话，创建一个
        await get().createSession("新对话");
      }
    } catch (err) {
      console.error("[store] 初始化失败，使用本地模式:", err);
      // 降级：如果加载失败，本地创建一个会话
      if (get().sessions.length === 0) {
        const id = generateId("session");
        const now = Date.now();
        set({
          sessions: [
            {
              id,
              title: "新对话",
              messages: [],
              createdAt: now,
              updatedAt: now,
              isStreaming: false,
              draftInput: "",
            },
          ],
          activeSessionId: id,
        });
      }
    }
  },

  // ---- 加载历史消息 ----

  loadMessages: async (sessionId: string) => {
    set({ isLoadingMessages: true });
    try {
      const { messages: raw, hasMoreOlder } = await fetchMessages(
        sessionId,
        1,
        BRANCH_LOAD_PAGE_SIZE,
      );
      const messages = linkLinearParents(raw);
      set((state) => ({
        sessions: state.sessions.map((s) => {
          if (s.id !== sessionId) return s;
          const activeLeafId = resolveActiveLeafId(messages, s.activeLeafId);
          const path = getActivePath(messages, activeLeafId);
          const userMsg = getCurrentRoundUserMessage(path);
          const lastAssistant = [...path]
            .reverse()
            .find((m) => m.role === "assistant");
          // 刷新后：若会话曾暂停/软中断，恢复继续生成所需元数据
          if (s.isPaused && typeof s.resumeEventCount === "number") {
            resumeEventCounts.set(sessionId, s.resumeEventCount);
          }
          return {
            ...s,
            messages,
            activeLeafId,
            hasMoreOlder,
            isStreaming: false,
            // 刷新后保留暂停/失败态，供「继续生成」按钮使用
            isPaused: s.isPaused,
            streamFailed: s.streamFailed,
            pausedAssistantId:
              s.pausedAssistantId || lastAssistant?.id,
            pausedParentMessageId:
              s.pausedParentMessageId || userMsg?.id,
            pausedMessage: s.pausedMessage || userMsg?.content,
          };
        }),
      }));
    } catch (err) {
      console.error("[store] 加载历史消息失败:", err);
    } finally {
      set({ isLoadingMessages: false });
    }
  },

  // ---- 加载更早的历史消息（分页） ----

  loadMoreMessages: async (sessionId: string) => {
    const session = get().getSession(sessionId);
    // 分叉方案一次拉全量；已全量则不再分页
    if (!session || session.isLoadingOlder || !session.hasMoreOlder) return 0;

    set((state) => ({
      sessions: state.sessions.map((s) =>
        s.id === sessionId ? { ...s, isLoadingOlder: true } : s,
      ),
    }));

    try {
      const { messages: raw, hasMoreOlder } = await fetchMessages(
        sessionId,
        1,
        BRANCH_LOAD_PAGE_SIZE,
      );
      const linked = linkLinearParents(raw);
      set((state) => ({
        sessions: state.sessions.map((s) => {
          if (s.id !== sessionId) return s;
          const activeLeafId = resolveActiveLeafId(linked, s.activeLeafId);
          return {
            ...s,
            messages: linked,
            activeLeafId,
            hasMoreOlder,
            isLoadingOlder: false,
          };
        }),
      }));
      return 0;
    } catch (err) {
      console.error("[store] 加载更早消息失败:", err);
      set((state) => ({
        sessions: state.sessions.map((s) =>
          s.id === sessionId ? { ...s, isLoadingOlder: false } : s,
        ),
      }));
      return 0;
    }
  },

  // ---- 持久化消息 ----

  persistMessages: async (sessionId: string) => {
    const session = get().getSession(sessionId);
    if (!session || session.messages.length === 0) return;

    try {
      await saveMessagesAPI(
        sessionId,
        session.messages,
        session.activeLeafId ?? null,
      );
    } catch (err) {
      console.error("[store] 持久化消息失败:", err);
    }
  },

  // ---- 会话 CRUD ----

  createSession: async (title?: string) => {
    const id = generateId("session");
    const now = Date.now();
    const sessionTitle = title || "新对话";

    // 先尝试持久化到后端
    try {
      await createSessionAPI(id, sessionTitle);
    } catch (err) {
      console.error("[store] 创建会话 API 失败，仅本地创建:", err);
    }

    const newSession: ChatSession = {
      id,
      title: sessionTitle,
      messages: [],
      createdAt: now,
      updatedAt: now,
      isStreaming: false,
      draftInput: "",
      activeLeafId: null,
      selectedSkillIds: [],
    };
    set((state) => ({
      sessions: [...state.sessions, newSession],
      activeSessionId: id,
    }));
    return id;
  },

  deleteSession: async (id: string) => {
    // 尽量通知后端停流，再强制 abort 本地连接
    const session = get().getSession(id);
    const lastMsg = session?.messages[session.messages.length - 1];
    const messageId =
      session?.pausedAssistantId ||
      (lastMsg?.role === "assistant" ? lastMsg.id : undefined);
    if (messageId) {
      stopStreamAPI(id, messageId).catch(() => {});
    }
    const ctrl = abortControllers.get(id);
    if (ctrl) {
      ctrl.abort();
      abortControllers.delete(id);
    }

    // 从后端删除
    try {
      await deleteSessionAPI(id);
    } catch (err) {
      console.error("[store] 删除会话 API 失败:", err);
    }

    set((state) => {
      const filtered = state.sessions.filter((s) => s.id !== id);
      let nextActive = state.activeSessionId;
      if (state.activeSessionId === id) {
        nextActive = filtered.length > 0 ? filtered[0].id : null;
      }
      return { sessions: filtered, activeSessionId: nextActive };
    });
  },

  renameSession: async (id: string, title: string) => {
    // 先更新本地（乐观更新）
    set((state) => ({
      sessions: state.sessions.map((s) =>
        s.id === id ? { ...s, title, updatedAt: Date.now() } : s,
      ),
    }));

    // 再同步到后端
    try {
      await renameSessionAPI(id, title);
    } catch (err) {
      console.error("[store] 重命名 API 失败:", err);
    }
  },

  setActiveSession: (id: string) => {
    set({ activeSessionId: id });

    // 如果切换到的会话还没有消息，尝试从后端加载历史
    const session = get().getSession(id);
    if (session && session.messages.length === 0 && !session.isStreaming) {
      get().loadMessages(id);
    }
  },

  // ---- 输入草稿 ----
  setDraftInput: (sessionId: string, value: string) => {
    set((state) => ({
      sessions: state.sessions.map((s) =>
        s.id === sessionId ? { ...s, draftInput: value } : s,
      ),
    }));
  },

  setSessionSkills: (sessionId: string, skillIds: string[]) => {
    set((state) => ({
      sessions: state.sessions.map((s) =>
        s.id === sessionId
          ? { ...s, selectedSkillIds: [...skillIds], updatedAt: Date.now() }
          : s,
      ),
    }));
  },

  // ---- 消息操作 ----

  flushMessages: (
    sessionId: string,
    localId: string,
    contentBlocks: MessageContent[],
    thinkingStages: ThinkingStage[],
    isStreaming: boolean,
  ) => {
    set((state) => ({
      sessions: state.sessions.map((s) => {
        if (s.id !== sessionId) return s;

        const { messages } = s;
        const lastIdx = messages.length - 1;
        const targetMsg = messages[lastIdx];
        const derivedContent = contentBlocks
          .filter((b): b is TextContent => b.type === "text")
          .map((b) => b.text)
          .join("");

        // 快速路径：assistant 消息保证是最后一条（sendMessage 保证）
        if (targetMsg && targetMsg.id === localId && targetMsg.role === "assistant") {
          const updatedMessages = [...messages];
          updatedMessages[lastIdx] = {
            ...targetMsg,
            contentBlocks: [...contentBlocks],
            thinkingStages: [...thinkingStages],
            content: derivedContent,
            isStreaming,
          };
          return {
            ...s,
            messages: updatedMessages,
            isStreaming,
            updatedAt: Date.now(),
          };
        }

        // 安全带：若不变式被破坏（极端情况），回退到 findIndex 扫描
        const idx = messages.findIndex((m) => m.id === localId);
        if (idx === -1) return s;
        const updatedMessages = [...messages];
        updatedMessages[idx] = {
          ...updatedMessages[idx],
          contentBlocks: [...contentBlocks],
          thinkingStages: [...thinkingStages],
          content: derivedContent,
          isStreaming,
        };
        return {
          ...s,
          messages: updatedMessages,
          isStreaming,
          updatedAt: Date.now(),
        };
      }),
    }));

    // 流式过程中节流落库，刷新后可恢复半成品
    if (isStreaming) {
      scheduleThrottledPersist(get, sessionId);
    }
  },
  // ---- 流式控制 ----
  sendMessage: async (
    sessionId: string,
    content: string,
    options?: { reuseUser?: ChatMessage },
  ) => {
    const session = get().getSession(sessionId);
    if (!session) return;
    if (!content.trim()) return;

    const epoch = bumpStreamEpoch(sessionId);
    const localId = generateId("msg");
    const reuseUser = options?.reuseUser;
    const parentMessageId = reuseUser?.id ?? generateId("msg");

    // history 只用 active path（编辑重问：路径止于新 user 的 parent）
    const historyLeafId = reuseUser
      ? (reuseUser.parentId ?? null)
      : (session.activeLeafId ?? null);
    const history = buildChatHistory(
      historyLeafId
        ? getActivePath(session.messages, historyLeafId)
        : [],
    );

    const isFirstUser =
      !reuseUser &&
      session.messages.filter((m) => m.role === "user").length === 0;

    const userParentId = reuseUser
      ? (reuseUser.parentId ?? null)
      : (session.activeLeafId ?? null);

    const userMsg: ChatMessage = reuseUser ?? {
      id: parentMessageId,
      role: "user",
      content,
      createdAt: Date.now(),
      parentId: userParentId,
      siblingGroupId: parentMessageId,
      versionIndex: 0,
    };
    const assistantMsg: ChatMessage = {
      id: localId,
      role: "assistant",
      content: "",
      contentBlocks: [],
      thinkingStages: [],
      isStreaming: true,
      createdAt: Date.now(),
      parentId: parentMessageId,
      siblingGroupId: localId,
      versionIndex: 0,
    };

    set((state) => ({
      sessions: state.sessions.map((s) => {
        if (s.id !== sessionId) return s;
        const nextMessages = reuseUser
          ? [...s.messages, assistantMsg]
          : [...s.messages, userMsg, assistantMsg];
        return {
          ...s,
          messages: nextMessages,
          activeLeafId: localId,
          isStreaming: true,
          isPaused: false,
          streamFailed: false,
          pausedMessage: content,
          pausedAssistantId: localId,
          pausedParentMessageId: parentMessageId,
          updatedAt: Date.now(),
        };
      }),
    }));

    if (isFirstUser) {
      const title = content.trim().slice(0, 20) || "新对话";
      void get().renameSession(sessionId, title);
    }

    const MAX_RETRIES = 3;
    const RETRY_DELAYS = [1000, 2000, 4000];
    const contentBlocks: MessageContent[] = [];
    const thinkingStages: ThinkingStage[] = [];
    let lastFlushTime = 0;
    let pendingFlush = false;
    let sseEventCount = 0;
    const FLUSH_INTERVAL_MS = 33;

    const throttledFlush = () => {
      // 用户已 pause：不再把 isStreaming 刷回 true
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

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      if (attempt > 0) {
        // 不清空已展示内容：带 resumeFrom 续传
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId ? { ...s, isReconnecting: true } : s,
          ),
        }));
        await new Promise((r) => setTimeout(r, RETRY_DELAYS[attempt - 1]));
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId ? { ...s, isReconnecting: false } : s,
          ),
        }));
      }

      const controller = new AbortController();
      abortControllers.set(sessionId, controller);
      const resumeFrom = attempt > 0 ? sseEventCount : 0;
      const assistantPrefix =
        attempt > 0 ? contentBlocksToPlainText(contentBlocks) : undefined;
      const skillsPrompt =
        composeSkillPrompt(
          get().getSession(sessionId)?.selectedSkillIds,
        ) || undefined;

      try {
        const response = await fetch(`${API_BASE}/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: content,
            sessionId,
            history: attempt === 0 ? history : undefined,
            resumeFrom: resumeFrom > 0 ? resumeFrom : undefined,
            messageId: localId,
            parentMessageId,
            assistantPrefix: assistantPrefix || undefined,
            skillsPrompt,
          }),
          signal: controller.signal,
        });

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const blockIdMap = rebuildBlockIdMap(contentBlocks);
        const result = await consumeChatSSE({
          response,
          contentBlocks,
          thinkingStages,
          blockIdMap,
          generateId,
          initialEventCount: sseEventCount,
          onEventConsumed: (n) => {
            sseEventCount = n;
            streamEventCounts.set(sessionId, n);
          },
          onUpdate: throttledFlush,
        });

        sseEventCount = result.eventCount;
        streamEventCounts.set(sessionId, sseEventCount);

        if (pendingFlush) {
          get().flushMessages(
            sessionId,
            localId,
            contentBlocks,
            thinkingStages,
            true,
          );
        }

        // stop_stream 优雅收尾：保持暂停，不重试
        if (result.incomplete) {
          resumeEventCounts.set(sessionId, sseEventCount);
          set((state) => ({
            sessions: state.sessions.map((s) =>
              s.id === sessionId
                ? {
                    ...s,
                    isPaused: true,
                    isStreaming: false,
                    streamFailed: false,
                    pausedMessage: content,
                    pausedAssistantId: localId,
                    pausedParentMessageId: parentMessageId,
                    resumeEventCount: sseEventCount,
                  }
                : s,
            ),
          }));
          break;
        }
        if (result.aborted) break;

        // 后端挂掉 / 连接被掐：未收到 done
        if (result.prematureEnd) {
          if (attempt < MAX_RETRIES) continue;
          resumeEventCounts.set(sessionId, sseEventCount);
          set((state) => ({
            sessions: state.sessions.map((s) =>
              s.id === sessionId
                ? {
                    ...s,
                    streamFailed: true,
                    isPaused: true,
                    isStreaming: false,
                    pausedMessage: content,
                    pausedAssistantId: localId,
                    pausedParentMessageId: parentMessageId,
                    resumeEventCount: sseEventCount,
                  }
                : s,
            ),
          }));
          break;
        }
        break;
      } catch (err: any) {
        if (err?.name === "AbortError") break;
        if (attempt === MAX_RETRIES) {
          const errMsg = err instanceof Error ? err.message : String(err);
          contentBlocks.push({
            type: "text",
            text: `\n\n❌ 重连失败（已尝试 ${MAX_RETRIES + 1} 次）：${errMsg}`,
          });
          set((state) => ({
            sessions: state.sessions.map((s) =>
              s.id === sessionId
                ? {
                    ...s,
                    streamFailed: true,
                    isPaused: true,
                    pausedMessage: content,
                    pausedAssistantId: localId,
                    pausedParentMessageId: parentMessageId,
                    resumeEventCount: sseEventCount,
                  }
                : s,
            ),
          }));
          resumeEventCounts.set(sessionId, sseEventCount);
        }
      } finally {
        abortControllers.delete(sessionId);
      }
    }

    // 若用户已点继续（epoch 已变），勿踩踏 resume 状态
    if (getStreamEpoch(sessionId) !== epoch) return;

    const stillExists = get().getSession(sessionId);
    if (stillExists) {
      const failed = stillExists.streamFailed;
      const paused = stillExists.isPaused;
      get().flushMessages(
        sessionId,
        localId,
        contentBlocks,
        thinkingStages,
        false,
      );
      get().persistMessages(sessionId);
      lastPersistAt.delete(sessionId);

      if (!failed && !paused) {
        updatePauseStateAPI(sessionId, {
          isPaused: false,
          pausedMessage: null,
          resumeEventCount: null,
        }).catch(() => {});
      } else if (failed || paused) {
        updatePauseStateAPI(sessionId, {
          isPaused: true,
          pausedMessage: content,
          resumeEventCount: streamEventCounts.get(sessionId) ?? sseEventCount,
        }).catch(() => {});
      }
    }
  },

  pauseStreaming: async (sessionId: string) => {
    const session = get().getSession(sessionId);
    const path = session
      ? getActivePath(session.messages, session.activeLeafId)
      : [];
    const userMsg = path.length
      ? getCurrentRoundUserMessage(path)
      : undefined;
    const lastAssistant = [...path]
      .reverse()
      .find((m) => m.role === "assistant");
    const messageId = session?.pausedAssistantId || lastAssistant?.id;
    const pausedMessage = userMsg?.content;
    const count = streamEventCounts.get(sessionId) || 0;
    resumeEventCounts.set(sessionId, count);

    // 本地立刻进入暂停态，并清掉 assistant 的 isStreaming
    set((state) => ({
      sessions: state.sessions.map((s) => {
        if (s.id !== sessionId) return s;
        const messages = s.messages.map((m) =>
          messageId && m.id === messageId ? { ...m, isStreaming: false } : m,
        );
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
      }),
    }));

    // 服务端优雅停流：不 abort 聊天 SSE
    if (messageId) {
      try {
        const result = await stopStreamAPI(sessionId, messageId);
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
      } catch (err) {
        console.error("[store] stop_stream 失败:", err);
      }
    }
    // 立刻落库半成品，避免刷新/重试时 DB 只有 user、找不到 assistant
    void get().persistMessages(sessionId);
  },

  resumeStreaming: async (sessionId: string) => {
    const session = get().getSession(sessionId);
    if (!session || (!session.isPaused && !session.streamFailed)) {
      console.warn("[store] resumeStreaming: 会话不可续写", sessionId);
      return;
    }

    // 消息未加载时先拉历史，再续写
    if (session.messages.length === 0) {
      await get().loadMessages(sessionId);
    }
    const fresh = get().getSession(sessionId);
    if (!fresh) return;

    // 不要死盯 messages.at(-1)：末尾可能是 user；用 pausedAssistantId / 最近 assistant
    const assistantMsg =
      (fresh.pausedAssistantId
        ? fresh.messages.find((m) => m.id === fresh.pausedAssistantId)
        : undefined) ||
      [...fresh.messages].reverse().find((m) => m.role === "assistant");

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

    const localId = assistantMsg.id;
    const path = getActivePath(fresh.messages, fresh.activeLeafId || localId);
    const parentMessageId =
      fresh.pausedParentMessageId ||
      getCurrentRoundUserMessage(path)?.id;
    const message =
      fresh.pausedMessage ||
      getCurrentRoundUserMessage(path)?.content;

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

    const epoch = bumpStreamEpoch(sessionId);
    const contentBlocks: MessageContent[] = assistantMsg.contentBlocks
      ? [...assistantMsg.contentBlocks]
      : [];
    const thinkingStages = assistantMsg.thinkingStages
      ? [...assistantMsg.thinkingStages]
      : [];
    const resumeFrom =
      resumeEventCounts.get(sessionId) || fresh.resumeEventCount || 0;
    resumeEventCounts.delete(sessionId);
    streamEventCounts.set(sessionId, resumeFrom);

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
    updatePauseStateAPI(sessionId, {
      isPaused: false,
      pausedMessage: null,
      resumeEventCount: null,
    }).catch((err) => console.error("[store] 清除暂停状态失败:", err));

    const controller = new AbortController();
    abortControllers.set(sessionId, controller);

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

    const blockIdMap = rebuildBlockIdMap(contentBlocks);
    const assistantPrefix = contentBlocksToPlainText(contentBlocks);
    // continue 的 history：当前路径上去掉本轮 assistant
    const history = buildChatHistory(
      getActivePath(fresh.messages, fresh.activeLeafId || localId).filter(
        (m) => m.id !== localId,
      ),
    );

    const skillsPrompt =
      composeSkillPrompt(fresh.selectedSkillIds) || undefined;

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
          skillsPrompt,
        }),
        signal: controller.signal,
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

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

      if (pendingFlush) {
        get().flushMessages(
          sessionId,
          localId,
          contentBlocks,
          thinkingStages,
          true,
        );
      }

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
    } finally {
      abortControllers.delete(sessionId);
      if (getStreamEpoch(sessionId) !== epoch) {
        streamEventCounts.delete(sessionId);
        return;
      }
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

  editAndResend: async (
    sessionId: string,
    messageId: string,
    newContent: string,
  ) => {
    const content = newContent.trim();
    if (!content) return;

    const session = get().getSession(sessionId);
    if (!session) return;

    const edited = session.messages.find(
      (m) => m.id === messageId && m.role === "user",
    );
    if (!edited) return;

    // 停掉进行中的流，抬高 epoch，防止旧 finally 踩踏新分支
    const ctrl = abortControllers.get(sessionId);
    if (ctrl) {
      ctrl.abort();
      abortControllers.delete(sessionId);
    }
    streamEventCounts.delete(sessionId);
    resumeEventCounts.delete(sessionId);
    lastPersistAt.delete(sessionId);
    bumpStreamEpoch(sessionId);

    const siblingGroupId = edited.siblingGroupId || edited.id;
    const versionIndex = nextVersionIndex(
      session.messages,
      siblingGroupId,
      "user",
    );
    const user2Id = generateId("msg");
    const user2: ChatMessage = {
      id: user2Id,
      role: "user",
      content,
      createdAt: Date.now(),
      parentId: edited.parentId ?? null,
      siblingGroupId,
      versionIndex,
    };

    set((state) => ({
      sessions: state.sessions.map((s) => {
        if (s.id !== sessionId) return s;
        return {
          ...s,
          messages: [...s.messages, user2],
          activeLeafId: user2Id,
          isStreaming: false,
          isPaused: false,
          streamFailed: false,
          pausedMessage: undefined,
          pausedAssistantId: undefined,
          pausedParentMessageId: undefined,
          resumeEventCount: undefined,
          updatedAt: Date.now(),
        };
      }),
    }));

    await get().persistMessages(sessionId);
    updatePauseStateAPI(sessionId, {
      isPaused: false,
      pausedMessage: null,
      resumeEventCount: null,
    }).catch((err) => console.error("[store] 清除暂停状态失败:", err));

    // 复用 sendMessage：只追加 assistant，旧 user 与旁支全部保留
    await get().sendMessage(sessionId, content, { reuseUser: user2 });
  },

  switchMessageVersion: async (
    sessionId: string,
    siblingGroupId: string,
    versionIndex: number,
  ) => {
    const session = get().getSession(sessionId);
    if (!session || session.isStreaming) return;

    const target = session.messages.find(
      (m) =>
        m.role === "user" &&
        (m.siblingGroupId || m.id) === siblingGroupId &&
        (m.versionIndex ?? 0) === versionIndex,
    );
    if (!target) return;

    const leafId = leafForUserVersion(session.messages, target.id);
    set((state) => ({
      sessions: state.sessions.map((s) =>
        s.id === sessionId
          ? { ...s, activeLeafId: leafId, updatedAt: Date.now() }
          : s,
      ),
    }));

    try {
      await updateActiveLeafAPI(sessionId, leafId);
    } catch (err) {
      console.error("[store] 切换版本落库失败:", err);
      // 仍尝试全量 persist 带上 activeLeafId
      void get().persistMessages(sessionId);
    }
  },

  stopStreaming: (sessionId: string) => {
    const ctrl = abortControllers.get(sessionId);
    if (ctrl) {
      ctrl.abort();
      abortControllers.delete(sessionId);
    }
    streamEventCounts.delete(sessionId);
    resumeEventCounts.delete(sessionId);
    lastPersistAt.delete(sessionId);
    set((state) => ({
      sessions: state.sessions.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              isStreaming: false,
              isPaused: false,
              streamFailed: false,
              pausedMessage: undefined,
              pausedAssistantId: undefined,
              pausedParentMessageId: undefined,
              resumeEventCount: undefined,
            }
          : s,
      ),
    }));
    get().persistMessages(sessionId);
    updatePauseStateAPI(sessionId, {
      isPaused: false,
      pausedMessage: null,
      resumeEventCount: null,
    }).catch((err) => console.error("[store] 清除暂停状态失败:", err));
  },

  stopAllStreaming: () => {
    abortControllers.forEach((ctrl) => ctrl.abort());
    abortControllers.clear();
    set((state) => ({
      sessions: state.sessions.map((s) => ({
        ...s,
        isStreaming: false,
        streamFailed: false,
      })),
    }));
  },
})));
