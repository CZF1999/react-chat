# jzzm-review 阅读指南（Q1–Q36）

需求与落点见 [REQUIREMENTS.md](./REQUIREMENTS.md)。本文帮助快速读懂重写后的**案例管理台**。

---

## 1. 一句话定位

路由 `/jzzm-review`：一张可操作的中后台案例管理台，串联 Q1–Q36；带标注角标与教学对照。

---

## 2. 目录地图

```text
jzzm-review/
├── index.tsx                 ← 容器编排
├── types.ts / index.less
├── mock/casesApi.ts          ← 可 abort 的 mock
├── store/                    ← Zustand + RTK-like 演示
├── config/tableColumns.ts    ← Q36 列配置
├── data/knowledge.ts         ← Q1–Q36 口述
├── context/ThemeContext.tsx  ← Q20
├── hooks/useToggle.ts
└── components/
    ├── DemoAuthBar           ← Q28
    ├── WorkbenchTabs + HeavyPanel  ← Q26/Q27
    ├── FilterBar / CaseTable / CaseRow / CreateDrawer
    ├── ArchPanel             ← Q25/Q35/Q2
    └── KnowledgeTag / Panel
```

---

## 3. 三遍阅读

**第一遍**：REQUIREMENTS §1–2 + `types.ts`

**第二遍主线**（先放行门禁）：

```text
DemoAuthBar → FilterBar → debounce → abort fetchCases → useTablePage → CaseTable
```

**第三遍**：教学开关 + Zustand/RTK + lazy Tab + JatButton + ArchPanel

---

## 4. 必动手

1. 模拟进入写入 token → 搜关键词观察防抖/abort  
2. 勾选后用 JatButton 删除；点无关 tick 看 memo  
3. 切「重面板」看 lazy；开教学「放开白名单」切 evil-path  
4. 开「选中双写」对比 Zustand 与本地计数  

---

## 5. 与 `/jzzm` 关系

分题页 `/jzzm` 仍作深挖；本页是串联总览，不替代 `sections/Qxx`。
