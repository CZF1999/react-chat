import React, { useMemo, useState } from "react";
import { Button, Input, Space, Switch, Typography } from "antd";

const WHITELIST: Record<string, string> = {
  home: "HomePage",
  list: "ListPage",
  chat: "ChatPage",
};

type MenuItem = { path: string; label: string };

const DEFAULT_MENU: MenuItem[] = [
  { path: "home", label: "首页" },
  { path: "list", label: "列表" },
  { path: "evil", label: "危险路径" },
];

const Q27: React.FC = () => {
  const [menuJson, setMenuJson] = useState(JSON.stringify(DEFAULT_MENU, null, 2));
  const [allowAny, setAllowAny] = useState(false);
  const [parsed, setParsed] = useState<MenuItem[]>(DEFAULT_MENU);
  const [error, setError] = useState("");

  const routes = useMemo(() => {
    return parsed.map((item) => {
      const mapped = WHITELIST[item.path];
      if (mapped) {
        return { ...item, component: mapped, ok: true as const };
      }
      if (allowAny) {
        return {
          ...item,
          component: `动态加载 ${item.path}（危险）`,
          ok: false as const,
        };
      }
      return {
        ...item,
        component: "占位：页面不存在",
        ok: false as const,
      };
    });
  }, [parsed, allowAny]);

  const apply = () => {
    try {
      const next = JSON.parse(menuJson) as MenuItem[];
      if (!Array.isArray(next)) throw new Error("需为数组");
      setParsed(next);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "JSON 无效");
    }
  };

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>登录后拉菜单树 → 映射组件 → 注入路由/侧栏。组件映射要用白名单，禁止后端随便指定任意模块路径。未匹配要占位。
      </p>

      <div className="jzzm-demo">
        <div className="jzzm-demo__label">后端下发菜单（可改 JSON）</div>
        <Input.TextArea
          rows={5}
          value={menuJson}
          onChange={(e) => setMenuJson(e.target.value)}
          style={{ marginBottom: 8, fontFamily: "monospace" }}
        />
        <Space wrap style={{ marginBottom: 12 }}>
          <Button type="primary" onClick={apply}>
            映射路由
          </Button>
          <span>允许任意路径（危险）</span>
          <Switch checked={allowAny} onChange={setAllowAny} />
        </Space>
        {error && (
          <Typography.Text type="danger" style={{ display: "block", marginBottom: 8 }}>
            {error}
          </Typography.Text>
        )}
        <pre className="jzzm-code">
          {routes
            .map(
              (r) =>
                `${r.label} → ${r.path} → ${r.component}${r.ok ? "" : " ⚠"}`
            )
            .join("\n")}
        </pre>
        <Typography.Text type="secondary">
          白名单：{Object.keys(WHITELIST).join(", ")}。本项目：useAsyncRouterStore +
          DynamicRoutes（glob 匹配不到则占位）。
        </Typography.Text>
      </div>

      <p className="jzzm-section__oral">
        口述：菜单映射白名单；后端不能随便指定任意模块路径；未匹配占位防白屏。
      </p>
    </div>
  );
};

export default Q27;
