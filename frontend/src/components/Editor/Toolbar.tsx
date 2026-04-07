import { useState } from "react";
import { useEditorStore, Tool } from "../../store/editorStore";
import ReferencePhoto from "./ReferencePhoto";

const tools: { key: Tool; label: string; shortcut: string }[] = [
  { key: "select", label: "Select", shortcut: "V" },
  { key: "boxSelect", label: "Box Select", shortcut: "B" },
  { key: "move", label: "Move", shortcut: "G" },
  { key: "rotate", label: "Rotate", shortcut: "R" },
  { key: "scale", label: "Scale", shortcut: "S" },
];

export default function Toolbar() {
  const activeTool = useEditorStore((s) => s.activeTool);
  const setActiveTool = useEditorStore((s) => s.setActiveTool);
  const [showPhotos, setShowPhotos] = useState(false);

  return (
    <>
      <div
        style={{
          background: "#1a1a2e",
          padding: "6px 16px",
          borderBottom: "1px solid #333",
          display: "flex",
          gap: 4,
          alignItems: "center",
        }}
      >
        {tools.map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTool(t.key)}
            title={`${t.label} (${t.shortcut})`}
            style={{
              background: activeTool === t.key ? "#4fc3f7" : "#2a2a4a",
              color: activeTool === t.key ? "#000" : "#ccc",
              border: "1px solid " + (activeTool === t.key ? "#4fc3f7" : "#444"),
              borderRadius: 4,
              padding: "6px 14px",
              cursor: "pointer",
              fontSize: 13,
              fontWeight: activeTool === t.key ? 600 : 400,
            }}
          >
            {t.label}
          </button>
        ))}
        <div style={{ marginLeft: "auto" }}>
          <button
            onClick={() => setShowPhotos(true)}
            title="Reference Photos"
            style={{
              background: "#2a2a4a",
              color: "#ccc",
              border: "1px solid #444",
              borderRadius: 4,
              padding: "6px 14px",
              cursor: "pointer",
              fontSize: 13,
            }}
          >
            Photos
          </button>
        </div>
      </div>
      {showPhotos && <ReferencePhoto onClose={() => setShowPhotos(false)} />}
    </>
  );
}
