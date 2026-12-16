// ==================== 思考阶段 ====================

/** @interview Q12 | API/领域类型：少用 any，消息/会话结构显式建模 · react-interview-prep.md */
export type ThinkingStageType =
  | 'analyzing'    // 分析问题
  | 'searching'    // 检索数据
  | 'processing'   // 处理数据
  | 'generating'   // 生成内容
  | 'done';        // 完成

export interface ThinkingStage {
  type: ThinkingStageType;
  message: string;
  timestamp: number;
}

// ==================== 消息内容块 ====================

/** 文本内容块 */
export interface TextContent {
  type: 'text';
  text: string;
}

/** 表格列定义 */
export interface TableColumn {
  key: string;
  title: string;
  dataIndex: string;
  width?: number;
}

/** 表格内容块 */
export interface TableContent {
  type: 'table';
  columns: TableColumn[];
  data: Record<string, any>[];
  title?: string;
}

/** 图表内容块 */
export interface ChartContent {
  type: 'chart';
  chartType: 'bar' | 'line' | 'pie' | 'scatter';
  title?: string;
  /** ECharts 配置对象 */
  config: Record<string, any>;
}

/** 消息内容联合类型 */
export type MessageContent =
  | TextContent
  | TableContent
  | ChartContent;

// ==================== 消息模型 ====================

export type MessageRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  /** 结构化内容块数组（assistant 消息使用） */
  content: string; // 兼容旧版纯文本
  contentBlocks?: MessageContent[]; // 新版结构化内容
  isStreaming?: boolean;
  /** 思考过程阶段列表 */
  thinkingStages?: ThinkingStage[];
  createdAt?: number;
  /** 本分支上一条消息；首条 user 为 null */
  parentId?: string | null;
  /** 同轮可切换版本共享；首版通常等于自身 id */
  siblingGroupId?: string;
  /** 组内版本序号 0..N-1，驱动 < i+1 / N > */
  versionIndex?: number;
}

// ==================== SSE 事件类型 ====================

export type SSEEventType =
  | 'meta'
  | 'thinking'
  | 'text'
  | 'table_loading'
  | 'table_data'
  | 'chart_loading'
  | 'chart_data'
  | 'data_chunk'
  | 'incomplete'
  | 'done';

/** 服务端分配的会话内消息序号 */
export interface SSEMetaData {
  userMessageId: number;
  messageId: number;
  parentMessageId: number | null;
}

export interface SSEThinkingData {
  stage: ThinkingStageType;
  message: string;
}

export interface SSETextData {
  content: string;
}

export interface SSETableLoadingData {
  message: string;
}

export interface SSETableData {
  title?: string;
  columns: TableColumn[];
  data: Record<string, any>[];
}

export interface SSEChartLoadingData {
  message: string;
}

export interface SSEChartData {
  chartType: ChartContent['chartType'];
  title?: string;
  config: Record<string, any>;
}

/** 逐块追加事件（表格逐行 / 图表逐系列） */
export type DataChunkType = 'table' | 'chart';

export interface SSEDataChunkData {
  /** 区分表格还是图表的 chunk */
  chunkType: DataChunkType;
  /** 同一数据块的 chunk 共享一个 blockId，用于乱序匹配 */
  blockId: string;
  /** 0-based chunk 序号 */
  index: number;
  /** 可选：总 chunk 数，用于进度指示 */
  total?: number;
  // ---- 表格字段（首 chunk index===0 携带 columns） ----
  columns?: TableColumn[];
  title?: string;
  rows?: Record<string, any>[];
  // ---- 图表字段（首 chunk index===0 携带 chartType + xAxisData） ----
  chartType?: ChartContent['chartType'];
  /** 首 chunk 可携带完整 ECharts option（含 yAxis/tooltip/legend 等） */
  config?: Record<string, any>;
  series?: Record<string, any>[];
  xAxisData?: string[];
}

export interface SSEEvent {
  type: SSEEventType;
  data: SSEThinkingData | SSETextData | SSETableData | SSEChartData | SSEDataChunkData | null;
}

// ==================== 会话模型 ====================

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  /** 该会话是否正在流式接收中 */
  isStreaming: boolean;
  /** 切换会话时保留的输入框草稿 */
  draftInput?: string;
  /** 服务端是否存在更早的历史消息（分页加载用） */
  hasMoreOlder?: boolean;
  /** 是否正在加载更早的消息 */
  isLoadingOlder?: boolean;
  /** SSE 断线后是否正在重连 */
  isReconnecting?: boolean;
  /** 是否被用户暂停（保留部分回复，可继续） */
  isPaused?: boolean;
  /** 触发暂停时发送的原始消息（用于继续回复） */
  pausedMessage?: string;
  /** 暂停时的 SSE 事件计数（用于继续时跳过已消费事件） */
  resumeEventCount?: number;
  /** 本轮流式最终失败（可点重试） */
  streamFailed?: boolean;
  /** 暂停/中断时的 assistant 消息 id（产品级 continue） */
  pausedAssistantId?: string;
  /** 暂停/中断时的 user 消息 id */
  pausedUserMessageId?: string;
  /** 当前展示路径的叶子消息 id（通常是该分支最新 assistant） */
  activeLeafId?: string | null;
  /** 本会话勾选的 Skill id 列表 */
  selectedSkillIds?: string[];
}
