import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/client";
import { useAuthStore } from "../store/authStore";
export default function LoginPage() {
  const [username, setUsername] = useState(""); const [password, setPassword] = useState(""); const [error, setError] = useState("");
  const navigate = useNavigate(); const setAuth = useAuthStore((s) => s.setAuth);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try { const { data } = await api.post("/api/auth/login", { username, password }); setAuth(data.user, data.access_token); navigate("/"); } catch (err: any) { setError(err?.response?.data?.detail || err?.message || "Login failed"); }
  };
  return (
    <div style={{ maxWidth: 400, margin: "100px auto", padding: 24 }}>
      <h1>AnnoPlatform</h1>
      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: 12 }}><input placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} style={{ width: "100%", padding: 8 }} /></div>
        <div style={{ marginBottom: 12 }}><input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ width: "100%", padding: 8 }} /></div>
        {error && <p style={{ color: "red" }}>{error}</p>}
        <button type="submit" style={{ width: "100%", padding: 8 }}>Login</button>
      </form>
      <p style={{ marginTop: 12 }}>No account? <Link to="/register">Register</Link></p>
    </div>
  );
}
