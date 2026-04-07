import { useEffect } from "react";
import { useParams } from "react-router-dom";
import api from "../api/client";
import { useEditorStore } from "../store/editorStore";
import Viewport from "../components/Editor/Viewport";
import Toolbar from "../components/Editor/Toolbar";
import ObjectList from "../components/Editor/ObjectList";
import Timeline from "../components/Editor/Timeline";

export default function EditorPage() {
  const { sceneId } = useParams<{ sceneId: string }>();
  const {
    setScene,
    setAnnotationsForFrame,
    frames,
    currentFrameIndex,
    setCurrentFrameIndex,
    getCurrentFrame,
    setActiveTool,
    selectedAnnotationId,
    selectAnnotation,
    removeAnnotation,
  } = useEditorStore();

  // Load scene data
  useEffect(() => {
    if (!sceneId) return;
    (async () => {
      const sceneResp = await api.get(`/api/scenes/${sceneId}`);
      const projectResp = await api.get(
        `/api/projects/${sceneResp.data.project_id}`
      );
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

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't handle if typing in an input
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      switch (e.key.toLowerCase()) {
        case "b":
          setActiveTool("boxSelect");
          break;
        case "v":
          setActiveTool("select");
          break;
        case "g":
          setActiveTool("move");
          break;
        case "r":
          setActiveTool("rotate");
          break;
        case "s":
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault(); // Prevent browser save
          } else {
            setActiveTool("scale");
          }
          break;
        case "n":
          if (currentFrameIndex < frames.length - 1) {
            setCurrentFrameIndex(currentFrameIndex + 1);
          }
          break;
        case "p":
          if (currentFrameIndex > 0) {
            setCurrentFrameIndex(currentFrameIndex - 1);
          }
          break;
        case "delete":
          if (selectedAnnotationId && currentFrame) {
            api
              .delete(`/api/annotations/${selectedAnnotationId}`)
              .then(() => {
                removeAnnotation(currentFrame.id, selectedAnnotationId);
              })
              .catch((err: unknown) =>
                console.error("Failed to delete annotation", err)
              );
          }
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    currentFrameIndex,
    frames.length,
    selectedAnnotationId,
    currentFrame,
    setActiveTool,
    setCurrentFrameIndex,
    selectAnnotation,
    removeAnnotation,
  ]);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "calc(100vh - 48px)",
      }}
    >
      <Toolbar />

      <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
        <div style={{ flex: 1, position: "relative" }}>
          <Viewport />
        </div>
        <ObjectList />
      </div>

      <Timeline />
    </div>
  );
}
