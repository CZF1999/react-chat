import React from "react";
import { Tabs, Tag } from "antd";
import "./index.less";
import Q01 from "./sections/Q01";
import Q02 from "./sections/Q02";
import Q03 from "./sections/Q03";
import Q04 from "./sections/Q04";
import Q05 from "./sections/Q05";
import Q06 from "./sections/Q06";
import Q07 from "./sections/Q07";
import Q08 from "./sections/Q08";
import Q09 from "./sections/Q09";
import Q10 from "./sections/Q10";
import Q11 from "./sections/Q11";
import Q12 from "./sections/Q12";
import Q13 from "./sections/Q13";
import Q14 from "./sections/Q14";
import Q15 from "./sections/Q15";
import Q16 from "./sections/Q16";
import Q17 from "./sections/Q17";
import Q18 from "./sections/Q18";
import Q19 from "./sections/Q19";
import Q20 from "./sections/Q20";
import Q21 from "./sections/Q21";
import Q22 from "./sections/Q22";
import Q23 from "./sections/Q23";
import Q24 from "./sections/Q24";
import Q25 from "./sections/Q25";
import Q26 from "./sections/Q26";
import Q27 from "./sections/Q27";
import Q28 from "./sections/Q28";
import Q29 from "./sections/Q29";
import Q30 from "./sections/Q30";
import Q31 from "./sections/Q31";
import Q32 from "./sections/Q32";
import Q33 from "./sections/Q33";
import Q34 from "./sections/Q34";
import Q35 from "./sections/Q35";
import Q36 from "./sections/Q36";

const tabItemsL1 = [
  { key: "q1", label: "Q1 组件/元素", children: <Q01 /> },
  { key: "q2", label: "Q2 JSX", children: <Q02 /> },
  { key: "q3", label: "Q3 props/state", children: <Q03 /> },
  { key: "q4", label: "Q4 受控", children: <Q04 /> },
  { key: "q5", label: "Q5 key", children: <Q05 /> },
  { key: "q6", label: "Q6 事件", children: <Q06 /> },
  { key: "q7", label: "Q7 条件渲染", children: <Q07 /> },
  { key: "q8", label: "Q8 函数/类", children: <Q08 /> },
  { key: "q9", label: "Q9 虚拟DOM", children: <Q09 /> },
  { key: "q10", label: "Q10 重渲染", children: <Q10 /> },
  { key: "q11", label: "Q11 样式", children: <Q11 /> },
  { key: "q12", label: "Q12 TS", children: <Q12 /> },
];

const tabItemsL2 = [
  { key: "q13", label: "Q13 Hooks规则", children: <Q13 /> },
  { key: "q14", label: "Q14 useState", children: <Q14 /> },
  { key: "q15", label: "Q15 effect", children: <Q15 /> },
  { key: "q16", label: "Q16 依赖", children: <Q16 /> },
  { key: "q17", label: "Q17 cleanup", children: <Q17 /> },
  { key: "q18", label: "Q18 useRef", children: <Q18 /> },
  { key: "q19", label: "Q19 memo", children: <Q19 /> },
  { key: "q20", label: "Q20 Context", children: <Q20 /> },
  { key: "q21", label: "Q21 自定义Hook", children: <Q21 /> },
  { key: "q22", label: "Q22 闭包", children: <Q22 /> },
  { key: "q23", label: "Q23 debounce", children: <Q23 /> },
  { key: "q24", label: "Q24 React.memo", children: <Q24 /> },
];

const tabItemsL3 = [
  { key: "q25", label: "Q25 分层", children: <Q25 /> },
  { key: "q26", label: "Q26 懒加载", children: <Q26 /> },
  { key: "q27", label: "Q27 动态路由", children: <Q27 /> },
  { key: "q28", label: "Q28 鉴权", children: <Q28 /> },
  { key: "q29", label: "Q29 列表套路", children: <Q29 /> },
  { key: "q30", label: "Q30 useTablePage", children: <Q30 /> },
  { key: "q31", label: "Q31 状态选型", children: <Q31 /> },
  { key: "q32", label: "Q32 双store", children: <Q32 /> },
  { key: "q33", label: "Q33 antd封装", children: <Q33 /> },
  { key: "q34", label: "Q34 交互反馈", children: <Q34 /> },
  { key: "q35", label: "Q35 工程化", children: <Q35 /> },
  { key: "q36", label: "Q36 可维护", children: <Q36 /> },
];

const JzzmPage: React.FC = () => {
  return (
    <div className="jzzm-page">
      <section className="jzzm-block">
        <h1 className="jzzm-page__title">
          面试基础 Q1–Q12 <Tag color="blue">必会</Tag>
        </h1>
        <p className="jzzm-page__desc">
          对照 react-interview-prep.md：每题可交互演示 + 底部口述提示。本地路由{" "}
          <code>/jzzm</code>。
        </p>
        <Tabs
          defaultActiveKey="q1"
          items={tabItemsL1}
          tabPosition="top"
          destroyInactiveTabPane={false}
        />
      </section>

      <section className="jzzm-block">
        <h1 className="jzzm-page__title">
          L2 Hooks Q13–Q24 <Tag color="blue">必会</Tag>
        </h1>
        <p className="jzzm-page__desc">
          Hooks 与组件设计：规则、effect、ref、Context、闭包与 memo。与上方
          Q1–Q12 分区独立。
        </p>
        <Tabs
          defaultActiveKey="q13"
          items={tabItemsL2}
          tabPosition="top"
          destroyInactiveTabPane={false}
        />
      </section>

      <section className="jzzm-block">
        <h1 className="jzzm-page__title">
          L3 中后台工程化 Q25–Q36 <Tag color="blue">必会</Tag>
        </h1>
        <p className="jzzm-page__desc">
          分层、路由懒加载、动态菜单、鉴权、列表页与 useTablePage、状态选型、antd
          封装、交互反馈与工程化。对齐 JD 核心。
        </p>
        <Tabs
          defaultActiveKey="q25"
          items={tabItemsL3}
          tabPosition="top"
          destroyInactiveTabPane={false}
        />
      </section>
    </div>
  );
};

export default JzzmPage;
