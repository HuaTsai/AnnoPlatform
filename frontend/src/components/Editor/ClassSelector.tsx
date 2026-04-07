import { useEditorStore } from "../../store/editorStore";

interface Props {
  onSelect: (classId: string) => void;
  onCancel: () => void;
}

export default function ClassSelector({ onSelect, onCancel }: Props) {
  const objectClasses = useEditorStore((s) => s.objectClasses);

  return (
    <div
      onClick={onCancel}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#1e1e3a",
          border: "1px solid #444",
          borderRadius: 8,
          padding: 20,
          minWidth: 280,
        }}
      >
        <h3 style={{ color: "#eee", margin: "0 0 16px 0", fontSize: 15 }}>
          Select Object Class
        </h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {objectClasses.map((cls) => (
            <button
              key={cls.id}
              onClick={() => onSelect(cls.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                background: "#2a2a4a",
                border: "1px solid #444",
                borderRadius: 4,
                padding: "8px 14px",
                cursor: "pointer",
                color: "#eee",
                fontSize: 14,
              }}
            >
              <span
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 3,
                  background: cls.color,
                  flexShrink: 0,
                }}
              />
              {cls.name}
            </button>
          ))}
        </div>
        <button
          onClick={onCancel}
          style={{
            marginTop: 16,
            background: "transparent",
            border: "1px solid #555",
            borderRadius: 4,
            padding: "6px 16px",
            color: "#aaa",
            cursor: "pointer",
            fontSize: 13,
          }}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
