import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { ChevronDown, LayoutDashboard, Library, Search } from "lucide-react";
import Navbar from "../components/Navbar";
import "./dashboard-layout.css";

export default function DashboardLayout() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <Navbar compact />
      <div className="dashboard-layout">
        <aside className={`dashboard-sidebar${menuOpen ? " is-open" : ""}`}>
          <button className="dashboard-sidebar__toggle" type="button"
            aria-expanded={menuOpen} aria-controls="dashboard-menu" onClick={() => setMenuOpen((open) => !open)}>
            <LayoutDashboard size={19} aria-hidden="true" /> Điều hướng quản trị <ChevronDown size={17} aria-hidden="true" />
          </button>
          <nav id="dashboard-menu" className="dashboard-sidebar__menu" aria-label="Điều hướng quản trị">
            <span>QUẢN TRỊ</span>
            <NavLink to="/dashboard" end onClick={() => setMenuOpen(false)}><LayoutDashboard size={19} aria-hidden="true" /> Quản lý bài hát</NavLink>
            <span>KHÁM PHÁ</span>
            <Link to="/songs"><Library size={19} aria-hidden="true" /> Thư viện bài hát</Link>
            <Link to="/search"><Search size={19} aria-hidden="true" /> Tìm kiếm</Link>
          </nav>
        </aside>
        <Outlet />
      </div>
    </>
  );
}
