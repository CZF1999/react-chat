import React, { useState, useEffect, useCallback } from "react";
import type { ChatMessage, MessageContent, TextContent, TableContent, ChartContent } from "@/types/chat";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { ThinkingProcess } from "./ThinkingProcess";
import { DataTableRenderer } from "./DataTableRenderer";
import { DataChartRenderer } from "./DataChartRenderer";

/** @interview Q3 | props 只读渲染单条消息；会话 state 在 useChatStore · react-interview-prep.md */
interface ChatMessageItemProps {
  message: ChatMessage;
  /** 该消息是否为最后一条（用于显示继续按钮） */
  isLast?: boolean;
  /** 会话是否被暂停 */
  isPaused?: boolean;
  /** 流式最终失败，可重试 */
  streamFailed?: boolean;
  /** 会话是否正在流式（流式中不显示继续） */
  isStreaming?: boolean;
  /** 点击继续 / 重试的回调 */
  onResume?: () => void;
  /** 是否允许编辑本条用户消息并重发 */
  canEdit?: boolean;
  /** 确认编辑后：同轮新兄弟版本并重新提问 */
  onEditResend?: (messageId: string, content: string) => void;
  /** 当前版本（1-based 展示用 versionIndex+1） */
  versionIndex?: number;
  /** 同组版本总数；>1 时显示切换器 */
  versionCount?: number;
  /** 切换到 siblingGroup 内某一 versionIndex（0-based） */
  onSwitchVersion?: (siblingGroupId: string, versionIndex: number) => void;
}

/**
 * 渲染单个内容块
 */
const ContentBlockRenderer: React.FC<{ block: MessageContent; isLoading?: boolean }> = ({
  block,
  isLoading,
}) => {
  switch (block.type) {
    case "text":
      return (
        <MarkdownRenderer
          content={(block as TextContent).text}
          isStreaming={isLoading}
        />
      );

    case "table":
      return (
        <DataTableRenderer
          data={block as TableContent}
          isLoading={isLoading}
        />
      );

    case "chart":
      return (
        <DataChartRenderer
          data={block as ChartContent}
          isLoading={isLoading}
        />
      );

    default:
      return null;
  }
};

