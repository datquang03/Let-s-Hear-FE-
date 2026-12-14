import { useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { AudioLines, LockKeyhole, Mail, Shield, ShieldCheck, UserRound } from "lucide-react";
import gsap from "gsap";
import "./profile-page.css";

function AccountHeader({ security }) {
  if (security) return <header className="space-hero security-hero">
    <div className="space-sound" aria-hidden="true">
      <div className="security-orbit">
        <i /><i /><i />
        <div className="security-emblem"><Shield strokeWidth={1.1} /><LockKeyhole strokeWidth={1.6} /></div>
      </div>
    </div>
    <p><AudioLines size={16} /> LET'S HEAR / ACCOUNT SECURITY</p>
    <h1>Bảo vệ không gian <em>của riêng bạn.</em></h1>
    <span>Quản lý mật khẩu và bảo mật tài khoản.</span>
  </header>;
  return <header className="space-hero">
    <div className="space-sound" aria-hidden="true">
      <div className="space-disc"><i><AudioLines /></i></div>
      <svg viewBox="0 0 1200 260" preserveAspectRatio="none">
        {Array.from({ length: 19 }, (_, i) =>
          <path key={i} d={`M-20 ${215 + i * 4} C420 ${290 - i * 5} 560 ${235 + i * 5} 780 ${127 + i * 5} S1120 ${280 - i * 11} 1260 ${66 + i * 6}`} />)}
      </svg>
      {Array.from({ length: 12 }, (_, i) => <b key={i} style={{ left: (37 + i * 5) + "%", top: (12 + i * 31 % 78) + "%", animationDelay: -i + "s" }} />)}
    </div>
    <p><AudioLines size={16} /> LET'S HEAR / YOUR SPACE</p>
    <h1>Không gian của <em>riêng bạn.</em></h1>
    <span>Âm nhạc, cá tính và những giai điệu bạn yêu.</span>
  </header>;
}

const destinations = [
  { id: "profile", to: "/profile", Icon: UserRound, label: "Hồ sơ cá nhân", short: "Hồ sơ" },
  { id: "email", to: "/profile?tab=email", Icon: Mail, label: "Địa chỉ email", short: "Email" },
  { id: "security", to: "/settings", Icon: ShieldCheck, label: "Bảo mật tài khoản", short: "Bảo mật" },
];

function AccountNavigation({ active }) {
  return <nav className="space-nav" aria-label="Quản lý tài khoản" data-active={active}>
    {destinations.map(({ id, to, Icon, label, short }) =>
      <Link key={id} to={to} aria-label={label} aria-current={active === id ? "page" : undefined}>
        <Icon size={19} aria-hidden="true" /><span>{label}</span><span>{short}</span>
      </Link>)}
  </nav>;
}

export default function AccountLayout({ active, identity, children }) {
  const security = active === "security";
  const root = useRef(null);
  useLayoutEffect(() => {
    const node = root.current;
    const navbar = document.querySelector(".site-nav");
    const size = new ResizeObserver(() => {
      node.style.setProperty("--nav-height", navbar.offsetHeight + "px");
    });
    if (navbar) size.observe(navbar);
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const select = gsap.utils.selector(node);
      gsap.timeline({ defaults: { ease: "power3.out", duration: .55 } })
        .from(select(".space-hero"), { clipPath: "inset(0 0 25% 0 round 26px)", opacity: 0 })
        .from(select(".space-hero > :not(.space-sound)"), { y: 18, opacity: 0, stagger: .07 }, .07)
        .from(select(security ? ".security-emblem" : ".space-avatar"), { scale: .77, opacity: 0, clearProps: "transform" }, .12)
        .from(select(".space-nav > *"), { x: -8, opacity: 0, stagger: .06 }, .18);
      if (security) gsap.from(select(".security-field"), { y: 10, opacity: 0, stagger: .07, duration: .36, clearProps: "transform,opacity" });
      if (!matchMedia("(hover:hover) and (pointer:fine)").matches) return;
      const hero = select(".space-hero")[0];
      const shift = gsap.quickTo(select(".space-sound")[0], "x", { duration: .8 });
      const move = e => shift((e.clientX - hero.getBoundingClientRect().left - hero.clientWidth / 2) * .022);
      const reset = () => shift(0);
      hero.addEventListener("pointermove", move);
      hero.addEventListener("pointerleave", reset);
      return () => {
        hero.removeEventListener("pointermove", move);
        hero.removeEventListener("pointerleave", reset);
      };
    });
    return () => { size.disconnect(); media.revert(); };
  }, [security]);

  return <main className="personal-space" ref={root}>
    <div className="space-wrap">
      <AccountHeader security={security} />
      {identity}
      <div className="space-layout">
        <AccountNavigation active={active} />
        <div className="space-panel">{children}</div>
      </div>
    </div>
  </main>;
}