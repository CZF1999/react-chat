import React from "react";

/** 非受控：值在 DOM；传 defaultValue + ref（forwardRef） */
export const UncontrolledInput = React.forwardRef<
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
