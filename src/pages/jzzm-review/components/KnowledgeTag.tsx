import React from "react";

interface Props {
  ids: string[];
  visible: boolean;
  onPick: (id: string) => void;
}

/** 知识点角标：标注模式 ON 时显示 */
export const KnowledgeTag: React.FC<Props> = ({ ids, visible, onPick }) => {
  if (!visible || ids.length === 0) return null;
  return (
    <span className="jzzm-rev-ktags">
      {ids.map((id) => (
        <button
          key={id}
          type="button"
          className="jzzm-rev-ktag"
          onClick={(e) => {
            e.stopPropagation();
            onPick(id);
          }}
        >
          {id}
        </button>
      ))}
    </span>
  );
};
