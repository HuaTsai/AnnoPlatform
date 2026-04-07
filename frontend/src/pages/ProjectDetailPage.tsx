import { useEffect, useState, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import api from "../api/client";
import { useAuthStore } from "../store/authStore";
import type { Project, Scene, ObjectClass } from "../types";

export default function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAddClass, setShowAddClass] = useState(false);
  const [newClassName, setNewClassName] = useState("");
  const [newClassColor, setNewClassColor] = useState("#ff0000");
  const [showUpload, setShowUpload] = useState(false);
  const [sceneName, setSceneName] = useState("");
  const [sceneDesc, setSceneDesc] = useState("");
  const [uploading, setUploading] = useState(false);
  const pcdRef = useRef<HTMLInputElement>(null);
  const imagesRef = useRef<HTMLInputElement>(null);
  const user = useAuthStore((s) => s.user);
  const canEdit = user?.role === "admin" || user?.role === "developer";

  useEffect(() => {
    Promise.all([
      api.get(`/api/projects/${projectId}`),
      api.get(`/api/projects/${projectId}/scenes`),
    ])
      .then(([projRes, scenesRes]) => {
        setProject(projRes.data);
        setScenes(scenesRes.data);
      })
      .catch(() => setError("Failed to load project"))
      .finally(() => setLoading(false));
  }, [projectId]);

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { data } = await api.post(`/api/projects/${projectId}/object-classes`, {
        name: newClassName,
        color: newClassColor,
      });
      setProject((prev) => prev ? { ...prev, object_classes: [...(prev.object_classes || []), data] } : prev);
      setNewClassName(""); setNewClassColor("#ff0000"); setShowAddClass(false);
    } catch {
      setError("Failed to add object class");
    }
  };

  const handleDeleteClass = async (classId: string) => {
    if (!confirm("Delete this object class?")) return;
    try {
      await api.delete(`/api/projects/${projectId}/object-classes/${classId}`);
      setProject((prev) => prev ? { ...prev, object_classes: prev.object_classes.filter((c: ObjectClass) => c.id !== classId) } : prev);
    } catch {
      setError("Failed to delete object class");
    }
  };

  const handleUploadScene = async (e: React.FormEvent) => {
    e.preventDefault();
    const pcdFiles = pcdRef.current?.files;
    if (!pcdFiles || pcdFiles.length === 0) { setError("Please select PCD files"); return; }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("name", sceneName);
      formData.append("description", sceneDesc);
      Array.from(pcdFiles).forEach((f) => formData.append("pcd_files", f));
      const imageFiles = imagesRef.current?.files;
      if (imageFiles) Array.from(imageFiles).forEach((f) => formData.append("image_files", f));
      const { data } = await api.post(`/api/projects/${projectId}/scenes`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setScenes((prev) => [...prev, data]);
      setSceneName(""); setSceneDesc(""); setShowUpload(false);
      if (pcdRef.current) pcdRef.current.value = "";
      if (imagesRef.current) imagesRef.current.value = "";
    } catch {
      setError("Failed to upload scene");
    } finally {
      setUploading(false);
    }
  };

  if (loading) return <div style={{ padding: 24 }}>Loading...</div>;
  if (!project) return <div style={{ padding: 24 }}>Project not found</div>;

  return (
    <div style={{ padding: 24, maxWidth: 900 }}>
      <h2 style={{ marginBottom: 4 }}>{project.name}</h2>
      <p style={{ color: "#666", marginBottom: 24 }}>{project.description}</p>
      {error && <p style={{ color: "red" }}>{error}</p>}

      {/* Object Classes */}
      <section style={{ marginBottom: 32 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Object Classes</h3>
          {canEdit && (
            <button onClick={() => setShowAddClass(!showAddClass)} style={{ padding: "4px 12px", cursor: "pointer" }}>
              + Add Class
            </button>
          )}
        </div>
        {showAddClass && (
          <form onSubmit={handleAddClass} style={{ display: "flex", gap: 8, marginBottom: 12, alignItems: "center" }}>
            <input placeholder="Class name" value={newClassName} onChange={(e) => setNewClassName(e.target.value)} style={{ padding: 6, flex: 1 }} required />
            <input type="color" value={newClassColor} onChange={(e) => setNewClassColor(e.target.value)} style={{ width: 40, height: 32, padding: 2, cursor: "pointer" }} />
            <button type="submit" style={{ padding: "6px 12px", cursor: "pointer" }}>Add</button>
            <button type="button" onClick={() => setShowAddClass(false)} style={{ padding: "6px 12px", cursor: "pointer" }}>Cancel</button>
          </form>
        )}
        {project.object_classes?.length === 0 ? (
          <p style={{ color: "#888" }}>No object classes defined.</p>
        ) : (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {project.object_classes?.map((cls: ObjectClass) => (
              <div key={cls.id} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 10px", borderRadius: 16, background: cls.color + "22", border: `1px solid ${cls.color}` }}>
                <span style={{ width: 10, height: 10, borderRadius: "50%", background: cls.color, display: "inline-block" }} />
                <span style={{ fontSize: 14 }}>{cls.name}</span>
                {canEdit && (
                  <button onClick={() => handleDeleteClass(cls.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "#999", padding: 0, marginLeft: 4, fontSize: 12 }}>x</button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Scenes */}
      <section>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Scenes</h3>
          {canEdit && (
            <button onClick={() => setShowUpload(!showUpload)} style={{ padding: "4px 12px", cursor: "pointer" }}>
              + Upload Scene
            </button>
          )}
        </div>

        {showUpload && (
          <form onSubmit={handleUploadScene} style={{ marginBottom: 24, padding: 16, border: "1px solid #ddd", borderRadius: 4 }}>
            <h4 style={{ marginTop: 0 }}>Upload New Scene</h4>
            <div style={{ marginBottom: 8 }}>
              <input placeholder="Scene name" value={sceneName} onChange={(e) => setSceneName(e.target.value)} style={{ width: "100%", padding: 8 }} required />
            </div>
            <div style={{ marginBottom: 8 }}>
              <textarea placeholder="Description" value={sceneDesc} onChange={(e) => setSceneDesc(e.target.value)} style={{ width: "100%", padding: 8, minHeight: 50 }} />
            </div>
            <div style={{ marginBottom: 8 }}>
              <label style={{ display: "block", marginBottom: 4, fontSize: 14 }}>PCD Files (required)</label>
              <input type="file" ref={pcdRef} accept=".pcd" multiple style={{ display: "block" }} required />
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: "block", marginBottom: 4, fontSize: 14 }}>Image Files (optional)</label>
              <input type="file" ref={imagesRef} accept="image/*" multiple style={{ display: "block" }} />
            </div>
            <button type="submit" disabled={uploading} style={{ padding: "6px 16px", cursor: "pointer" }}>
              {uploading ? "Uploading..." : "Upload"}
            </button>
            <button type="button" onClick={() => setShowUpload(false)} style={{ padding: "6px 16px", cursor: "pointer", marginLeft: 8 }}>Cancel</button>
          </form>
        )}

        {scenes.length === 0 ? (
          <p style={{ color: "#888" }}>No scenes yet.</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: "2px solid #ddd", textAlign: "left" }}>
                <th style={{ padding: "8px 12px" }}>Name</th>
                <th style={{ padding: "8px 12px" }}>Frames</th>
                <th style={{ padding: "8px 12px" }}>Description</th>
                <th style={{ padding: "8px 12px" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {scenes.map((scene) => (
                <tr key={scene.id} style={{ borderBottom: "1px solid #eee" }}>
                  <td style={{ padding: "8px 12px", fontWeight: 500 }}>{scene.name}</td>
                  <td style={{ padding: "8px 12px" }}>{scene.frame_count}</td>
                  <td style={{ padding: "8px 12px", color: "#666" }}>{scene.description || "—"}</td>
                  <td style={{ padding: "8px 12px" }}>
                    <Link to={`/editor/${scene.id}`} style={{ color: "#4fc3f7", textDecoration: "none", marginRight: 12 }}>Open Editor</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
