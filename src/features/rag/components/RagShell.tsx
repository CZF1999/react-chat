import {
  FileTextOutlined,
  MessageOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { Alert, Menu, Spin, theme } from "antd";
import { useEffect, useState } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import {
  type RagHealthResponse,
  fetchRagHealth,
  getRagErrorMessage,
} from "../api/client";
import RagChatPage from "../pages/RagChatPage";
import RagDocsPage from "../pages/RagDocsPage";

/**
 * RAG 案例内嵌壳：挂在 CMS Layout 内容区，不抢外层整站布局。
 * 子路由：/rag/chat、/rag/docs
 */
/** @interview Q25 | features 域内聚：页面+组件+api；pages 薄编排 · react-interview-prep.md */
/** @interview Q36 | 复杂功能用 feature 目录收拢，避免上帝页面 · react-interview-prep.md */
/** @interview Q48 | 相对 pages 散落：改动内聚、嵌套路由清晰 · react-interview-prep.md */
export default function RagShell() {
  const location = useLocation();
  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();
  const [health, setHealth] = useState<RagHealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    void (async () => {
      try {
        const data = await fetchRagHealth();
        setHealth(data);
        setHealthError(null);
      } catch (error) {
        setHealthError(getRagErrorMessage(error));
      } finally {
        setChecking(false);
      }
    })();
  }, []);

  const selectedKey = location.pathname.includes("/docs") ? "docs" : "chat";

  return (
    <div style={{ display: "flex", gap: 16, minHeight: 480 }}>
      <div style={{ width: 200, flexShrink: 0 }}>
        <div style={{ fontWeight: 600, marginBottom: 12, paddingLeft: 12 }}>
          JAT RAG
        </div>
        <Menu
          mode="inline"
          selectedKeys={[selectedKey]}
          items={[
            {
              key: "chat",
              icon: <MessageOutlined />,
              label: <Link to="/rag/chat">知识库问答</Link>,
            },
            {
              key: "docs",
              icon: <FileTextOutlined />,
              label: <Link to="/rag/docs">文档管理</Link>,
            },
          ]}
        />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        {checking ? (
          <Spin tip="检查 RAG 后端状态..." />
        ) : (
          <RagHealthAlerts health={health} healthError={healthError} />
        )}
        <div
          style={{
            marginTop: 16,
            padding: 24,
            background: colorBgContainer,
            borderRadius: borderRadiusLG,
            minHeight: 420,
          }}
        >
          <Routes>
            <Route path="/rag" element={<Navigate to="/rag/chat" replace />} />
            <Route path="/rag/chat" element={<RagChatPage />} />
            <Route path="/rag/docs" element={<RagDocsPage />} />
            <Route path="*" element={<Navigate to="/rag/chat" replace />} />
          </Routes>
        </div>
      </div>
    </div>
  );
}

function RagHealthAlerts({
  health,
  healthError,
}: {
  health: RagHealthResponse | null;
  healthError: string | null;
}) {
  if (healthError) {
    return (
      <Alert
        type="error"
        showIcon
        icon={<WarningOutlined />}
        message="无法连接 RAG 后端"
        description={`${healthError}。请先启动 rag-backend（默认 http://127.0.0.1:8000）。`}
      />
    );
  }

  if (health && !health.llm_configured) {
    return (
      <Alert
        type="warning"
        showIcon
        message="尚未配置 LLM_API_KEY"
        description="请复制 rag-backend/.env.example 为 rag-backend/.env，填入 DeepSeek API Key 后重启后端。文档上传仍可测试，但问答会失败。"
      />
    );
  }

  if (health) {
    return (
      <Alert
        type="success"
        showIcon
        message={`RAG 后端正常 · Chat: ${health.llm_model} · Embedding: ${health.embedding_model}`}
      />
    );
  }

  return null;
}
