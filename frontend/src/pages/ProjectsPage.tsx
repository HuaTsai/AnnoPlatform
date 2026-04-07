import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import { useAuthStore } from "../store/authStore";
import type { Project } from "../types";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const user = useAuthStore((s) => s.user);

  useEffect(() => {
    api.get("/api/projects")
      .then(({ data }) => setProjects(data))
      .catch(() => setError("Failed to load projects"))
      .finally(() => setLoading(false));
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { data } = await api.post("/api/projects", { name: newName, description: newDesc });
      setProjects((prev) => [...prev, data]);
      setNewName(""); setNewDesc(""); setShowCreate(false);
    } catch {
      setError("Failed to create project");
    }
  };

  if (loading) return <div style={{ padding: 24 }}>Loading...</div>;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 24, gap: 16 }}>
        <h2 style={{ margin: 0 }}>Projects</h2>
        {(user?.role === "admin" || user?.role === "developer") && (
          <button onClick={() => setShowCreate(!showCreate)} style={{ padding: "6px 16px", cursor: "pointer" }}>
            + New Project
          </button>
        )}
      </div>

      {error && <p style={{ color: "red" }}>{error}</p>}

      {showCreate && (
        <form onSubmit={handleCreate} style={{ marginBottom: 24, padding: 16, border: "1px solid #ddd", borderRadius: 4 }}>
          <h3 style={{ marginTop: 0 }}>Create Project</h3>
          <div style={{ marginBottom: 8 }}>
            <input placeholder="Project name" value={newName} onChange={(e) => setNewName(e.target.value)} style={{ width: "100%", padding: 8 }} required />
          </div>
          <div style={{ marginBottom: 12 }}>
            <textarea placeholder="Description" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} style={{ width: "100%", padding: 8, minHeight: 60 }} />
          </div>
          <button type="submit" style={{ padding: "6px 16px", cursor: "pointer" }}>Create</button>
          <button type="button" onClick={() => setShowCreate(false)} style={{ padding: "6px 16px", cursor: "pointer", marginLeft: 8 }}>Cancel</button>
        </form>
      )}

      {projects.length === 0 ? (
        <p style={{ color: "#888" }}>No projects yet.</p>
      ) : (
        <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
          {projects.map((p) => (
            <Link key={p.id} to={`/projects/${p.id}`} style={{ textDecoration: "none", color: "inherit" }}>
              <div style={{ border: "1px solid #ddd", borderRadius: 6, padding: 16, cursor: "pointer", transition: "box-shadow 0.2s" }}>
                <h3 style={{ margin: "0 0 8px 0" }}>{p.name}</h3>
                <p style={{ margin: 0, color: "#666", fontSize: 14 }}>{p.description || "No description"}</p>
                <p style={{ margin: "8px 0 0 0", fontSize: 12, color: "#999" }}>{p.object_classes?.length ?? 0} object classes</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
