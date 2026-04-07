import { useEffect, useState } from "react";
import api from "../api/client";
import type { User } from "../types";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    api.get("/api/users")
      .then(({ data }) => setUsers(data))
      .catch(() => setError("Failed to load users"))
      .finally(() => setLoading(false));
  }, []);

  const handleRoleChange = async (userId: string, newRole: User["role"]) => {
    setSaving(userId);
    try {
      const { data } = await api.patch(`/api/users/${userId}/role`, { role: newRole });
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: data.role } : u)));
    } catch {
      setError("Failed to update role");
    } finally {
      setSaving(null);
    }
  };

  if (loading) return <div style={{ padding: 24 }}>Loading...</div>;

  return (
    <div style={{ padding: 24 }}>
      <h2>User Management</h2>
      {error && <p style={{ color: "red" }}>{error}</p>}
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ borderBottom: "2px solid #ddd", textAlign: "left" }}>
            <th style={{ padding: "10px 12px" }}>Username</th>
            <th style={{ padding: "10px 12px" }}>Email</th>
            <th style={{ padding: "10px 12px" }}>Role</th>
            <th style={{ padding: "10px 12px" }}>Status</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} style={{ borderBottom: "1px solid #eee" }}>
              <td style={{ padding: "10px 12px", fontWeight: 500 }}>{u.username}</td>
              <td style={{ padding: "10px 12px", color: "#555" }}>{u.email}</td>
              <td style={{ padding: "10px 12px" }}>
                <select
                  value={u.role}
                  onChange={(e) => handleRoleChange(u.id, e.target.value as User["role"])}
                  disabled={saving === u.id}
                  style={{ padding: "4px 8px", cursor: "pointer" }}
                >
                  <option value="annotator">annotator</option>
                  <option value="developer">developer</option>
                  <option value="admin">admin</option>
                </select>
              </td>
              <td style={{ padding: "10px 12px", color: "#888", fontSize: 13 }}>
                {saving === u.id ? "Saving..." : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
