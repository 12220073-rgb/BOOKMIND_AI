import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Info,
  BookOpen,
  Landmark,
  Menu,
  PanelBottom,
  FileText,
  BarChart3,
  LogOut,
  UserRound,
  Library,
} from "lucide-react";
import "../../styles/admin.css";

const adminLinks = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/about", label: "Manage About", icon: Info },
  { to: "/admin/books", label: "Manage Books", icon: BookOpen },
  { to: "/admin/libraries", label: "Manage Libraries", icon: Landmark },
  { to: "/admin/navbar", label: "Manage Navbar", icon: Menu },
  { to: "/admin/footer", label: "Manage Footer", icon: PanelBottom },
  { to: "/admin/logs", label: "Logs", icon: FileText },
  { to: "/admin/ai-analytics", label: "AI Analytics", icon: BarChart3 },
];

export default function AdminDashboard() {
  const navigate = useNavigate();

  const goHome = () => {
    navigate("/");
  };

  return (
    <div className="adminShell">
      <aside className="adminSidebar">
        <div className="adminBrand">
          <div className="adminBrandLogo">
            <Library size={34} />
          </div>

          <div>
            <h2>BookMind AI</h2>
            <p>Admin Panel</p>
          </div>
        </div>

        <nav className="adminNav">
          {adminLinks.map((link) => {
            const Icon = link.icon;

            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  isActive ? "adminNavLink active" : "adminNavLink"
                }
              >
                <Icon className="adminNavIcon" size={23} />
                <span>{link.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="adminProfile">
          <div className="adminAvatar">
            <UserRound size={28} />
          </div>

          <div className="adminProfileText">
            <strong>Admin</strong>
            <span>Administrator</span>
          </div>

          <button
            type="button"
            className="adminLogoutBtn"
            onClick={goHome}
            title="Go to home"
          >
            <LogOut size={22} />
          </button>
        </div>
      </aside>

      <main className="adminContent">
        <Outlet />
      </main>
    </div>
  );
}
