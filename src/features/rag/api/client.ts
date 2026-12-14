import axios from "axios";

/** RAG 专用客户端：走 /rag-api，与现有 Express /api 隔离 */
export const ragApi = axios.create({
  baseURL: "/rag-api",
  timeout: 120000,
});

export type RagDocItem = {
  id: string;
  filename: string;
  size: number;
  chunk_count: number;
  created_at: string;
};

export type RagCitation = {
  filename: string;
  doc_id: string;
  chunk_index: number;
  snippet: string;
  distance?: number | null;
};

export type RagChatResponse = {
  answer: string;
  citations: RagCitation[];
};

export type RagHealthResponse = {
  status: string;
  llm_configured: boolean;
  llm_model: string;
  llm_base_url: string;
  embedding_model: string;
};

export async function fetchRagHealth() {
  const { data } = await ragApi.get<RagHealthResponse>("/health");
  return data;
}

export async function fetchRagDocs() {
  const { data } = await ragApi.get<{ items: RagDocItem[] }>("/docs");
  return data.items;
}

export async function uploadRagDoc(file: File) {
  const form = new FormData();
  form.append("file", file);
  const { data } = await ragApi.post<{ item: RagDocItem }>("/docs/upload", form);
  return data.item;
}

export async function deleteRagDoc(docId: string) {
  const { data } = await ragApi.delete<{ item: RagDocItem }>(`/docs/${docId}`);
  return data.item;
}

export async function askRagQuestion(question: string) {
  const { data } = await ragApi.post<RagChatResponse>("/chat", { question });
  return data;
}

export function getRagErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (error.message) return error.message;
  }
  if (error instanceof Error) return error.message;
  return "未知错误";
}
