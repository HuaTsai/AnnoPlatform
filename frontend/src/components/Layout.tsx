import { Link, Outlet, useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
export default function Layout() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const handleLogout = () => { logout(); navigate("/login"); };
  return (
    <div>
      <nav style={{ display: "flex", gap: 16, padding: "12px 24px", background: "#1a1a2e", color: "#fff", alignItems: "center" }}>
        <Link to="/" style={{ color: "#4fc3f7", fontWeight: 600, textDecoration: "none" }}>AnnoPlatform</Link>
        <Link to="/projects" style={{ color: "#aaa", textDecoration: "none" }}>Projects</Link>
        <Link to="/tasks" style={{ color: "#aaa", textDecoration: "none" }}>Tasks</Link>
        {user?.role === "admin" && <Link to="/admin/users" style={{ color: "#aaa", textDecoration: "none" }}>Users</Link>}
        <div style={{ flex: 1 }} />
        <span style={{ color: "#888" }}>{user?.username} ({user?.role})</span>
        <button onClick={handleLogout} style={{ background: "none", border: "1px solid #555", color: "#aaa", padding: "4px 12px", cursor: "pointer" }}>Logout</button>
      </nav>
      <Outlet />
    </div>
  );
}
