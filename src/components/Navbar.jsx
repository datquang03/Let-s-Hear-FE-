import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink, useNavigate, useSearchParams } from "react-router-dom";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  ChevronDown,
  ChevronRight,
  Disc3,
  Heart,
  House,
  Library,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Music2,
  Search,
  Settings,
  UserRound,
  UserRoundPlus,
  X,
} from "lucide-react";
import useAuth from "../contexts/useAuth";
import { notifySuccess } from "./musicToastService";
import { handleApiError } from "../utils/errorHandler";
import { getMediaUrl } from "../utils/mediaUrl";
import NotificationBell from "./NotificationBell";
import "./navbar.css";

const NAV_LINKS = [
  { label: "Trang chủ", href: "/", icon: House },
  { label: "Bài hát", href: "/songs", icon: Music2 },
  { label: "Thư viện", href: "/library", icon: Library },
  { label: "Album", href: "/albums", icon: Disc3 },
  { label: "Tìm kiếm", href: "/search", icon: Search },
];

const USER_MENU_LINKS = [
  { label: "Hồ sơ", href: "/profile", icon: UserRound },
  { label: "Danh sách nhạc đã thích", href: "/favorites", icon: Heart },
  { label: "Nghe chung", href: "/rooms", icon: Music2 },
  { label: "Cài đặt", href: "/settings", icon: Settings },
];

const ADMIN_MENU_LINKS = [
  { label: "Bảng điều khiển", href: "/dashboard", icon: LayoutDashboard },
  ...USER_MENU_LINKS,
];

const getRoleLabel = (role) => {
  if (role === "admin") return "Quản trị viên";
  return "Người nghe";
};

const UserAvatar = ({ user }) => {
  const [failedAvatar, setFailedAvatar] = useState(null);
  const avatar = getMediaUrl(user.avatar);
  const initial = user.username?.trim().charAt(0).toUpperCase() || "U";
  const imageFailed = avatar && failedAvatar === avatar;

  return (
    <span className="site-avatar" aria-hidden="true">
      {avatar && !imageFailed ? (
        <img src={avatar} alt="" onError={() => setFailedAvatar(avatar)} />
      ) : (
        <span>{initial}</span>
      )}
    </span>
  );
};

