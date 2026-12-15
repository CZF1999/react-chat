import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button, Typography } from "antd";

interface Props {
  children: ReactNode;
  onReset: () => void;
}

interface State {
  hasError: boolean;
  message: string;
}

/** Q8：类组件 Error Boundary — 请按 FILL 补全（占位可挂载，抛错后需你实现才能正确接住） */
export class OrderErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  /* FILL:Q8 — 返回 { hasError: true, message: error.message } */
  static getDerivedStateFromError(error: Error): State {
    // 临时占位：请改成正确返回值（可先删下一行 throw 逻辑）
    console.warn("FILL Q8: getDerivedStateFromError", error.message);
    return { hasError: true, message: "FILL Q8: 请在 getDerivedStateFromError 写入 message" };
  }

  /* FILL:Q8 — componentDidCatch 里 console.warn(error, info.componentStack) */
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn("FILL Q8: componentDidCatch — 在此打印 error / componentStack", error, info);
  }

  render() {
    if (this.state.hasError) {
      /* FILL:Q8 — 用 Typography + Button 做 fallback；点击时 setState 清空并 props.onReset() */
      return (
        <div className="jzzm-rev-boundary-fallback">
          <Typography.Text type="danger">
            {this.state.message}
          </Typography.Text>
          <div style={{ marginTop: 8 }}>
            <Button
              size="small"
              onClick={() => {
                throw new Error("FILL Q8: 重置按钮 — setState 清错误 + onReset()");
              }}
            >
              重置边界
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function BoomChild({ boom }: { boom: boolean }) {
  if (boom) {
    throw new Error("故意抛错，演示 Error Boundary（Q8）");
  }
  return null;
}
