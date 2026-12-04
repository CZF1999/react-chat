import React, { useEffect, useRef, useState, useCallback } from "react";
import { message as antdMessage } from "antd";
import { useNavigate } from "react-router-dom";
import { useChatStore } from "@/store/useChatStore";
import {
  getChatToken,
  setChatAuthHandlers,
} from "@/api/chatFetch";
import SessionSidebar from "@/components/Chat/SessionSidebar";
import ChatPanel from "@/components/Chat/ChatPanel";
import "./index.css";

const Sbsjjc: React.FC = () => {
  const sessions = useChatStore((s) => s.sessions);
  const initStore = useChatStore((s) => s.initStore);
  const stopAllStreaming = useChatStore((s) => s.stopAllStreaming);
  const anyStreaming = useChatStore((s) =>
    s.sessions.some((sess) => sess.isStreaming),
  );
  const initializedRef = useRef(false);
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [rateLimitedUntil, setRateLimitedUntil] = useState<number | null>(null);
  const [rateLimitMsg, setRateLimitMsg] = useState("");

  const token = getChatToken();

  useEffect(() => {
    setChatAuthHandlers({
      onUnauthorized: () => {
        stopAllStreaming();
        antdMessage.warning("登录已过期，请重新登录");
      },
      onForbidden: (msg) => {
        antdMessage.error(msg);
        void initStore();
      },
      onRateLimited: (retryAfter, msg) => {
        setRateLimitMsg(msg);
        setRateLimitedUntil(Date.now() + retryAfter * 1000);
        antdMessage.warning(msg);
      },
    });
  }, [initStore, stopAllStreaming]);

  useEffect(() => {
    if (!rateLimitedUntil) return;
    const t = window.setInterval(() => {
      if (Date.now() >= rateLimitedUntil) {
        setRateLimitedUntil(null);
        setRateLimitMsg("");
      }
    }, 500);
    return () => clearInterval(t);
  }, [rateLimitedUntil]);

  useEffect(() => {
    if (!token) {
      navigate("/login", { replace: true });
      return;
    }
    if (initializedRef.current) return;
    initializedRef.current = true;
    if (sessions.length === 0) {
      void initStore();
    }
  }, [token, sessions.length, initStore, navigate]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!anyStreaming) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [anyStreaming]);

  const handleLogout = useCallback(() => {
    if (anyStreaming) {
      const ok = window.confirm("仍有对话在生成，确定退出登录？");
      if (!ok) return;
      stopAllStreaming();
    }
    localStorage.removeItem("token");
    navigate("/login", { replace: true });
  }, [anyStreaming, navigate, stopAllStreaming]);

  const rateLimitSecondsLeft = rateLimitedUntil
    ? Math.max(0, Math.ceil((rateLimitedUntil - Date.now()) / 1000))
    : 0;

  if (!token) {
    return (
      <div className="sbsjjc-chat sbsjjc-chat--center">
        <p>正在跳转登录…</p>
      </div>
    );
  }

  return (
    <div className={`sbsjjc-chat ${sidebarOpen ? "sbsjjc-chat--sidebar-open" : ""}`}>
      <button
        type="button"
        className="sbsjjc-chat__menu-btn"
        aria-label="打开会话列表"
        onClick={() => setSidebarOpen(true)}
      >
        菜单
      </button>
      {sidebarOpen && (
        <button
          type="button"
          className="sbsjjc-chat__backdrop"
          aria-label="关闭会话列表"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <div className="sbsjjc-chat__sidebar-wrap">
        <div className="sbsjjc-chat__user-bar">
          <span className="sbsjjc-chat__user-token" title={token}>
            已登录
          </span>
          <button type="button" className="sbsjjc-chat__logout" onClick={handleLogout}>
            退出
          </button>
        </div>
        <SessionSidebar onNavigate={() => setSidebarOpen(false)} />
      </div>
      <div className="sbsjjc-chat__panel-wrap">
        {rateLimitSecondsLeft > 0 && (
          <div className="sbsjjc-chat__rate-banner" role="status">
            {rateLimitMsg || "请求过于频繁"} · {rateLimitSecondsLeft}s 后可重试
          </div>
        )}
        <ChatPanel
          sendDisabled={rateLimitSecondsLeft > 0}
          rateLimitHint={
            rateLimitSecondsLeft > 0
              ? `${rateLimitSecondsLeft}s 后可发送`
              : undefined
          }
        />
      </div>
    </div>
  );
};

export default Sbsjjc;
