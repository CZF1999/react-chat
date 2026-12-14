import { RagApp } from "@/features/rag";

// 薄入口：满足 pages 下 index.tsx 约定，实际逻辑全在 features/rag
export default function RagPage() {
  return <RagApp />;
}
