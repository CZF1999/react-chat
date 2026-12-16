import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportClientError } from '@/utils/reportClientError';

interface Props {
  children: ReactNode;
  fallbackText?: string;
}

interface State {
  hasError: boolean;
}

/** @interview Q8 | 局部 class 边界，避免一块 Markdown 炸全站 · react-interview-prep.md */
/** @interview Q40 | 子树渲染错误 → fallback；异步/事件捕不到 · react-interview-prep.md */
export class MarkdownErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(_: Error): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    reportClientError(error, { componentStack: errorInfo.componentStack });
  }

  render() {
    if (this.state.hasError) {
      return (
        <pre className="whitespace-pre-wrap text-red-500 bg-red-50 p-3 rounded">
          {this.props.fallbackText || '渲染错误，显示原文：\n' + this.props.children}
        </pre>
      );
    }
    return this.props.children;
  }
}