/** @interview Q10 | memo 跳过无意义重渲；父频繁更新时配合稳定 props · react-interview-prep.md */
/** @interview Q24 | 贵渲染子组件 + props 多数不变 → React.memo · react-interview-prep.md */
export const ChatMessageItem: React.FC<ChatMessageItemProps> = React.memo(
  ({
    message,
    isLast,
    isPaused,
    streamFailed,
    isStreaming,
    onResume,
    canEdit,
    onEditResend,
    versionIndex = 0,
    versionCount = 1,
    onSwitchVersion,
  }) => {
    const isUser = message.role === "user";
    const hasContentBlocks =
      message.contentBlocks && message.contentBlocks.length > 0;
    const hasThinking =
      message.thinkingStages && message.thinkingStages.length > 0;
    const showContinue =
      isLast &&
      !isStreaming &&
      !message.isStreaming &&
      (isPaused || streamFailed);

    const [isEditing, setIsEditing] = useState(false);
    const [draft, setDraft] = useState(message.content);

    useEffect(() => {
      if (!isEditing) setDraft(message.content);
    }, [message.content, isEditing]);

    useEffect(() => {
      if (!canEdit && isEditing) setIsEditing(false);
    }, [canEdit, isEditing]);

    const handleStartEdit = useCallback(() => {
      if (!canEdit || !onEditResend) return;
      setDraft(message.content);
      setIsEditing(true);
    }, [canEdit, onEditResend, message.content]);

    const handleCancelEdit = useCallback(() => {
      setDraft(message.content);
      setIsEditing(false);
    }, [message.content]);

    const handleConfirmEdit = useCallback(() => {
      const next = draft.trim();
      if (!next || !onEditResend) return;
      setIsEditing(false);
      onEditResend(message.id, next);
    }, [draft, onEditResend, message.id]);

    const siblingGroupId = message.siblingGroupId || message.id;
    const showVersionSwitcher =
      isUser && versionCount > 1 && !!onSwitchVersion && !isEditing;

    const handlePrevVersion = useCallback(() => {
      if (!onSwitchVersion || versionIndex <= 0) return;
      onSwitchVersion(siblingGroupId, versionIndex - 1);
    }, [onSwitchVersion, siblingGroupId, versionIndex]);

    const handleNextVersion = useCallback(() => {
      if (!onSwitchVersion || versionIndex >= versionCount - 1) return;
      onSwitchVersion(siblingGroupId, versionIndex + 1);
    }, [onSwitchVersion, siblingGroupId, versionIndex, versionCount]);

    return (
      <div
        className={`chat-msg ${isUser ? "chat-msg--user" : "chat-msg--assistant"}`}
      >
        <div
          className={`chat-msg__col ${isUser ? "chat-msg__col--user" : "chat-msg__col--assistant"}`}
        >
          <div
            className={`chat-msg__bubble ${isUser ? "chat-msg__bubble--user" : "chat-msg__bubble--assistant"}`}
          >
            {/* 用户消息：纯文本 / 内联编辑 */}
            {isUser && (
              <>
                {isEditing ? (
                  <div className="chat-msg__edit">
                    <textarea
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      rows={Math.min(8, Math.max(2, draft.split("\n").length))}
                      className="chat-msg__textarea"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          e.preventDefault();
                          handleCancelEdit();
                        }
                        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                          e.preventDefault();
                          handleConfirmEdit();
                        }
                      }}
                    />
                    <div className="chat-msg__edit-actions">
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        className="chat-msg__btn chat-msg__btn--ghost"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmEdit}
                        disabled={!draft.trim()}
                        className="chat-msg__btn chat-msg__btn--primary"
                      >
                        发送
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="chat-msg__text">{message.content}</p>
                )}
              </>
            )}

            {/* AI 消息：结构化内容 */}
            {!isUser && (
              <>
                {hasThinking && (
                  <ThinkingProcess
                    stages={message.thinkingStages!}
                    isStreaming={message.isStreaming}
                  />
                )}

                {hasContentBlocks ? (
                  <div className="chat-content-blocks">
                    {message.contentBlocks!.map((block, index) => (
                      <ContentBlockRenderer
                        key={`${block.type}_${index}`}
                        block={block}
                        isLoading={message.isStreaming}
                      />
                    ))}
                  </div>
                ) : (
                  <MarkdownRenderer
                    content={message.content}
                    isStreaming={message.isStreaming}
                  />
                )}

                {showContinue && (
                  <div className="chat-msg__continue">
                    <button
                      type="button"
                      onClick={onResume}
                      className="chat-msg__continue-btn"
                    >
                      {streamFailed ? "↻ 重试本轮" : "▶ 继续生成"}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* 用户气泡下方：编辑 + 版本切换（默认可见） */}
          {isUser && !isEditing && (canEdit || showVersionSwitcher) && (
            <div className="chat-msg__toolbar">
              {canEdit && onEditResend && (
                <button
                  type="button"
                  onClick={handleStartEdit}
                  className="chat-msg__tool-btn"
                  aria-label="编辑并重新提问"
                >
                  编辑
                </button>
              )}
              {showVersionSwitcher && (
                <div className="chat-msg__version">
                  <button
                    type="button"
                    onClick={handlePrevVersion}
                    disabled={versionIndex <= 0 || !!isStreaming}
                    className="chat-msg__tool-btn"
                    aria-label="上一版本"
                  >
                    ‹
                  </button>
                  <span className="chat-msg__version-label">
                    {versionIndex + 1} / {versionCount}
                  </span>
                  <button
                    type="button"
                    onClick={handleNextVersion}
                    disabled={versionIndex >= versionCount - 1 || !!isStreaming}
                    className="chat-msg__tool-btn"
                    aria-label="下一版本"
                  >
                    ›
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  },
  (prev, next) => {
    if (prev.isLast !== next.isLast) return false;
    if (prev.isPaused !== next.isPaused) return false;
    if (prev.streamFailed !== next.streamFailed) return false;
    if (prev.isStreaming !== next.isStreaming) return false;
    if (prev.canEdit !== next.canEdit) return false;
    if (prev.onEditResend !== next.onEditResend) return false;
    if (prev.onResume !== next.onResume) return false;
    if (prev.versionIndex !== next.versionIndex) return false;
    if (prev.versionCount !== next.versionCount) return false;
    if (prev.onSwitchVersion !== next.onSwitchVersion) return false;

    const prevMsg = prev.message;
    const nextMsg = next.message;

    if (prevMsg.id !== nextMsg.id) return false;
    if (prevMsg.content !== nextMsg.content) return false;
    if (prevMsg.isStreaming !== nextMsg.isStreaming) return false;
    if (prevMsg.siblingGroupId !== nextMsg.siblingGroupId) return false;
    if (prevMsg.versionIndex !== nextMsg.versionIndex) return false;
    if (prevMsg.thinkingStages?.length !== nextMsg.thinkingStages?.length)
      return false;
    if (prevMsg.contentBlocks?.length !== nextMsg.contentBlocks?.length)
      return false;

    const prevBlocks = prevMsg.contentBlocks;
    const nextBlocks = nextMsg.contentBlocks;
    if (prevBlocks && nextBlocks) {
      for (let i = 0; i < prevBlocks.length; i++) {
        const pb = prevBlocks[i];
        const nb = nextBlocks[i];
        if (pb.type !== nb.type) return false;
        if (pb.type === "table") {
          const pt = pb as TableContent;
          const nt = nb as TableContent;
          if (pt.data?.length !== nt.data?.length) return false;
        }
        if (pb.type === "chart") {
          const pc = pb as ChartContent;
          const nc = nb as ChartContent;
          const psLen = (pc.config?.series as any[])?.length ?? 0;
          const nsLen = (nc.config?.series as any[])?.length ?? 0;
          if (psLen !== nsLen) return false;
        }
      }
    }

    return true;
  },
);
