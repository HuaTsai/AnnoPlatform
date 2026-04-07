import { useMemo } from "react";
import { useEditorStore } from "../../store/editorStore";
import api from "../../api/client";

export default function Timeline() {
  const frames = useEditorStore((s) => s.frames);
  const currentFrameIndex = useEditorStore((s) => s.currentFrameIndex);
  const setCurrentFrameIndex = useEditorStore((s) => s.setCurrentFrameIndex);
  const annotations = useEditorStore((s) => s.annotations);
  const trackingIdFocus = useEditorStore((s) => s.trackingIdFocus);
  const setTrackingIdFocus = useEditorStore((s) => s.setTrackingIdFocus);
  const sceneId = useEditorStore((s) => s.sceneId);
  const setAnnotationsForFrame = useEditorStore(
    (s) => s.setAnnotationsForFrame
  );

  const framesWithAnnotations = useMemo(() => {
    const set = new Set<number>();
    frames.forEach((f, idx) => {
      const anns = annotations.get(f.id);
      if (anns && anns.length > 0) set.add(idx);
    });
    return set;
  }, [frames, annotations]);

  const handlePrev = () => {
    if (currentFrameIndex > 0) setCurrentFrameIndex(currentFrameIndex - 1);
  };

  const handleNext = () => {
    if (currentFrameIndex < frames.length - 1)
      setCurrentFrameIndex(currentFrameIndex + 1);
  };

  const handleInterpolate = async () => {
    if (!trackingIdFocus || !sceneId) return;
    try {
      const resp = await api.post(`/api/scenes/${sceneId}/interpolate`, {
        tracking_id: trackingIdFocus,
      });
      // Response is an array of annotations; group by frame_id
      const newAnnotations: Array<{
        id: string;
        frame_id: string;
        tracking_id: string;
        object_class_id: string;
        position: { x: number; y: number; z: number };
        dimensions: { l: number; w: number; h: number };
        rotation: { yaw: number };
        points_count: number;
        created_by: string;
      }> = resp.data;
      const byFrame = new Map<string, typeof newAnnotations>();
      for (const ann of newAnnotations) {
        const arr = byFrame.get(ann.frame_id) || [];
        arr.push(ann);
        byFrame.set(ann.frame_id, arr);
      }
      // Merge with existing annotations per frame
      for (const [frameId, anns] of byFrame) {
        const existing = annotations.get(frameId) || [];
        const existingIds = new Set(existing.map((a) => a.id));
        const merged = [...existing];
        for (const a of anns) {
          if (existingIds.has(a.id)) {
            const idx = merged.findIndex((m) => m.id === a.id);
            if (idx >= 0) merged[idx] = a;
          } else {
            merged.push(a);
          }
        }
        setAnnotationsForFrame(frameId, merged);
      }
    } catch (err) {
      console.error("Interpolation failed", err);
    }
  };

  const maxIdx = Math.max(0, frames.length - 1);

  return (
    <div
      style={{
        background: "#1a1a2e",
        padding: "8px 16px",
        borderTop: "1px solid #333",
        display: "flex",
        alignItems: "center",
        gap: 10,
      }}
    >
      <button
        onClick={handlePrev}
        disabled={currentFrameIndex <= 0}
        style={{
          background: "#2a2a4a",
          border: "1px solid #444",
          borderRadius: 4,
          color: "#ccc",
          padding: "4px 10px",
          cursor: currentFrameIndex <= 0 ? "default" : "pointer",
          opacity: currentFrameIndex <= 0 ? 0.4 : 1,
        }}
      >
        Prev (P)
      </button>
      <span style={{ color: "#ccc", fontSize: 13, minWidth: 80 }}>
        Frame {currentFrameIndex + 1} / {frames.length}
      </span>
      <button
        onClick={handleNext}
        disabled={currentFrameIndex >= maxIdx}
        style={{
          background: "#2a2a4a",
          border: "1px solid #444",
          borderRadius: 4,
          color: "#ccc",
          padding: "4px 10px",
          cursor: currentFrameIndex >= maxIdx ? "default" : "pointer",
          opacity: currentFrameIndex >= maxIdx ? 0.4 : 1,
        }}
      >
        Next (N)
      </button>

      <div style={{ position: "relative", flex: 1, height: 24 }}>
        <input
          type="range"
          min={0}
          max={maxIdx}
          value={currentFrameIndex}
          onChange={(e) => setCurrentFrameIndex(Number(e.target.value))}
          style={{ width: "100%", accentColor: "#4fc3f7" }}
        />
        {/* Green markers for frames with annotations */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "100%",
            pointerEvents: "none",
          }}
        >
          {frames.length > 1 &&
            Array.from(framesWithAnnotations).map((idx) => (
              <div
                key={idx}
                style={{
                  position: "absolute",
                  left: `${(idx / maxIdx) * 100}%`,
                  top: 2,
                  width: 3,
                  height: 6,
                  background: "#4caf50",
                  borderRadius: 1,
                }}
              />
            ))}
        </div>
      </div>

      {trackingIdFocus && (
        <>
          <span style={{ color: "#4fc3f7", fontSize: 12 }}>
            Tracking: #{trackingIdFocus}
          </span>
          <button
            onClick={handleInterpolate}
            style={{
              background: "#4fc3f7",
              color: "#000",
              border: "none",
              borderRadius: 4,
              padding: "4px 12px",
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            Interpolate
          </button>
          <button
            onClick={() => setTrackingIdFocus(null)}
            style={{
              background: "transparent",
              border: "1px solid #555",
              borderRadius: 4,
              color: "#aaa",
              padding: "4px 8px",
              cursor: "pointer",
              fontSize: 12,
            }}
          >
            Clear
          </button>
        </>
      )}
    </div>
  );
}
