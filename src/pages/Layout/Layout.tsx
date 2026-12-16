import { useMemo, useState } from "react";
import type { MenuProps } from "antd";
import { Layout, Menu } from "antd";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import useAsyncRouterStore from "@/store/useAsyncRouterStore";

const { Sider, Content } = Layout;

/** @interview Q1 | 函数组件：描述 UI「怎么画」；JSX 返回的是元素 · react-interview-prep.md */
const AppLayout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(true);
  // 从 store 中获取动态路由数据
  /** @interview Q27 | 后端菜单树 → 侧边栏 items；与 DynamicRoutes 同源 · react-interview-prep.md */
  const { asyncRouter } = useAsyncRouterStore();

  // 将后端返回的树形结构转换为 Ant Design Menu 所需的格式
  const getMenuItems = (items: any[]): MenuProps["items"] => {
    return items.map((item) => {
      const menuItem: any = {
        key: item.map.zydz || item.id,
        label: item.map.zymc,
      };

      // 如果存在 children，直接映射为第二层菜单，忽略第三层及以后的 children
      if (item.children && item.children.length > 0) {
        menuItem.children = item.children.map((child: any) => ({
          key: child.map.zydz || child.id,
          label: child.map.zymc,
        }));
      }

      return menuItem;
    });
  };
  console.log(asyncRouter);
  const menuItems = useMemo(() => {
    const items = getMenuItems(asyncRouter) ?? [];
    const hasKey = (key: string) =>
      items.some((item) => {
        if (!item || typeof item !== "object") return false;
        if ("key" in item && item.key === key) return true;
        const children =
          "children" in item
            ? (item.children as { key?: string }[] | undefined)
            : undefined;
        return (
          Array.isArray(children) &&
          children.some((child) => child?.key === key)
        );
      });
    if (!hasKey("sbsjjc")) {
      items.push({ key: "sbsjjc", label: "AI 对话" });
    }
    if (!hasKey("jzzm")) {
      items.push({ key: "jzzm", label: "面试题 Q1–Q36" });
    }
    if (!hasKey("jzzm-review")) {
      items.push({ key: "jzzm-review", label: "Q1–Q36 串联复习" });
    }
    return items;
  }, [asyncRouter]);

  // 根据当前 URL 计算高亮项
  const selectedKeys = useMemo(() => {
    const currentPath = location.pathname.replace(/^\//, "");
    return [currentPath];
  }, [location.pathname]);

  // 点击菜单跳转
  const onClick: MenuProps["onClick"] = (e) => {
    navigate(`/${e.key}`);
  };

  return (
    <Layout style={{ height: "100vh" }}>
      <Sider
        theme="light"
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        width={256}
      >
        <Menu
          mode="inline"
          inlineCollapsed={collapsed}
          selectedKeys={selectedKeys}
          onClick={onClick}
          items={menuItems}
        />
      </Sider>
      <Layout>
        <Content style={{ padding: 24, overflow: "auto" }}>
          {/* ⚠️ 必须保留 Outlet，用于渲染 DynamicRoutes 中的子页面 */}
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};

export default AppLayout;
