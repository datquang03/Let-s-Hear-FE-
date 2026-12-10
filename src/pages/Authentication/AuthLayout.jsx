import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, AudioLines, Disc3, Eye, EyeOff, KeyRound, MailCheck, RotateCcw, ShieldCheck, UserPlus } from "lucide-react";
import "./auth.css";

const ARTWORK = {
  login: { Icon: AudioLines, title: "Bật nhạc lên,", accent: "theo cách của bạn." },
  register: { Icon: UserPlus, title: "Tìm giai điệu", accent: "của riêng bạn." },
  recovery: { Icon: RotateCcw, title: "Quay lại với", accent: "giai điệu của bạn." },
  otp: { Icon: ShieldCheck, title: "Nối lại nhịp", accent: "của bạn." },
  email: { Icon: MailCheck, title: "Một bước nữa,", accent: "rồi bật nhạc." },
  password: { Icon: KeyRound, title: "Đổi mật khẩu,", accent: "tiếp tục nghe." },
};
const BARS = [16, 28, 44, 35, 66, 48, 77, 100, 62, 84, 47, 68, 35, 52, 29, 19];

function AuthArtwork({ variant }) {
  const { Icon, title, accent } = ARTWORK[variant];
  return (
    <aside className="auth-art" aria-hidden="true">
      <div className="auth-art__copy"><p>{title}<br /><em>{accent}</em></p></div>
      <div className="auth-art__deck">
        <div className="auth-art__orbit" />
        <div className="auth-art__vinyl"><span><Disc3 size={30} /></span></div>
        <div className="auth-art__badge"><Icon size={24} /></div>
        <div className="auth-art__wave">
          {BARS.map((height, index) => (
            <i key={index} style={{ "--bar-height": height + "%", "--bar-delay": index * -.09 + "s" }} />
          ))}
        </div>
      </div>
    </aside>
  );
}

export default function AuthLayout({ variant = "login", panelTitle, panelDescription, showBack = true, children }) {
  const { Icon } = ARTWORK[variant];
  return (
    <main className={"auth-page auth-page--" + variant}>
      <div className="auth-shell">
        <header className="auth-brand">
          <Link className="auth-brand__logo" to="/"><Disc3 size={26} aria-hidden="true" /> Let&apos;s Hear</Link>
          <Link className="auth-brand__home" to="/">Trang chủ <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </header>
        <div className="auth-stage">
          <AuthArtwork variant={variant} />
          <section className="auth-card" aria-labelledby="auth-heading">
            <div className="auth-card__content">
              {showBack && <Link className="auth-back" to="/login"><ArrowLeft size={16} aria-hidden="true" /> Quay lại đăng nhập</Link>}
              <header className="auth-card__heading">
                <span className="auth-card__icon"><Icon size={23} aria-hidden="true" /></span>
                <h1 id="auth-heading">{panelTitle}</h1>
                <p>{panelDescription}</p>
              </header>
              {children}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

export function AuthField({ id, label, type = "text", placeholder, autoComplete, icon: Icon, required = true, minLength }) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";

  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className="auth-field__control">
        {Icon && <Icon className="auth-field__icon" size={18} strokeWidth={1.8} aria-hidden="true" />}
        <input
          id={id}
          name={id}
          type={isPassword && visible ? "text" : type}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          minLength={minLength}
        />
        {isPassword && (
          <button className="auth-field__toggle" type="button" onClick={() => setVisible((current) => !current)}
            aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}>
            {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        )}
      </div>
    </div>
  );
}

export function AuthSubmit({ children, disabled = false }) {
  return (
    <button className="auth-submit" type="submit" disabled={disabled}>
      <span>{children}</span><ArrowUpRight size={19} aria-hidden="true" />
    </button>
  );
}
