import { useEditorStore } from "../../store/editorStore";

interface Props { onClose: () => void; }

export default function ReferencePhoto({ onClose }: Props) {
  const getCurrentFrame = useEditorStore((s) => s.getCurrentFrame);
  const frame = getCurrentFrame();

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }} onClick={onClose}>
      <div style={{ background: "#1a1a2e", borderRadius: 8, padding: 16, maxWidth: "80vw", maxHeight: "80vh", overflow: "auto" }} onClick={(e) => e.stopPropagation()}>
        <h3 style={{ color: "#ccc", marginTop: 0 }}>Reference Photos — Frame {frame?.frame_index}</h3>
        {(!frame || frame.image_file_paths.length === 0) && <p style={{ color: "#666" }}>No images for this frame</p>}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {frame?.image_file_paths.map((_, i) => (
            <img key={i} src={`http://localhost:8000/api/frames/${frame.id}/image/${i}`} alt={`ref-${i}`}
              style={{ maxWidth: 600, maxHeight: 400, borderRadius: 4 }}
              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
          ))}
        </div>
        <button onClick={onClose} style={{ marginTop: 12, padding: "6px 16px", background: "#2a2a4a", color: "#aaa", border: "none", borderRadius: 4, cursor: "pointer" }}>Close</button>
      </div>
    </div>
  );
}
