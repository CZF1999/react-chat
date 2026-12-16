import React, { useState } from "react";

export function Row({ label }: { label: string }) {
  const [note, setNote] = useState("");
  return (
    <div className="jzzm-list-item">
      <span style={{ width: 72 }}>{label}</span>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="在此输入备注"
      />
    </div>
  );
}
