import { useEffect, useState } from "react";
import { Check, CircleCheck, LoaderCircle, MailCheck, RefreshCw, Send } from "lucide-react";
import useAuth from "../../contexts/useAuth";
import authApi from "../../services/authApi";
import { getErrorMessage } from "../../utils/errorHandler";

// Matches EMAIL_VERIFICATION_RESEND_COOLDOWN_MS on the server.
const resendDelay = 60_000;

function Resend({ until, disabled, onClick }) {
  const [now, setNow] = useState(() => Date.now());
  const remaining = Math.max(0, Math.ceil((until - now) / 1000));
  useEffect(() => {
    if (!until || until <= Date.now()) return;
    const timer = setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= until) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [until]);
  return <button type="button" className="space-link" disabled={disabled || remaining > 0} onClick={onClick}>
    {remaining ? `Gửi lại sau ${remaining}s` : "Gửi lại liên kết"}
  </button>;
}

export default function ProfileEmail({ user }) {
  const { changeEmail, refreshCurrentUser } = useAuth();
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [until, setUntil] = useState(0);
  const verified = user.isEmailVerified;
  const confirmed = pending && verified && pending === user.email?.toLowerCase();
  const address = pending || user.email;
  const same = draft.trim().toLowerCase() === user.email?.toLowerCase();

  async function request(action) {
    if (busy) return;
    setError("");
    setNotice("");
    setBusy(action);
    try {
      if (action === "check") {
        const account = await refreshCurrentUser();
        if (!account.isEmailVerified || account.email?.toLowerCase() !== address.toLowerCase()) {
          setNotice("Chưa nhận được xác nhận. Hãy mở liên kết trong hộp thư rồi kiểm tra lại.");
        } else if (!pending) setNotice("Địa chỉ email hiện tại đã được xác minh.");
      } else if (action === "resend") {
        const result = await authApi.resendVerification(address);
        setNotice(result.message || "Đã nhận yêu cầu gửi lại liên kết.");
        setUntil(Date.now() + resendDelay);
      } else {
        const newEmail = draft.trim().toLowerCase();
        await changeEmail({ currentEmail: user.email, newEmail });
        setPending(newEmail);
        setUntil(Date.now() + resendDelay);
        setDraft("");
      }
    } catch (reason) {
      setError(getErrorMessage(reason, "Không thể xử lý yêu cầu. Hãy thử lại."));
    } finally {
      setBusy("");
    }
  }

  return <section className="space-view space-email" aria-busy={!!busy}>
    <h2>Địa chỉ email</h2>
    <p className="space-current">Email hiện tại <strong>{user.email}</strong>
      {typeof verified === "boolean" && <span>{verified ? "Đã xác minh" : "Chưa xác minh"}</span>}
    </p>
    {confirmed ? <div className="space-confirm" role="status">
      <CircleCheck size={36} /><h3>Đã xác minh email mới</h3>
      <button className="space-link" onClick={() => { setPending(""); setNotice(""); }}>Thay đổi email</button>
    </div> : pending || !verified ? <div className="space-confirm">
      <div className="space-envelope"><MailCheck size={32} /><Check size={16} /></div>
      <h3 role="status">{pending ? "Đã gửi liên kết xác minh" : "Xác minh email hiện tại"}</h3>
      <p>{pending ? <>Mở liên kết trong thư gửi tới <strong>{address}</strong> để hoàn tất thay đổi. Email hiện tại vẫn được giữ cho đến khi bạn xác minh.</> :
        "Bạn cần xác minh email hiện tại trước khi đổi sang địa chỉ mới."}</p>
      <div className="space-actions">
        <button className="space-soft" disabled={!!busy} onClick={() => request("check")}>
          <RefreshCw size={16} className={busy === "check" ? "space-spin" : ""} /> Kiểm tra xác minh
        </button>
        <Resend key={until} until={until} disabled={!!busy} onClick={() => request("resend")} />
        {pending && <button className="space-link" disabled={!!busy} onClick={() => {
          setPending(""); setNotice(""); setError("");
        }}>Nhập địa chỉ khác</button>}
      </div>
    </div> : <form onSubmit={e => { e.preventDefault(); if (!same && draft.trim()) request("send"); }}>
      <label htmlFor="profile-new-email">Email mới</label>
      <input id="profile-new-email" type="email" autoComplete="email" required placeholder="tenban@example.com"
        aria-describedby="email-hint" aria-invalid={same} disabled={!!busy} value={draft}
        onChange={e => { setDraft(e.target.value); setError(""); setNotice(""); }} />
      <p id="email-hint">{same ? "Email mới phải khác email hiện tại." : "Chúng tôi sẽ gửi một liên kết đến địa chỉ mới. Email tài khoản chỉ thay đổi sau khi bạn xác minh."}</p>
      <button type="submit" className="space-primary" disabled={!draft.trim() || same || !!busy}>
        {busy === "send" ? <><LoaderCircle size={17} className="space-spin" /> Đang gửi…</> : <><Send size={16} /> Gửi liên kết xác minh</>}
      </button>
    </form>}
    {notice && <p className="space-feedback" role="status">{notice}</p>}
    {error && <p className="space-feedback" role="alert">{error}</p>}
  </section>;
}