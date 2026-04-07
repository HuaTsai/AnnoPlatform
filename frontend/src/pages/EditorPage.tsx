import { useEffect } from "react";
import { useParams } from "react-router-dom";
import api from "../api/client";
import { useEditorStore } from "../store/editorStore";

export default function EditorPage() {
  const { sceneId } = useParams<{ sceneId: string }>();
  const { setScene, setAnnotationsForFrame, frames, currentFrameIndex, setCurrentFrameIndex, getCurrentFrame } = useEditorStore();

  // Load scene data
  useEffect(() => {
    if (!sceneId) return;
    (async () => {
      const sceneResp = await api.get(`/api/scenes/${sceneId}`);
      const projectResp = await api.get(`/api/projects/${sceneResp.data.project_id}`);
      const framesResp = await api.get(`/api/scenes/${sceneId}/frames`);
      setScene(sceneId, framesResp.data, projectResp.data.object_classes);
    })();
  }, [sceneId]);

  // Load annotations when frame changes
  const currentFrame = getCurrentFrame();
  useEffect(() => {
    if (!currentFrame) return;
    api.get(`/api/frames/${currentFrame.id}/annotations`).then(({ data }) => {
      setAnnotationsForFrame(currentFrame.id, data);
    });
  }, [currentFrame?.id]);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 48px)" }}>
      {/* Toolbar placeholder */}
      <div style={{ background: "#1a1a2e", padding: "8px 16px", borderBottom: "1px solid #333", color: "#aaa" }}>
        Toolbar (coming soon)
      </div>

      <div style={{ flex: 1, display: "flex" }}>
        {/* 3D Viewport placeholder */}
        <div style={{ flex: 1, background: "#0a0a1a", display: "flex", alignItems: "center", justifyContent: "center", color: "#333" }}>
          3D Viewport — Frame {currentFrameIndex + 1} / {frames.length}
        </div>

        {/* Object list placeholder */}
        <div style={{ width: 260, background: "#1a1a2e", borderLeft: "1px solid #333", color: "#aaa", padding: 8 }}>
          Object List (coming soon)
        </div>
      </div>

      {/* Timeline placeholder */}
      <div style={{ background: "#1a1a2e", padding: "8px 16px", borderTop: "1px solid #333", color: "#aaa" }}>
        Frame {currentFrameIndex + 1} / {frames.length}
        <input type="range" min={0} max={Math.max(0, frames.length - 1)} value={currentFrameIndex}
          onChange={(e) => setCurrentFrameIndex(Number(e.target.value))} style={{ marginLeft: 16, width: 300 }} />
      </div>
    </div>
  );
}
