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

/** Q8：类组件 Error Boundary */
export class OrderErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn("[OrderErrorBoundary]", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="jzzm-rev-boundary-fallback">
          <Typography.Text type="danger">
            Error Boundary 接住了：{this.state.message}
          </Typography.Text>
          <div style={{ marginTop: 8 }}>
            <Button
              size="small"
              onClick={() => {
                this.setState({ hasError: false, message: "" });
                this.props.onReset();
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
