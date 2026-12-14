import { SendOutlined } from "@ant-design/icons";
import {
  Alert,
  Button,
  Card,
  Empty,
  Input,
  List,
  Space,
  Typography,
  message,
} from "antd";
import { useState } from "react";
import {
  type RagCitation,
  askRagQuestion,
  getRagErrorMessage,
} from "../api/client";

type MessageItem = {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: RagCitation[];
};

export default function RagChatPage() {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<MessageItem[]>([]);

  const onAsk = async () => {
    const q = question.trim();
    if (!q) {
      message.warning("请输入问题");
      return;
    }

    const userMsg: MessageItem = {
      id: `${Date.now()}-user`,
      role: "user",
      content: q,
    };
    setMessages((prev) => [...prev, userMsg]);
    setQuestion("");
    setLoading(true);

    try {
      const result = await askRagQuestion(q);
      const botMsg: MessageItem = {
        id: `${Date.now()}-assistant`,
        role: "assistant",
        content: result.answer,
        citations: result.citations,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (error) {
      message.error(getRagErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Space direction="vertical" size="large" style={{ width: "100%" }}>
      <div>
        <Typography.Title level={3} style={{ marginBottom: 8 }}>
          知识库问答
        </Typography.Title>
        <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
          先检索相关片段，再让大模型基于证据回答，并展示引用来源。
        </Typography.Paragraph>
      </div>

      <Alert
        type="info"
        showIcon
        message="会话仅保存在当前页面内存中，刷新后会清空；请先在「文档管理」上传资料。"
      />

      <Card styles={{ body: { minHeight: 360 } }}>
        {messages.length === 0 ? (
          <Empty description="还没有对话，试着问一个关于已上传文档的问题" />
        ) : (
          <List
            dataSource={messages}
            renderItem={(item) => (
              <List.Item style={{ display: "block" }}>
                <Typography.Text strong>
                  {item.role === "user" ? "你" : "助手"}
                </Typography.Text>
                <Typography.Paragraph
                  style={{ whiteSpace: "pre-wrap", marginTop: 8 }}
                >
                  {item.content}
                </Typography.Paragraph>
                {item.citations && item.citations.length > 0 && (
                  <Card size="small" title="引用片段" type="inner">
                    <List
                      size="small"
                      dataSource={item.citations}
                      renderItem={(cite, index) => (
                        <List.Item>
                          <Space
                            direction="vertical"
                            size={2}
                            style={{ width: "100%" }}
                          >
                            <Typography.Text>
                              [{index + 1}] {cite.filename}（chunk #
                              {cite.chunk_index}）
                            </Typography.Text>
                            <Typography.Paragraph
                              type="secondary"
                              style={{ marginBottom: 0 }}
                            >
                              {cite.snippet}
                            </Typography.Paragraph>
                          </Space>
                        </List.Item>
                      )}
                    />
                  </Card>
                )}
              </List.Item>
            )}
          />
        )}
      </Card>

      <Space.Compact style={{ width: "100%" }}>
        <Input.TextArea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="输入你的问题，例如：这份文档的核心结论是什么？"
          autoSize={{ minRows: 2, maxRows: 4 }}
          onPressEnter={(e) => {
            if (!e.shiftKey) {
              e.preventDefault();
              void onAsk();
            }
          }}
        />
        <Button
          type="primary"
          icon={<SendOutlined />}
          loading={loading}
          onClick={() => void onAsk()}
          style={{ height: "auto" }}
        >
          发送
        </Button>
      </Space.Compact>
    </Space>
  );
}
