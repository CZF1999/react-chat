import { createRoot } from "react-dom/client";
import router from "@/router/index";
import { RouterProvider } from "react-router-dom";
import { Provider } from "react-redux";
import { store } from "@/store/index";
import { RootErrorBoundary } from "@/components/RootErrorBoundary";
/** @interview Q11 | 样式入口：全局 less + 根挂载；业务页再用局部样式/antd · react-interview-prep.md */
import "./index.less";

createRoot(document.getElementById("root")!).render(
  <RootErrorBoundary>
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>
  </RootErrorBoundary>,
);