const Navbar = ({ compact = false, sticky = false }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { currentUser, isLoading, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const centerRef = useRef(null);
  const navLinksRef = useRef(null);
  const searchToggleRef = useRef(null);
  const searchFormRef = useRef(null);
  const searchInputRef = useRef(null);
  const searchLineRef = useRef(null);
  const searchTimeline = useRef(null);
  const accountMenuRef = useRef(null);
  const mobileToggleRef = useRef(null);
  const [searchTerm, setSearchTerm] = useState("");
  const accountLinks =
    currentUser?.role === "admin" ? ADMIN_MENU_LINKS : USER_MENU_LINKS;

  useGSAP(
    () => {
      if (compact) return;
      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const duration = reducedMotion ? 0.01 : 0.34;
      const timeline = gsap.timeline({
        paused: true,
        onComplete: () => searchInputRef.current?.focus(),
        onReverseComplete: () => searchToggleRef.current?.focus(),
      });

      timeline
        .to(
          navLinksRef.current,
          {
            autoAlpha: 0,
            width: 0,
            gap: 0,
            scale: 0.9,
            duration,
            ease: "power2.inOut",
          },
          0,
        )
        .to(
          searchToggleRef.current,
          {
            autoAlpha: 0,
            width: 0,
            marginLeft: 0,
            paddingLeft: 0,
            paddingRight: 0,
            duration: duration * 0.8,
            ease: "power2.in",
          },
          0,
        )
        .fromTo(
          searchFormRef.current,
          { autoAlpha: 0, scaleX: 0 },
          {
            autoAlpha: 1,
            scaleX: 1,
            duration: reducedMotion ? 0.01 : 0.48,
            ease: "power3.out",
          },
          0.04,
        )
        .fromTo(
          searchInputRef.current,
          { autoAlpha: 0, x: 10 },
          {
            autoAlpha: 1,
            x: 0,
            duration: reducedMotion ? 0.01 : 0.28,
            ease: "power2.out",
          },
          0.15,
        )
        .to(
          searchLineRef.current,
          {
            scaleX: 1,
            duration: reducedMotion ? 0.01 : 0.46,
            ease: "power3.out",
          },
          0.1,
        );

      searchTimeline.current = timeline;
    },
    { scope: centerRef, dependencies: [compact], revertOnUpdate: true },
  );

  useEffect(() => {
    const closeAccountMenu = (event) => {
      if (!accountMenuRef.current?.contains(event.target)) {
        accountMenuRef.current?.removeAttribute("open");
      }
    };
    const closeAccountMenuOnEscape = (event) => {
      if (event.key === "Escape") {
        accountMenuRef.current?.removeAttribute("open");
      }
    };

    document.addEventListener("pointerdown", closeAccountMenu);
    document.addEventListener("keydown", closeAccountMenuOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeAccountMenu);
      document.removeEventListener("keydown", closeAccountMenuOnEscape);
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const mobileViewport = window.matchMedia("(max-width: 760px)");
    const closeOnResize = (event) => {
      if (!event.matches) setMobileMenuOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key !== "Escape") return;
      setMobileMenuOpen(false);
      mobileToggleRef.current?.focus();
    };

    mobileViewport.addEventListener("change", closeOnResize);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      mobileViewport.removeEventListener("change", closeOnResize);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileMenuOpen]);

  const handleLogout = async () => {
    try {
      await logout();
      setMobileMenuOpen(false);
      notifySuccess("Đã đăng xuất", "Hẹn gặp lại bạn trên Let's Hear.");
      navigate("/login");
    } catch (error) {
      handleApiError(error, "Không thể đăng xuất. Vui lòng thử lại.");
    }
  };

  const closeMobileMenu = () => setMobileMenuOpen(false);
  const closeSearch = () => {
    setSearchOpen(false);
    searchTimeline.current?.reverse();
  };
  const submitSearch = (event) => {
    event.preventDefault();
    const query = searchTerm.trim();
    closeSearch();
    navigate({ pathname: "/search", search: query ? `?${new URLSearchParams({ q: query })}` : "" });
  };
  const toggleSearch = () => {
    setMobileMenuOpen(false);
    accountMenuRef.current?.removeAttribute("open");
    if (searchOpen) {
      closeSearch();
      return;
    }

    setSearchTerm(searchParams.get("q") || "");
    setSearchOpen(true);
    searchTimeline.current?.play();
  };
  const handleAccountToggle = (event) => {
    if (event.currentTarget.open) closeMobileMenu();
    if (event.currentTarget.open && searchOpen) {
      closeSearch();
    }
  };
  const closeAccountMenu = (event) => {
    event.currentTarget.closest(".site-account")?.removeAttribute("open");
  };

  return (
    <header className={`nav site-nav${compact ? " site-nav--compact" : ""}${sticky ? " site-nav--sticky" : ""}${searchOpen ? " site-nav--search-open" : ""}`}>
      <Link className="site-brand" to="/" onClick={closeMobileMenu} aria-label="Trang chủ Let’s Hear">
        <Disc3 size={26} aria-hidden="true" />
        {!compact && <span>Let's Hear</span>}
      </Link>

      {!compact && <div className="site-nav__center" ref={centerRef}>
        <nav
          className="site-nav__links"
          aria-label="Điều hướng chính"
          aria-hidden={searchOpen}
          ref={navLinksRef}
        >
          {NAV_LINKS.map((link) => (
            <NavLink key={link.href} to={link.href} end={link.href === "/"}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <button
          ref={searchToggleRef}
          className="site-search-toggle"
          type="button"
          aria-label="Tìm kiếm bài hát"
          aria-expanded={searchOpen}
          onClick={toggleSearch}
        >
          <Search size={19} aria-hidden="true" />
        </button>
        <form
          ref={searchFormRef}
          className="site-search"
          role="search"
          aria-label="Tìm bài hát"
          aria-hidden={!searchOpen}
          onSubmit={submitSearch}
        >
          <Search className="site-search__icon" size={18} aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchTerm}
            disabled={!searchOpen}
            onChange={(event) => setSearchTerm(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") toggleSearch();
            }}
            placeholder="Tìm bài hát, nghệ sĩ..."
            maxLength={100}
            aria-label="Tìm bài hát hoặc nghệ sĩ"
          />
          <button className="site-search__close" type="submit" disabled={!searchOpen} aria-label="Tìm kiếm">
            <Search size={17} aria-hidden="true" />
          </button>
          <span
            className="site-search__line"
            ref={searchLineRef}
            aria-hidden="true"
          />
          <button
            className="site-search__close"
            type="button"
            disabled={!searchOpen}
            aria-label="Đóng tìm kiếm"
            onClick={toggleSearch}
          >
            <X size={17} aria-hidden="true" />
          </button>
        </form>
      </div>}

      <div className="site-nav__actions">
        {currentUser && <NotificationBell key={currentUser._id ?? currentUser.id} />}
        {isLoading ? (
          <span className="site-auth-loading" role="status">
            Đang tải tài khoản...
          </span>
        ) : currentUser ? (
          <details
            className="site-account"
            ref={accountMenuRef}
            onToggle={handleAccountToggle}
          >
            <summary aria-label={`Tài khoản ${currentUser.username}`}>
              <UserAvatar user={currentUser} />
              <span className="site-account__identity">
                <strong>{currentUser.username}</strong>
                <small>{getRoleLabel(currentUser.role)}</small>
              </span>
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div className="site-account__menu">
              <div className="site-account__profile">
                <UserAvatar user={currentUser} />
                <div className="site-account__profile-copy">
                  <span className="site-account__eyebrow">TÀI KHOẢN CỦA BẠN</span>
                  <strong>{currentUser.username}</strong>
                  <span>{currentUser.email}</span>
                  <small>{getRoleLabel(currentUser.role)}</small>
                </div>
              </div>
              <p className="site-account__menu-label">KHÔNG GIAN CỦA BẠN</p>
              <nav
                className="site-account__items"
                aria-label="Điều hướng tài khoản"
              >
                {accountLinks.map(({ label, href, icon: Icon }) => (
                  <Link
                    key={href}
                    to={href}
                    onClick={closeAccountMenu}
                  >
                    <span className="site-account__item-icon">
                      <Icon size={17} aria-hidden="true" />
                    </span>
                    <span className="site-account__item-label">{label}</span>
                    <ChevronRight
                      className="site-account__item-arrow"
                      size={16}
                      aria-hidden="true"
                    />
                  </Link>
                ))}
              </nav>
              <button type="button" onClick={handleLogout}>
                <span className="site-account__logout-icon">
                  <LogOut size={16} aria-hidden="true" />
                </span>
                <span>Đăng xuất</span>
              </button>
            </div>
          </details>
        ) : (
          <div className="site-auth-links">
            <Link to="/login" className="site-login">
              Đăng nhập
            </Link>
            {!compact && <Link to="/register" className="site-register">
              Tạo tài khoản
            </Link>}
          </div>
        )}

        {!compact && <button
          ref={mobileToggleRef}
          className="site-menu-toggle"
          type="button"
          aria-label={mobileMenuOpen ? "Đóng menu" : "Mở menu"}
          aria-expanded={mobileMenuOpen}
          aria-controls="site-mobile-menu"
          onClick={() => {
            accountMenuRef.current?.removeAttribute("open");
            setMobileMenuOpen((isOpen) => !isOpen);
          }}
        >
          <Menu size={21} aria-hidden="true" />
          <X size={21} aria-hidden="true" />
        </button>}
      </div>

      {!compact && createPortal(
        <div
          className={`site-mobile-backdrop${mobileMenuOpen ? " is-open" : ""}`}
          aria-hidden="true"
          onClick={() => {
            closeMobileMenu();
            mobileToggleRef.current?.focus();
          }}
        />,
        document.body,
      )}

      {!compact && <nav
        id="site-mobile-menu"
        className={`site-mobile-menu${mobileMenuOpen ? " is-open" : ""}`}
        aria-hidden={!mobileMenuOpen}
        aria-label="Điều hướng trên di động"
        inert={!mobileMenuOpen}
      >
        {NAV_LINKS.map(({ label, href, icon: Icon }) => (
          <NavLink key={href} to={href} end={href === "/"} onClick={closeMobileMenu}>
            <Icon size={18} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
        {!isLoading && !currentUser && (
          <>
            <Link className="site-mobile-menu__login" to="/login" onClick={closeMobileMenu}>
              <LogIn size={18} aria-hidden="true" />
              Đăng nhập
            </Link>
            <Link className="site-mobile-menu__register" to="/register" onClick={closeMobileMenu}>
              <UserRoundPlus size={18} aria-hidden="true" />
              Tạo tài khoản
            </Link>
          </>
        )}
        {currentUser && (
          <>
            {accountLinks.map(({ label, href, icon: Icon }) => (
              <Link
                key={href}
                to={href}
                onClick={closeMobileMenu}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </Link>
            ))}
            <button type="button" onClick={handleLogout}>
              <LogOut size={16} aria-hidden="true" />
              Đăng xuất
            </button>
          </>
        )}
      </nav>}
    </header>
  );
};

export default Navbar;
