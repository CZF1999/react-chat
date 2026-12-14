import React, { useRef, useState } from "react";
import { Button, Space, Typography } from "antd";

/** 受控：值在父；传 value + onChange */
function ControlledInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="受控子组件"
      style={{ width: "100%", padding: 6 }}
    />
  );
}

/** 非受控：值在 DOM；传 defaultValue + ref（forwardRef） */
const UncontrolledInput = React.forwardRef<
  HTMLInputElement,
  { defaultValue?: string }
>(function UncontrolledInput({ defaultValue }, ref) {
  return (
    <input
      type="text"
      ref={ref}
      defaultValue={defaultValue}
      placeholder="非受控子组件"
      style={{ width: "100%", padding: 6 }}
    />
  );
});

type BigForm = { username: string; email: string; city: string };

const BIG_FORM_PRESETS: BigForm[] = [
  { username: "未来之星", email: "star@example.com", city: "上海" },
  { username: "小华", email: "hua@example.com", city: "北京" },
];

const fieldStyle: React.CSSProperties = {
  width: "100%",
  padding: 6,
  display: "block",
};

const Q04: React.FC = () => {
  const [value, setValue] = useState("");
  const [childValue, setChildValue] = useState("");
  const uncontrolledRef = useRef<HTMLInputElement>(null);
  const childUncontrolledRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileNames, setFileNames] = useState<string>("（未选）");
  const [bigFormResult, setBigFormResult] = useState<Record<
    string,
    string
  > | null>(null);
  const [bigFormKey, setBigFormKey] = useState(0);
  const bigFormDefaults = BIG_FORM_PRESETS[bigFormKey % 2];

  const [controlledForm, setControlledForm] = useState<BigForm>(
    BIG_FORM_PRESETS[0],
  );
  const [controlledPresetIndex, setControlledPresetIndex] = useState(0);
  const [controlledResult, setControlledResult] = useState<BigForm | null>(
    null,
  );

  const patchControlled = (key: keyof BigForm, next: string) =>
    setControlledForm((prev) => ({ ...prev, [key]: next }));

  const handleSubmit = () => {
    alert(
      [
        `父受控: ${value}`,
        `父非受控: ${uncontrolledRef.current?.value ?? ""}`,
        `子受控: ${childValue}`,
        `子非受控: ${childUncontrolledRef.current?.value ?? ""}`,
      ].join("\n"),
    );
  };

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>受控 = <code>value + onChange</code>（值在 React
        state）；非受控 = <code>defaultValue + ref</code>（值在 DOM）。封装成子组件时：受控传{" "}
        <code>value/onChange</code>；非受控传 <code>defaultValue</code> 并用{" "}
        <code>forwardRef</code> 把 DOM 交给父。大表单非受控用稳定{" "}
        <code>name</code> 认字段，提交时 <code>FormData</code> 一次取值——不要为每个字段挂
        ref。文件上传 / 偶发读值常用非受控；业务表单多数用受控。
      </p>

      <div className="jzzm-demo">
        <div className="jzzm-demo__row">
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">受控（父内联 input）</div>
            <input
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="受控输入"
              style={{ width: "100%", padding: 6 }}
            />
            <Typography.Text type="secondary">
              React state 实时：{value || "（空）"}
            </Typography.Text>
          </div>
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">非受控（父内联 input）</div>
            <input
              type="text"
              ref={uncontrolledRef}
              defaultValue="初始值"
              placeholder="非受控"
              style={{ width: "100%", padding: 6 }}
            />
            <Typography.Text type="secondary">
              改输入框时 React 不追踪；点提交才用 ref 读
            </Typography.Text>
          </div>
        </div>

        <div className="jzzm-demo__row" style={{ marginTop: 12 }}>
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">受控子组件</div>
            <ControlledInput value={childValue} onChange={setChildValue} />
            <Typography.Text type="secondary">
              子组件 state 实时：{childValue || "（空）"}
            </Typography.Text>
          </div>
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">非受控子组件</div>
            <UncontrolledInput
              ref={childUncontrolledRef}
              defaultValue="初始值"
            />
            <Typography.Text type="secondary">
              改输入框时 React 不追踪；点提交才用 ref 读
            </Typography.Text>
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          <div className="jzzm-demo__label">文件（典型非受控）</div>
          <Space>
            <input
              type="file"
              ref={fileRef}
              onChange={() => {
                const files = fileRef.current?.files;
                setFileNames(
                  files?.length
                    ? Array.from(files)
                        .map((f) => f.name)
                        .join(", ")
                    : "（未选）",
                );
              }}
            />
            <span>{fileNames}</span>
          </Space>
        </div>

        <Button type="primary" style={{ marginTop: 12 }} onClick={handleSubmit}>
          提交对比
        </Button>

        <div style={{ marginTop: 16 }}>
          <div className="jzzm-demo__label">
            大表单非受控（name + FormData，可扩到上百字段）
          </div>
          <Typography.Paragraph type="secondary" style={{ marginBottom: 8 }}>
            字段身份靠 <code>name</code>；初始赋值用 <code>defaultValue</code>
            ；换一批服务端数据时改 <code>key</code> 重挂载。不要在非受控上持续写{" "}
            <code>value</code>。
          </Typography.Paragraph>
          <form
            key={bigFormKey}
            onSubmit={(e) => {
              e.preventDefault();
              const data = Object.fromEntries(
                new FormData(e.currentTarget).entries(),
              ) as Record<string, string>;
              setBigFormResult(data);
            }}
            style={{ display: "grid", gap: 8, maxWidth: 360 }}
          >
            <label>
              username
              <input
                name="username"
                defaultValue={bigFormDefaults.username}
                style={{ width: "100%", padding: 6, display: "block" }}
              />
            </label>
            <label>
              email
              <input
                name="email"
                defaultValue={bigFormDefaults.email}
                style={{ width: "100%", padding: 6, display: "block" }}
              />
            </label>
            <label>
              city
              <input
                name="city"
                defaultValue={bigFormDefaults.city}
                style={{ width: "100%", padding: 6, display: "block" }}
              />
            </label>
            <Space>
              <Button type="primary" htmlType="submit">
                FormData 提交
              </Button>
              <Button
                onClick={() => {
                  setBigFormKey((k) => k + 1);
                  setBigFormResult(null);
                }}
              >
                换 key 回填演示
              </Button>
            </Space>
          </form>
          {bigFormResult && (
            <pre className="jzzm-code" style={{ marginTop: 8 }}>
              {JSON.stringify(bigFormResult, null, 2)}
            </pre>
          )}
        </div>

        <div style={{ marginTop: 16 }}>
          <div className="jzzm-demo__label">
            大表单受控（value + onChange，字段在 React state）
          </div>
          <Typography.Paragraph type="secondary" style={{ marginBottom: 8 }}>
            回填直接 <code>setState</code>，不必换 <code>key</code>
            ；提交直接用 state。代价：每次输入触发重渲染（字段多时更明显）。
          </Typography.Paragraph>
          <Typography.Text type="secondary">
            实时 state：{JSON.stringify(controlledForm)}
          </Typography.Text>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setControlledResult(controlledForm);
            }}
            style={{ display: "grid", gap: 8, maxWidth: 360, marginTop: 8 }}
          >
            <label>
              username
              <input
                value={controlledForm.username}
                onChange={(e) => patchControlled("username", e.target.value)}
                style={fieldStyle}
              />
            </label>
            <label>
              email
              <input
                value={controlledForm.email}
                onChange={(e) => patchControlled("email", e.target.value)}
                style={fieldStyle}
              />
            </label>
            <label>
              city
              <input
                value={controlledForm.city}
                onChange={(e) => patchControlled("city", e.target.value)}
                style={fieldStyle}
              />
            </label>
            <Space>
              <Button type="primary" htmlType="submit">
                提交受控表单
              </Button>
              <Button
                onClick={() => {
                  const next = (controlledPresetIndex + 1) % BIG_FORM_PRESETS.length;
                  setControlledPresetIndex(next);
                  setControlledForm(BIG_FORM_PRESETS[next]);
                  setControlledResult(null);
                }}
              >
                回填另一套数据
              </Button>
            </Space>
          </form>
          {controlledResult && (
            <pre className="jzzm-code" style={{ marginTop: 8 }}>
              {JSON.stringify(controlledResult, null, 2)}
            </pre>
          )}
        </div>
      </div>

      <p className="jzzm-section__oral">
        口述：中后台表单默认受控（value+onChange，回填直接 setState；输入会重渲染）。file /
        富文本 / 只读一次值 / 超大表单性能敏感 → 非受控（defaultValue + name/FormData 或
        forwardRef）。生产大表单可用 react-hook-form（底层非受控 + name）。
      </p>
    </div>
  );
};

export default Q04;
