import React, { Component, type ErrorInfo, type ReactNode } from "react";
import { Button, Typography } from "antd";

interface BoundaryProps {
  children: ReactNode;
  onReset: () => void;
}

interface BoundaryState {
  hasError: boolean;
  message: string;
}

export class MiniErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn("[Q08 MiniErrorBoundary]", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="jzzm-demo" style={{ background: "#fff2f0" }}>
          <Typography.Text type="danger">
            类组件 Error Boundary 接住了：{this.state.message}
          </Typography.Text>
          <div style={{ marginTop: 8 }}>
            <Button
              size="small"
              onClick={() => {
                this.setState({ hasError: false, message: "" });
                this.props.onReset();
              }}
            >
              重置
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
