import React, { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { Virtuoso, type VirtuosoHandle } from "react-virtuoso";
import { useShallow } from "zustand/react/shallow";
import { useChatStore } from "@/store/useChatStore";
import { ChatMessageItem } from "@/components/Chat/ChatMessageItem";
import { ScrollToBottomButton } from "@/components/Chat/ScrollToBottomButton";
import SkillSelector from "@/components/Chat/SkillSelector";
import type { ChatMessage } from "@/types/chat";
import {
  getActivePath,
  linkLinearParents,
  listSiblings,
  resolveActiveLeafId,
} from "@/utils/chatBranch";

/** 教育向快捷意图：对齐 JD「推荐 / 生成类交互」 */
const QUICK_ACTIONS: { label: string; prompt: string }[] = [
  {
    label: "演示流程图",
    prompt: "请用 mermaid 画出 ChatPanel 到 useChatStore 的架构图",
  },
  {
    label: "讲解这道错题",
    prompt:
      "我有一道题做错了，请先帮我定位可能的知识漏洞，再分步骤讲解思路（先不要直接给出完整最终答案，引导我思考）。题目是：",
  },
  {
    label: "推荐 3 道同类练习",
    prompt:
      "请根据初中常见考点，推荐 3 道同类练习题（由易到难），每题给出考查点和简要解答提示，不要只堆题目。主题：",
  },
  {
    label: "改成学生能懂的讲解",
    prompt:
      "请把下面这段内容改写成初中生也能听懂的讲解：用生活化例子、分步骤，并在最后给出 1 个小练习巩固。原文：",
  },
];

const MAX_INPUT_LENGTH = 8000;

interface ChatPanelProps {
  sendDisabled?: boolean;
  rateLimitHint?: string;
}

/** @interview Q10 | useShallow 缩小 Zustand 订阅切片，减少无关重渲 · react-interview-prep.md */
/** @interview Q19 | 贵计算/稳定回调用 useMemo/useCallback；别每个函数都包 · react-interview-prep.md */
const ChatPanel: React.FC<ChatPanelProps> = ({
  sendDisabled = false,
  rateLimitHint,
}) => {
  const { activeSessionId, session } = useChatStore(
    useShallow((s) => ({
      activeSessionId: s.activeSessionId,
      session: s.sessions.find((sess) => sess.id === s.activeSessionId),
    })),
  );
  const sendMessage = useChatStore((s) => s.sendMessage);
  const editAndResend = useChatStore((s) => s.editAndResend);
  const switchMessageVersion = useChatStore((s) => s.switchMessageVersion);
  const setSessionSkills = useChatStore((s) => s.setSessionSkills);
  const stopStreaming = useChatStore((s) => s.stopStreaming);
  const pauseStreaming = useChatStore((s) => s.pauseStreaming);
  const resumeStreaming = useChatStore((s) => s.resumeStreaming);
  const setDraftInput = useChatStore((s) => s.setDraftInput);
  const isLoadingMessages = useChatStore((s) => s.isLoadingMessages);
  const loadMoreMessages = useChatStore((s) => s.loadMoreMessages);

  const [atBottom, setAtBottom] = useState(true);
  const [firstItemIndex, setFirstItemIndex] = useState(0);
  /** @interview Q18 | useRef 拿 DOM/可变盒（virtuoso）；改 current 不触发渲染 · react-interview-prep.md */
  const virtuosoRef = useRef<VirtuosoHandle>(null);

  const allMessages = session?.messages ?? [];
  const messages = useMemo(() => {
    const bag = linkLinearParents(allMessages);
    const leaf = resolveActiveLeafId(bag, session?.activeLeafId);
    return getActivePath(bag, leaf);
  }, [allMessages, session?.activeLeafId]);
  const isStreaming = session?.isStreaming ?? false;
  const inputValue = session?.draftInput ?? "";

  // 切换会话时滚动到底部
  useEffect(() => {
    if (activeSessionId) {
      setFirstItemIndex(0);
      setTimeout(() => {
        virtuosoRef.current?.scrollToIndex({
          index: "LAST",
          behavior: "smooth",
        });
      }, 50);
    }
  }, [activeSessionId]);

  const scrollToBottom = useCallback(() => {
    virtuosoRef.current?.scrollToIndex({
      index: "LAST",
      behavior: "smooth",
    });
  }, []);

  const handleLoadMore = useCallback(async () => {
    if (!activeSessionId) return;
    const addedCount = await loadMoreMessages(activeSessionId);
    if (addedCount > 0) {
      setFirstItemIndex((prev) => prev - addedCount);
    }
  }, [activeSessionId, loadMoreMessages]);

  const handleSend = useCallback(() => {
    if (
      !activeSessionId ||
      !inputValue.trim() ||
      isStreaming ||
      sendDisabled
    ) {
      return;
    }
    sendMessage(activeSessionId, inputValue.slice(0, MAX_INPUT_LENGTH));
    setDraftInput(activeSessionId, "");
  }, [
    activeSessionId,
    inputValue,
    isStreaming,
    sendDisabled,
    sendMessage,
    setDraftInput,
  ]);

  /** 快捷入口：填入预设 Prompt，方便学生/老师改完再发或直接发送 */
  const handleQuickAction = useCallback(
    (prompt: string) => {
      if (!activeSessionId || isStreaming) return;
      setDraftInput(activeSessionId, prompt);
    },
    [activeSessionId, isStreaming, setDraftInput],
  );

  const handleStop = useCallback(() => {
    if (activeSessionId) {
      stopStreaming(activeSessionId);
    }
  }, [activeSessionId, stopStreaming]);

  const handlePause = useCallback(() => {
    if (activeSessionId) {
      void pauseStreaming(activeSessionId);
    }
  }, [activeSessionId, pauseStreaming]);

  const handleResume = useCallback(() => {
    if (!activeSessionId) return;
    void resumeStreaming(activeSessionId).catch((err) => {
      console.error("[ChatPanel] resumeStreaming 失败:", err);
    });
  }, [activeSessionId, resumeStreaming]);

  const handleEditResend = useCallback(
    (messageId: string, content: string) => {
      if (!activeSessionId || isStreaming) return;
      void editAndResend(activeSessionId, messageId, content).catch((err) => {
        console.error("[ChatPanel] editAndResend 失败:", err);
      });
    },
    [activeSessionId, isStreaming, editAndResend],
  );

  const handleSwitchVersion = useCallback(
    (siblingGroupId: string, versionIndex: number) => {
      if (!activeSessionId || isStreaming) return;
      void switchMessageVersion(
        activeSessionId,
        siblingGroupId,
        versionIndex,
      ).catch((err) => {
        console.error("[ChatPanel] switchMessageVersion 失败:", err);
      });
    },
    [activeSessionId, isStreaming, switchMessageVersion],
  );

  const handleSkillsChange = useCallback(
    (ids: string[]) => {
      if (!activeSessionId) return;
      setSessionSkills(activeSessionId, ids);
    },
    [activeSessionId, setSessionSkills],
  );

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      handleSend();
    },
    [handleSend],
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (activeSessionId) {
        setDraftInput(
          activeSessionId,
          e.target.value.slice(0, MAX_INPUT_LENGTH),
        );
      }
    },
    [activeSessionId, setDraftInput],
  );

  const inputDisabled =
    isStreaming ||
    !!session?.isPaused ||
    !!session?.streamFailed ||
    sendDisabled;

  // 无活跃会话
  if (!activeSessionId) {
    return (
      <div className="sbsjjc-chat__main">
        <div className="sbsjjc-chat__empty">
          <p>👋 选择一个会话或创建新会话开始对话</p>
          <p className="sbsjjc-chat__empty-hint">
            面向学习场景：错题讲解 · 同类练习 · 通俗改写
          </p>
          <p className="sbsjjc-chat__empty-hint">
            也支持 Markdown · 表格 · 图表 · 流程图
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="sbsjjc-chat__main">
      {/* 顶部标题栏 */}
      <div className="sbsjjc-chat__header">
        <h2>{session?.title || "AI 对话"}</h2>
        <span style={{ fontSize: 11, color: "#999" }}>
          {messages.length} 条消息
          {session?.streamFailed
            ? " · 生成中断可重试"
            : session?.isPaused
              ? " · 已暂停"
              : session?.isReconnecting
                ? " · 重连中..."
                : isStreaming && " · 接收中..."}
        </span>
      </div>

      {/* 消息列表 */}
      <div className="sbsjjc-chat__body" style={{ position: "relative" }}>
        {isLoadingMessages ? (
          <div className="sbsjjc-chat__empty">
            <p>⏳ 加载历史消息中...</p>
          </div>
        ) : messages.length === 0 ? ( // @interview Q7 | 空态分支：无消息时的条件渲染
          <div className="sbsjjc-chat__empty">
            <p>👋 从学习意图开始，或直接输入问题</p>
            <p className="sbsjjc-chat__empty-hint">
              推荐：错题讲解 · 同类练习 · 通俗改写（点下方填入 Prompt，改完再发送）
            </p>
            <div className="sbsjjc-chat__quick-actions">
              {QUICK_ACTIONS.map((action) => (
                <button
                  key={action.label}
                  type="button"
                  className="sbsjjc-chat__quick-btn"
                  disabled={isStreaming}
                  onClick={() => handleQuickAction(action.prompt)}
                >
                  {action.label}
                </button>
              ))}
            </div>
            <p className="sbsjjc-chat__empty-hint" style={{ marginTop: 12 }}>
              技术演示：发送 <b>分析销售数据</b> 或 <b>mermaid</b>
            </p>
          </div>
        ) : (
          {/* @interview Q38 | 虚拟列表：只渲可视区；followOutput 贴底跟随 · react-interview-prep.md */}
          <Virtuoso
            key={activeSessionId}
            ref={virtuosoRef}
            data={messages}
            firstItemIndex={firstItemIndex}
            followOutput={atBottom ? "smooth" : false} // @interview Q38 | 是否贴底跟随
            atBottomStateChange={setAtBottom}
            computeItemKey={(_index, msg: ChatMessage) => msg.id}
            itemContent={(_index, msg) => {
              const siblings =
                msg.role === "user" ? listSiblings(allMessages, msg) : [];
              return (
                <ChatMessageItem
                  message={msg}
                  isLast={msg.id === messages[messages.length - 1]?.id}
                  isPaused={session?.isPaused}
                  streamFailed={session?.streamFailed}
                  isStreaming={session?.isStreaming}
                  onResume={handleResume}
                  canEdit={!isStreaming && msg.role === "user"}
                  onEditResend={handleEditResend}
                  versionIndex={msg.versionIndex ?? 0}
                  versionCount={siblings.length || 1}
                  onSwitchVersion={handleSwitchVersion}
                />
              );
            }}
            increaseViewportBy={{ top: 400, bottom: 400 }}
            style={{ height: "100%" }}
            components={{
              Header: () =>
                session?.hasMoreOlder ? (
                  <div style={{ textAlign: "center", padding: "10px 0" }}>
                    <button
                      className="sbsjjc-chat__load-older-btn"
                      onClick={handleLoadMore}
                      disabled={session?.isLoadingOlder}
                      style={{
                        background: "none",
                        border: "1px solid #d9d9d9",
                        borderRadius: 6,
                        padding: "4px 16px",
                        cursor: session?.isLoadingOlder ? "not-allowed" : "pointer",
                        opacity: session?.isLoadingOlder ? 0.5 : 1,
                      }}
                    >
                      {session?.isLoadingOlder ? "加载中..." : "加载更早的消息"}
                    </button>
                  </div>
                ) : null,
            }}
          />
        )}
        {!atBottom && messages.length > 0 && !isLoadingMessages && (
          <ScrollToBottomButton onClick={scrollToBottom} />
        )}
      </div>

      {/* 底部输入区域 */}
      <form className="sbsjjc-chat__footer" onSubmit={handleSubmit}>
        <SkillSelector
          selectedIds={session?.selectedSkillIds ?? []}
          onChange={handleSkillsChange}
          disabled={isStreaming}
        />
        <div className="sbsjjc-chat__input-wrapper">
          <input
            type="text"
            className="sbsjjc-chat__input"
            placeholder={
              rateLimitHint ||
              "输入消息... 试试分析销售数据 (Enter 发送)"
            }
            maxLength={MAX_INPUT_LENGTH}
            disabled={inputDisabled}
            autoComplete="off"
            value={inputValue}
            onChange={handleInputChange}
          />
          {session?.isPaused || session?.streamFailed ? (
            <button
              type="button"
              className="sbsjjc-chat__send-btn"
              onClick={handleResume}
              disabled={sendDisabled}
            >
              {session?.streamFailed ? "重试本轮" : "继续生成"}
            </button>
          ) : isStreaming ? (
            <>
              <button
                type="button"
                className="sbsjjc-chat__send-btn"
                onClick={handlePause}
              >
                暂停
              </button>
              <button
                type="button"
                className="sbsjjc-chat__stop-btn"
                onClick={handleStop}
              >
                停止
              </button>
            </>
          ) : (
            <button
              type="submit"
              className="sbsjjc-chat__send-btn"
              disabled={sendDisabled || !inputValue.trim()}
            >
              发送
            </button>
          )}
        </div>
        {inputValue.length > MAX_INPUT_LENGTH * 0.9 && (
          <div className="sbsjjc-chat__input-count">
            {inputValue.length}/{MAX_INPUT_LENGTH}
          </div>
        )}
      </form>
    </div>
  );
};

export default ChatPanel;
