import React from "react";

/** 受控：值在父；传 value + onChange */
export function ControlledInput({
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
