import { DeleteOutlined, UploadOutlined } from "@ant-design/icons";
import {
  Alert,
  Button,
  Popconfirm,
  Space,
  Table,
  Typography,
  Upload,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useCallback, useEffect, useState } from "react";
import {
  type RagDocItem,
  deleteRagDoc,
  fetchRagDocs,
  getRagErrorMessage,
  uploadRagDoc,
} from "../api/client";

function formatBytes(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export default function RagDocsPage() {
  const [docs, setDocs] = useState<RagDocItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadDocs = useCallback(async () => {
    setLoading(true);
    try {
      const items = await fetchRagDocs();
      setDocs(items);
    } catch (error) {
      message.error(getRagErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDocs();
  }, [loadDocs]);

  const columns: ColumnsType<RagDocItem> = [
    {
      title: "文件名",
      dataIndex: "filename",
      key: "filename",
    },
    {
      title: "大小",
      dataIndex: "size",
      key: "size",
      width: 120,
      render: (size: number) => formatBytes(size),
    },
    {
      title: "片段数",
      dataIndex: "chunk_count",
      key: "chunk_count",
      width: 100,
    },
    {
      title: "上传时间",
      dataIndex: "created_at",
      key: "created_at",
      width: 220,
      render: (value: string) => new Date(value).toLocaleString(),
    },
    {
      title: "操作",
      key: "action",
      width: 100,
      render: (_, record) => (
        <Popconfirm
          title="确认删除该文档及其向量？"
          onConfirm={async () => {
            try {
              await deleteRagDoc(record.id);
              message.success("已删除");
              await loadDocs();
            } catch (error) {
              message.error(getRagErrorMessage(error));
            }
          }}
        >
          <Button danger type="link" icon={<DeleteOutlined />}>
            删除
          </Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="large" style={{ width: "100%" }}>
      <div>
        <Typography.Title level={3} style={{ marginBottom: 8 }}>
          知识库文档
        </Typography.Title>
        <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
          上传 PDF / TXT / Markdown，系统会自动切分、向量化并写入 Chroma。
        </Typography.Paragraph>
      </div>

      <Alert
        type="info"
        showIcon
        message="首次上传时若本地 Embedding 模型尚未下载，可能需要等待一段时间。"
      />

      <Upload
        accept=".pdf,.txt,.md,.markdown"
        showUploadList={false}
        beforeUpload={async (file) => {
          setUploading(true);
          try {
            await uploadRagDoc(file);
            message.success(`${file.name} 入库成功`);
            await loadDocs();
          } catch (error) {
            message.error(getRagErrorMessage(error));
          } finally {
            setUploading(false);
          }
          return false;
        }}
      >
        <Button type="primary" icon={<UploadOutlined />} loading={uploading}>
          上传文档
        </Button>
      </Upload>

      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={docs}
        pagination={{ pageSize: 8 }}
      />
    </Space>
  );
}
