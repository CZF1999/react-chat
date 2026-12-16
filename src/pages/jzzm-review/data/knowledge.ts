export interface KnowledgeItem {
  id: string;
  title: string;
  oral: string;
  areas: string[];
}

/** Q1–Q36 口述浓缩，供 KnowledgePanel 使用 */
export const KNOWLEDGE: KnowledgeItem[] = [
  {
    id: "Q1",
    title: "组件 / 元素",
    oral: "组件是蓝图（函数/类），元素是 React.createElement/JSX 产出的描述对象。",
    areas: ["structure"],
  },
  {
    id: "Q2",
    title: "JSX",
    oral: "JSX 经编译变成 jsx()/createElement，产物是虚拟 DOM 描述，不是真实 DOM。",
    areas: ["structure", "jsx-panel"],
  },
  {
    id: "Q3",
    title: "props / state",
    oral: "props 父传子只读；state 本地可变；能推导勿双源；对象数组不可变更新。",
    areas: ["filter", "table"],
  },
  {
    id: "Q4",
    title: "受控 / 非受控",
    oral: "受控=value+onChange；非受控=defaultValue+ref。中后台表单默认受控，文件常用非受控。",
    areas: ["filter", "drawer"],
  },
  {
    id: "Q5",
    title: "key",
    oral: "key 标识节点身份；列表增删排序用稳定业务 id，用 index 易串台。",
    areas: ["table"],
  },
  {
    id: "Q6",
    title: "合成事件",
    oral: "SyntheticEvent 跨浏览器统一；委托到根；需要原生细节看 e.nativeEvent。",
    areas: ["table", "toolbar"],
  },
  {
    id: "Q7",
    title: "条件渲染",
    oral: "用布尔条件、三元或提前 return；避免 count && 在 0 时渲染出 0。",
    areas: ["table"],
  },
  {
    id: "Q8",
    title: "函数 / 类",
    oral: "新代码默认函数+Hooks；Error Boundary 仍是类组件主场。",
    areas: ["boundary"],
  },
  {
    id: "Q9",
    title: "虚拟 DOM",
    oral: "vDOM 是 JS 对象描述 UI，diff 后少改真实 DOM；价值在声明式与可预测，不一定更快。",
    areas: ["table"],
  },
  {
    id: "Q10",
    title: "重渲染",
    oral: "自身 state / 父重渲 / context 变会渲；props 引用变子也会渲，除非 memo 浅比较通过。",
    areas: ["stats", "table"],
  },
  {
    id: "Q11",
    title: "样式",
    oral: "中后台=组件库主题 + Less/CSS Modules + token；少魔法数字。",
    areas: ["structure"],
  },
  {
    id: "Q12",
    title: "TypeScript",
    oral: "Props 接口、事件类型、API 类型、泛型 hooks；少用 any。",
    areas: ["structure"],
  },
  {
    id: "Q13",
    title: "Hooks 规则",
    oral: "只在函数组件顶层/自定义 Hook 调用；禁止条件/循环里调；可提前 return UI，Hook 须先执行完。",
    areas: ["structure"],
  },
  {
    id: "Q14",
    title: "useState",
    oral: "set 后当前闭包仍是旧值；事件中自动批处理；依赖旧值用函数式更新。",
    areas: ["toolbar"],
  },
  {
    id: "Q15",
    title: "effect / layoutEffect",
    oral: "useEffect 绘后异步；useLayoutEffect 绘前同步量 DOM。默认 effect，有布局抖动再用 layout。",
    areas: ["table"],
  },
  {
    id: "Q16",
    title: "依赖数组",
    oral: "用到的值进 deps；漏依赖→闭包旧值；deps 里塞每次新引用→可能死循环。",
    areas: ["filter", "table"],
  },
  {
    id: "Q17",
    title: "cleanup",
    oral: "清定时器、abort 请求、取消订阅；卸载或依赖变重跑前先 cleanup。",
    areas: ["filter"],
  },
  {
    id: "Q18",
    title: "useRef",
    oral: "拿 DOM；存不触发渲染的可变值；可用 ref 读最新值规避闭包过期。",
    areas: ["filter", "toolbar"],
  },
  {
    id: "Q19",
    title: "useMemo / useCallback",
    oral: "贵计算用 useMemo；传给 memo 子的函数用 useCallback 稳住引用；先确认真卡再优化。",
    areas: ["stats", "table"],
  },
  {
    id: "Q20",
    title: "Context",
    oral: "避免 props drilling；Provider value 引用变→消费者重渲；高频数据慎用或拆 context。",
    areas: ["header"],
  },
  {
    id: "Q21",
    title: "自定义 Hook",
    oral: "封装有状态行为；IO 清晰、副作用可清理；别把 UI 和业务糊进超级 hook。",
    areas: ["filter", "drawer"],
  },
  {
    id: "Q22",
    title: "闭包陷阱",
    oral: "异步回调易捕旧 state；翻页用 searchParamsRef；或函数式更新 / abort 过期请求。",
    areas: ["table"],
  },
  {
    id: "Q23",
    title: "useDebounce",
    oral: "state 存防抖值；effect 里 setTimeout；cleanup clearTimeout。搜索框常用。",
    areas: ["filter"],
  },
  {
    id: "Q24",
    title: "React.memo",
    oral: "渲染贵且 props 多不变时用 memo；每次新对象/新函数会使 memo 失效。",
    areas: ["stats", "table"],
  },
  {
    id: "Q25",
    title: "分层",
    oral: "pages 薄编排；components 通用 UI；features 业务内聚；hooks/store/api 横切。页面薄、业务内聚、API 与 UI 解耦。",
    areas: ["arch"],
  },
  {
    id: "Q26",
    title: "懒加载",
    oral: "React.lazy + Suspense 砍首包；Loading 占位；失败兜底防白屏。",
    areas: ["tabs"],
  },
  {
    id: "Q27",
    title: "动态路由",
    oral: "菜单 path 映射本地白名单组件；禁止任意字符串当路由，防注入与 404 失控。",
    areas: ["tabs"],
  },
  {
    id: "Q28",
    title: "鉴权",
    oral: "URL token 落 localStorage 后 replace 清 query；无 token 门禁；本页用 demo 门禁不踢整站。",
    areas: ["auth"],
  },
  {
    id: "Q29",
    title: "列表套路",
    oral: "筛选 + 分页 + loading + abort 竞态；快速改条件要取消旧请求。",
    areas: ["table", "filter"],
  },
  {
    id: "Q30",
    title: "useTablePage",
    oral: "统一 loading/dataSource/pagination；searchParamsRef 缓存条件，翻页不丢、少闭包坑。",
    areas: ["table"],
  },
  {
    id: "Q31",
    title: "状态选型",
    oral: "单组件 state；跨层低频 Context；客户端跨页 Zustand；强规范异步 RTK；服务端缓存用 Query。",
    areas: ["store"],
  },
  {
    id: "Q32",
    title: "双 store",
    oral: "演进可并存；高频局部 Zustand，规范异步 RTK；按状态类型收敛，防双写。",
    areas: ["store"],
  },
  {
    id: "Q33",
    title: "antd 封装",
    oral: "重复三次再抽；统一确认/loading/权限；透传 …rest 不堵死扩展。",
    areas: ["toolbar", "table"],
  },
  {
    id: "Q34",
    title: "交互反馈",
    oral: "加载、结果提示、二次确认、空态、防重复提交——中后台反馈标配。",
    areas: ["table", "toolbar"],
  },
  {
    id: "Q35",
    title: "工程化",
    oral: "Vite 快+拆包；ESLint/TS/别名；Vitest 与 Error Boundary 保底。",
    areas: ["arch"],
  },
  {
    id: "Q36",
    title: "可维护",
    oral: "单一职责；容器/展示分离；配置驱动列与表单项；复杂域收进 feature。",
    areas: ["table", "arch"],
  },
];
