import React, { Component, useState, type ErrorInfo, type ReactNode } from "react";
import { Button, Space, Typography } from "antd";

function FnHello({ name }: { name: string }) {
  return <Typography.Text>函数组件：你好，{name}</Typography.Text>;
}

interface BoundaryProps {
  children: ReactNode;
  onReset: () => void;
}

interface BoundaryState {
  hasError: boolean;
  message: string;
}

class MiniErrorBoundary extends Component<BoundaryProps, BoundaryState> {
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

function BoomChild({ boom }: { boom: boolean }) {
  if (boom) {
    throw new Error("故意抛错，演示 Error Boundary");
  }
  return <Typography.Text>子组件正常</Typography.Text>;
}

const Q08: React.FC = () => {
  const [boom, setBoom] = useState(false);
  const [resetKey, setResetKey] = useState(0);

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>新代码默认函数组件 + Hooks。类组件仍常见于 Error
        Boundary（Hooks 版边界能力曾不足）。本项目{" "}
        <code>RootErrorBoundary</code> / <code>MarkdownErrorBoundary</code>{" "}
        就是 class。
      </p>

      <div className="jzzm-demo">
        <div className="jzzm-demo__label">函数组件</div>
        <FnHello name="面试官" />
      </div>

      <div className="jzzm-demo">
        <div className="jzzm-demo__label">类组件 Error Boundary</div>
        <Space style={{ marginBottom: 8 }}>
          <Button danger onClick={() => setBoom(true)}>
            触发子组件抛错
          </Button>
        </Space>
        <MiniErrorBoundary
          key={resetKey}
          onReset={() => {
            setBoom(false);
            setResetKey((k) => k + 1);
          }}
        >
          <BoomChild boom={boom} />
        </MiniErrorBoundary>
      </div>

      <p className="jzzm-section__oral">
        口述：默认函数组件；别说「类组件不会」——Error Boundary 仍是类的主场。
      </p>
    </div>
  );
};

export default Q08;
