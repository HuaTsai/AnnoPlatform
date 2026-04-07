import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import api from "../../api/client";

export default function ObjectList() {
  const annotations = useEditorStore((s) => s.getAnnotationsForCurrentFrame());
  const objectClasses = useEditorStore((s) => s.objectClasses);
  const selectedAnnotationId = useEditorStore((s) => s.selectedAnnotationId);
  const selectAnnotation = useEditorStore((s) => s.selectAnnotation);
  const removeAnnotation = useEditorStore((s) => s.removeAnnotation);
  const setTrackingIdFocus = useEditorStore((s) => s.setTrackingIdFocus);
  const getCurrentFrame = useEditorStore((s) => s.getCurrentFrame);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const classMap = new Map(objectClasses.map((c) => [c.id, c]));
  const currentFrame = getCurrentFrame();

  const handleClick = (id: string) => {
    if (selectedAnnotationId === id) {
      setExpandedId(expandedId === id ? null : id);
    } else {
      selectAnnotation(id);
    }
  };

  const handleDelete = async (annotationId: string) => {
    if (!currentFrame) return;
    try {
      await api.delete(`/api/annotations/${annotationId}`);
      removeAnnotation(currentFrame.id, annotationId);
    } catch (err) {
      console.error("Failed to delete annotation", err);
    }
  };

  const handleTrackFocus = (trackingId: string) => {
    setTrackingIdFocus(trackingId);
  };

  return (
    <div
      style={{
        width: 260,
        background: "#1a1a2e",
        borderLeft: "1px solid #333",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "10px 12px",
          borderBottom: "1px solid #333",
          color: "#aaa",
          fontSize: 13,
          fontWeight: 600,
        }}
      >
        Objects ({annotations.length})
      </div>
      <div style={{ flex: 1, overflowY: "auto" }}>
        {annotations.map((ann) => {
          const cls = classMap.get(ann.object_class_id);
          const isSelected = selectedAnnotationId === ann.id;
          const isExpanded = expandedId === ann.id;
          return (
            <div key={ann.id}>
              <div
                onClick={() => handleClick(ann.id)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 10px",
                  cursor: "pointer",
                  background: isSelected ? "#2a2a5a" : "transparent",
                  borderLeft: `3px solid ${cls?.color ?? "#666"}`,
                }}
              >
                <span style={{ color: "#ddd", fontSize: 13, flex: 1 }}>
                  {cls?.name ?? "Unknown"}{" "}
                  <span style={{ color: "#888", fontSize: 11 }}>
                    #{ann.tracking_id}
                  </span>
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleTrackFocus(ann.tracking_id);
                  }}
                  title="Track across frames"
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "#4fc3f7",
                    cursor: "pointer",
                    fontSize: 11,
                    padding: "2px 4px",
                  }}
                >
                  TRK
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(ann.id);
                  }}
                  title="Delete"
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "#f44",
                    cursor: "pointer",
                    fontSize: 14,
                    padding: "2px 6px",
                  }}
                >
                  x
                </button>
              </div>
              {isExpanded && (
                <div
                  style={{
                    padding: "6px 10px 10px 18px",
                    fontSize: 12,
                    color: "#999",
                    lineHeight: 1.6,
                    background: "#1e1e38",
                  }}
                >
                  <div>
                    Pos: ({ann.position.x.toFixed(2)}, {ann.position.y.toFixed(2)},{" "}
                    {ann.position.z.toFixed(2)})
                  </div>
                  <div>
                    Dims: {ann.dimensions.l.toFixed(2)} x{" "}
                    {ann.dimensions.w.toFixed(2)} x {ann.dimensions.h.toFixed(2)}
                  </div>
                  <div>
                    Yaw: {((ann.rotation.yaw * 180) / Math.PI).toFixed(1)} deg
                  </div>
                  <div>Points: {ann.points_count}</div>
                </div>
              )}
            </div>
          );
        })}
        {annotations.length === 0 && (
          <div style={{ padding: 12, color: "#666", fontSize: 13 }}>
            No annotations in this frame
          </div>
        )}
      </div>
    </div>
  );
}
