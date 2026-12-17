import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Flag, Disc3, ExternalLink, LayoutDashboard, LogOut, Menu, Music2, PanelLeftClose, PanelLeftOpen, Search, Settings, UserRound, Users, X } from "lucide-react";
import { getMediaUrl } from "../utils/mediaUrl";
import useAuth from "../contexts/useAuth";
import { toast } from "sonner";
import "./dashboard-layout.css";

const workspaceLinks = [
  ["/dashboard", "Tổng quan", LayoutDashboard], ["/dashboard/songs", "Quản lý bài hát", Music2],
  ["/dashboard/artists", "Nghệ sĩ", UserRound], ["/dashboard/albums", "Album", Disc3],
  ["/dashboard/users", "Quản lý người dùng", Users],
];

function StudioNavigation({ onNavigate }) {
  const { currentUser } = useAuth();
  return <nav className="dashboard-sidebar__menu" aria-label="Điều hướng quản trị">
    <span>WORKSPACE</span>
    {workspaceLinks.map(([path, label, Icon]) => <NavLink key={path} to={path} end onClick={onNavigate} title={label}>
      <Icon size={19} aria-hidden="true" /><span>{label}</span>
    </NavLink>)}
    {currentUser?.role === "admin" && <NavLink to="/dashboard/reports" onClick={onNavigate} title="Quản lý báo cáo"><Flag size={19}/><span>Quản lý báo cáo</span></NavLink>}
    <span>SYSTEM</span>
    <NavLink to="/settings" onClick={onNavigate} title="Cài đặt"><Settings size={19} aria-hidden="true" /><span>Cài đặt</span></NavLink>
    <Link to="/" onClick={onNavigate} title="Về website"><ExternalLink size={19} aria-hidden="true" /><span>Về website</span></Link>
  </nav>;
}

function StudioAvatar({ user, name }) {
  const [failedAvatar, setFailedAvatar] = useState(null);
  const avatar = getMediaUrl(user.avatar);
  return <span className="studio-account-mark" aria-hidden="true">
    {avatar && failedAvatar !== avatar
      ? <img src={avatar} alt="" onError={() => setFailedAvatar(avatar)} />
      : name.charAt(0).toUpperCase()}
  </span>;
}

function StudioAccountMenu({ user, name, role, signOut }) {
  const menu = useRef(null);
  const trigger = useRef(null);
  const close = () => { menu.current.open = false; };

  useEffect(() => {
    function dismissOutside(event) {
      if (menu.current.open && !menu.current.contains(event.target)) menu.current.open = false;
    }
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, []);

  return <details ref={menu} className="studio-account-menu" onKeyDown={event => {
    if (event.key !== "Escape" || !menu.current.open) return;
    event.preventDefault();
    close();
    trigger.current.focus();
  }}>
    <summary ref={trigger} aria-label="Tùy chọn tài khoản">
      <StudioAvatar user={user} name={name} />
      <span className="studio-account-trigger-copy"><strong>{name}</strong><small>{role}</small></span>
      <ChevronDown size={15} className="studio-account-chevron" aria-hidden="true" />
    </summary>
    <div className="studio-account-panel">
      <div className="studio-account-identity">
        <StudioAvatar user={user} name={name} />
        <div><strong>{name}</strong>{user.email && user.email !== name && <span>{user.email}</span>}<small>{role}</small></div>
      </div>
      <div className="studio-account-links">
        <Link to="/profile" onClick={close}><UserRound size={17} aria-hidden="true" /> Hồ sơ cá nhân</Link>
        <Link to="/settings" onClick={close}><Settings size={17} aria-hidden="true" /> Cài đặt</Link>
        <button type="button" onClick={() => { close(); trigger.current.focus(); void signOut(); }}><LogOut size={17} aria-hidden="true" /> Đăng xuất</button>
      </div>
    </div>
  </details>;
}

export default function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const drawer = useRef(null);
  const drawerTrigger = useRef(null);
  const { currentUser, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const current = workspaceLinks.find(([path]) => path === pathname);
  const accountLabel = { "/dashboard/reports": "Quản lý báo cáo", "/settings": "Bảo mật", "/profile": "Hồ sơ", "/favorites": "Nhạc đã thích" }[pathname];
  const name = currentUser?.username?.trim() || currentUser?.email || "Tài khoản";
  const role = currentUser?.role === "admin" ? "Quản trị viên" : "Người nghe";
  const close = () => drawer.current?.close();

  async function signOut() {
    try { await logout(); navigate("/", { replace: true }); }
    catch { toast.error("Không thể đăng xuất. Vui lòng thử lại."); }
  }

  return <div className="dashboard-layout" data-collapsed={collapsed}>
    <aside className="dashboard-sidebar">
      <Link className="studio-workspace" to="/" title="Về trang chủ"><Disc3 size={26} /><span><strong>Let’s Hear Studio</strong><small>Admin Workspace</small></span></Link>
      <StudioNavigation />
      {currentUser && <div className="studio-sidebar-account"><StudioAvatar user={currentUser} name={name} /><span><strong>{name}</strong><small>{role}</small></span></div>}
    </aside>
    <div className="dashboard-content">
      <header className="studio-topbar">
        <button type="button" className="studio-desktop-toggle" aria-label={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
          onClick={() => setCollapsed(value => !value)}>{collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}</button>
        <button ref={drawerTrigger} type="button" className="studio-mobile-toggle" aria-label="Mở menu quản trị" aria-haspopup="dialog" onClick={() => drawer.current.showModal()}><Menu size={21} /></button>
        <nav aria-label="Đường dẫn"><Link to="/dashboard">Studio</Link><span aria-current="page">{current?.[1] ?? accountLabel ?? "Quản trị"}</span></nav>
        <form role="search" onSubmit={event => {
          event.preventDefault();
          const q = new FormData(event.currentTarget).get("q").trim();
          navigate({ pathname: "/dashboard/songs", search: q ? `?${new URLSearchParams({ q })}` : "" });
        }}>
          <Search size={16} aria-hidden="true" /><input name="q" maxLength={100} type="search" aria-label="Tìm nhanh bài hát" placeholder="Tìm nhanh bài hát" />
        </form>
        {currentUser ? <StudioAccountMenu key={pathname} user={currentUser} name={name} role={role} signOut={signOut} /> : <Link to="/login">Đăng nhập</Link>}
      </header>
      <Outlet />
    </div>
    <dialog ref={drawer} className="studio-mobile-drawer" aria-label="Menu quản trị" onClose={() => drawerTrigger.current?.focus()}
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div><header><Link className="studio-workspace" to="/" title="Về trang chủ" onClick={close}><Disc3 size={26} /><strong>Let’s Hear Studio</strong></Link>
        <button type="button" autoFocus onClick={close} aria-label="Đóng menu"><X size={22} /></button></header><StudioNavigation onNavigate={close} /></div>
    </dialog>
  </div>;
}
