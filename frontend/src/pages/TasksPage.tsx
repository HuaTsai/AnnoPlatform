import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import type { Task } from "../types";

interface TaskWithScene extends Task {
  scene_name?: string;
}

export default function TasksPage() {
  const [myTasks, setMyTasks] = useState<TaskWithScene[]>([]);
  const [availableTasks, setAvailableTasks] = useState<TaskWithScene[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const fetchTasks = () => {
    Promise.all([
      api.get("/api/tasks?status=in_progress&mine=true"),
      api.get("/api/tasks?status=available"),
    ])
      .then(([myRes, availRes]) => {
        setMyTasks(myRes.data);
        setAvailableTasks(availRes.data);
      })
      .catch(() => setError("Failed to load tasks"))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchTasks(); }, []);

  const handleClaim = async (taskId: string, sceneId: string) => {
    try {
      await api.post(`/api/tasks/${taskId}/claim`);
      navigate(`/editor/${sceneId}`);
    } catch {
      setError("Failed to claim task");
    }
  };

  const handleContinue = (sceneId: string) => {
    navigate(`/editor/${sceneId}`);
  };

  const handleRelease = async (taskId: string) => {
    try {
      await api.post(`/api/tasks/${taskId}/release`);
      fetchTasks();
    } catch {
      setError("Failed to release task");
    }
  };

  if (loading) return <div style={{ padding: 24 }}>Loading...</div>;

  return (
    <div style={{ padding: 24 }}>
      <h2>Tasks</h2>
      {error && <p style={{ color: "red" }}>{error}</p>}

      <section style={{ marginBottom: 32 }}>
        <h3>My Tasks ({myTasks.length})</h3>
        {myTasks.length === 0 ? (
          <p style={{ color: "#888" }}>No tasks in progress.</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: "2px solid #ddd", textAlign: "left" }}>
                <th style={{ padding: "8px 12px" }}>Task ID</th>
                <th style={{ padding: "8px 12px" }}>Scene</th>
                <th style={{ padding: "8px 12px" }}>Status</th>
                <th style={{ padding: "8px 12px" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {myTasks.map((task) => (
                <tr key={task.id} style={{ borderBottom: "1px solid #eee" }}>
                  <td style={{ padding: "8px 12px", fontFamily: "monospace", fontSize: 12 }}>{task.id.slice(0, 8)}...</td>
                  <td style={{ padding: "8px 12px" }}>{task.scene_name || task.scene_id.slice(0, 8)}</td>
                  <td style={{ padding: "8px 12px" }}>
                    <span style={{ padding: "2px 8px", borderRadius: 12, background: "#fff3cd", color: "#856404", fontSize: 13 }}>{task.status}</span>
                  </td>
                  <td style={{ padding: "8px 12px", display: "flex", gap: 8 }}>
                    <button onClick={() => handleContinue(task.scene_id)} style={{ padding: "4px 12px", cursor: "pointer", background: "#4fc3f7", color: "#fff", border: "none", borderRadius: 4 }}>
                      Continue
                    </button>
                    <button onClick={() => handleRelease(task.id)} style={{ padding: "4px 12px", cursor: "pointer", background: "none", border: "1px solid #ccc", borderRadius: 4 }}>
                      Release
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section>
        <h3>Available Tasks ({availableTasks.length})</h3>
        {availableTasks.length === 0 ? (
          <p style={{ color: "#888" }}>No available tasks at the moment.</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: "2px solid #ddd", textAlign: "left" }}>
                <th style={{ padding: "8px 12px" }}>Task ID</th>
                <th style={{ padding: "8px 12px" }}>Scene</th>
                <th style={{ padding: "8px 12px" }}>Status</th>
                <th style={{ padding: "8px 12px" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {availableTasks.map((task) => (
                <tr key={task.id} style={{ borderBottom: "1px solid #eee" }}>
                  <td style={{ padding: "8px 12px", fontFamily: "monospace", fontSize: 12 }}>{task.id.slice(0, 8)}...</td>
                  <td style={{ padding: "8px 12px" }}>{task.scene_name || task.scene_id.slice(0, 8)}</td>
                  <td style={{ padding: "8px 12px" }}>
                    <span style={{ padding: "2px 8px", borderRadius: 12, background: "#d4edda", color: "#155724", fontSize: 13 }}>available</span>
                  </td>
                  <td style={{ padding: "8px 12px" }}>
                    <button onClick={() => handleClaim(task.id, task.scene_id)} style={{ padding: "4px 12px", cursor: "pointer", background: "#28a745", color: "#fff", border: "none", borderRadius: 4 }}>
                      Claim
                    </button>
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
