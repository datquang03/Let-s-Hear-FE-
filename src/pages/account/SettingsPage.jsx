import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check, Circle, CircleCheck, Eye, EyeOff, LoaderCircle, LockKeyhole, RotateCcw, ShieldCheck } from "lucide-react";
import FavoritesPrivacy from "./FavoritesPrivacy";
import useAuth from "../../contexts/useAuth";
import { getErrorMessage } from "../../utils/errorHandler";
import AccountLayout from "./AccountLayout";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import "./settings-page.css";

const unsupported = /[^A-Za-z0-9@$!%*?&]/;
const requirements = [
  ["Ít nhất 8 ký tự", value => value.length >= 8],
  ["Có chữ hoa (A–Z)", value => /[A-Z]/.test(value)],
  ["Có chữ thường (a–z)", value => /[a-z]/.test(value)],
  ["Có chữ số (0–9)", value => /[0-9]/.test(value)],
  ["Ký tự đặc biệt chỉ dùng @$!%*?&", value => /[@$!%*?&]/.test(value) && !unsupported.test(value)],
];

function PasswordField({ name, label, value, change, error, match, children }) {
  const [visible, setVisible] = useState(false);
  const [touched, setTouched] = useState(false);
  const id = "settings-" + name;
  const current = name === "current-password";
  const message = error || (touched && !value ? "Vui lòng nhập " + label.toLowerCase() + "." : "");
  return <div className="security-field">
    <label htmlFor={id}>{label}</label>
    <div className="security-input" data-invalid={!!message}>
      <LockKeyhole size={18} aria-hidden="true" />
      <input id={id} name={name} type={visible ? "text" : "password"} required
        autoComplete={current ? "current-password" : "new-password"}
        minLength={current ? undefined : 8} spellCheck={false} autoCapitalize="none"
        aria-invalid={!!message} aria-describedby={id + "-feedback" + (children ? " security-rules" : "")}
        value={value} onBlur={() => setTouched(true)} onChange={event => change(event.target.value)} />
      <button type="button" aria-label={(visible ? "Ẩn " : "Hiện ") + label.toLowerCase()}
        aria-controls={id} onClick={() => setVisible(!visible)}>
        {visible ? <EyeOff size={19} /> : <Eye size={19} />}
      </button>
    </div>
    <div id={id + "-feedback"} aria-live="polite">
      {message ? <p className="security-warning">{message}</p> : match &&
        <p className="security-match"><CircleCheck size={16} /> Mật khẩu trùng khớp</p>}
    </div>
    {children}
  </div>;
}

function Requirements({ checks }) {
  const count = checks.filter(Boolean).length;
  return <div className="security-rules" id="security-rules">
    <div aria-live="polite" aria-atomic="true">Yêu cầu mật khẩu <strong>{count}/{checks.length}</strong></div>
    <div className="security-meter" aria-hidden="true" data-ready={count === checks.length}>
      {requirements.map(([label], index) => <i key={label} data-filled={index < count} />)}
    </div>
    <ul>{requirements.map(([label], index) =>
      <li key={label} data-met={checks[index]}>
        {checks[index] ? <CircleCheck size={16} aria-label="Đạt" /> : <Circle size={15} aria-label="Chưa đạt" />}
        {label}
      </li>)}</ul>
  </div>;
}

function ChangePassword({ user }) {
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [result, setResult] = useState(null);
  const [reset, setReset] = useState(0);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const checks = requirements.map(([, test]) => test(next));
  const invalidChars = unsupported.test(next);
  const same = !!next && next === current;
  const matches = !!confirm && confirm === next;
  const valid = current && checks.every(Boolean) && !same && matches;

  useEffect(() => {
    const viewport = window.visualViewport;
    function revealInput() {
      const input = document.activeElement;
      if (input?.matches(".security-input input")) input.scrollIntoView({ block: "center", behavior: "instant" });
    }
    viewport?.addEventListener("resize", revealInput);
    return () => viewport?.removeEventListener("resize", revealInput);
  }, []);

  const change = setter => value => {
    setter(value);
    setResult(null);
  };

  async function submit(event) {
    event.preventDefault();
    if (!valid || pending.current) return;
    pending.current = true;
    setSaving(true);
    setResult(null);
    try {
      const response = await changePassword({ currentPassword: current, newPassword: next });
      setCurrent("");
      setNext("");
      setConfirm("");
      setReset(value => value + 1);
      setResult({ success: true, message: response?.message || "Đổi mật khẩu thành công." });
    } catch (reason) {
      const message = getErrorMessage(reason, "Không thể đổi mật khẩu. Vui lòng thử lại.");
      setResult({ message, current: /mật khẩu hiện tại không đúng/i.test(message) });
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return <section className="space-view security-view" aria-labelledby="security-title">
    <h2 id="security-title">Đổi mật khẩu</h2>
    <form onSubmit={submit} method="post" aria-busy={saving}>
      <input type="text" hidden readOnly autoComplete="username" name="username" value={user.username || user.email || ""} />
      <fieldset key={reset} disabled={saving}>
        <PasswordField name="current-password" label="Mật khẩu hiện tại" value={current}
          change={change(setCurrent)} error={result?.current ? result.message : ""} />
        <PasswordField name="new-password" label="Mật khẩu mới" value={next} change={change(setNext)}
          error={invalidChars ? "Chỉ dùng chữ A–Z, a–z, số 0–9 và @$!%*?&." : same ? "Mật khẩu mới phải khác mật khẩu hiện tại." : ""}>
          <Requirements checks={checks} />
        </PasswordField>
        <PasswordField name="confirm-password" label="Xác nhận mật khẩu mới" value={confirm}
          change={change(setConfirm)} match={matches} error={confirm && !matches ? "Mật khẩu xác nhận chưa trùng khớp." : ""} />
      </fieldset>
      <div className="security-submit">
        <button className="space-primary" type="submit" disabled={!valid || saving}>
          {saving ? <><LoaderCircle size={18} className="space-spin" /> Đang cập nhật...</> :
            <><ShieldCheck size={18} /> Cập nhật mật khẩu</>}
        </button>
        <div aria-live="polite">
          {result && !result.current && <p className="space-feedback" role={result.success ? "status" : "alert"}>
            {result.success && <Check size={20} />}{result.message}
          </p>}
        </div>
      </div>
    </form>
    <div className="security-recovery">
      <p>Quên mật khẩu hoặc đăng nhập bằng Google và chưa có mật khẩu?</p>
      <Link className="space-link" to="/forgot-password">Đặt lại qua email <ArrowUpRight size={16} /></Link>
    </div>
  </section>;
}

export default function SettingsPage() {
  const { currentUser } = useAuth();
  const { activeSource, playbackSettings, updatePlaybackSettings } = useMusicPlayer();
  return <AccountLayout active="security">
    <section className="space-view playback-settings" aria-labelledby="playback-title">
      <header className="playback-settings__header">
        <div><span className="playback-settings__eyebrow">PLAYER SETTINGS</span><h2 id="playback-title">Phát nhạc</h2>
          <p>Tùy chỉnh cách chuyển bài và hiệu ứng khi nghe.</p></div>
        <button className="playback-settings__reset" type="button" onClick={() => updatePlaybackSettings({ quality:"ORIGINAL", normalization:"TRACK", enabled:true, seconds:5, gapless:true, motion:true })}>
          <RotateCcw size={16} aria-hidden="true"/> Khôi phục mặc định
        </button>
      </header>
      <div className="playback-settings__toggles">
        <label className="playback-settings__option">Chất lượng
          <select style={{colorScheme:"dark", background:"#272435", color:"white", padding:8, borderRadius:10}} value={playbackSettings.quality} onChange={e => updatePlaybackSettings({ quality:e.target.value })}>
            <option value="ORIGINAL">Bản gốc</option><option value="DATA_SAVER">Tiết kiệm</option>
            <option value="STANDARD">Tiêu chuẩn</option><option value="HIGH">Cao</option>
          </select>
        </label>
        <label className="playback-settings__option">Cân bằng âm lượng
          <select style={{colorScheme:"dark", background:"#272435", color:"white", padding:8, borderRadius:10}} value={playbackSettings.normalization} onChange={e => updatePlaybackSettings({ normalization:e.target.value })}>
            <option value="TRACK">Theo bài</option><option value="ALBUM">Theo album</option><option value="OFF">Tắt</option>
          </select>
        </label>
        {activeSource && <small>Nguồn phát {activeSource.quality} · Có sẵn {activeSource.availableQualities?.join(", ")} · Mức đề xuất {activeSource.normalization?.mode}</small>}
        <label className="playback-settings__option">
          <span><strong>Bật Crossfade</strong><small>Chuyển mượt giữa hai bài hát.</small></span>
          <input type="checkbox" checked={playbackSettings.enabled} onChange={e => updatePlaybackSettings({ enabled:e.target.checked })} />
        </label>
        <label className="playback-settings__option">
          <span><strong>Gapless Playback</strong><small>Phát liền mạch, không ngắt quãng.</small></span>
          <input type="checkbox" checked={playbackSettings.gapless} onChange={e => updatePlaybackSettings({ gapless:e.target.checked })} />
        </label>
        <label className="playback-settings__option">
          <span><strong>Hiệu ứng chuyển bài</strong><small>Hiển thị chuyển động trong trình phát.</small></span>
          <input type="checkbox" checked={playbackSettings.motion} onChange={e => updatePlaybackSettings({ motion:e.target.checked })} />
        </label>
      </div>
      <div className="playback-settings__range" data-disabled={!playbackSettings.enabled}>
        <div><label htmlFor="crossfade-duration">Thời lượng Crossfade</label><output htmlFor="crossfade-duration">{playbackSettings.seconds} giây</output></div>
        <input id="crossfade-duration" type="range" min="0" max="12" step="1" value={playbackSettings.seconds} disabled={!playbackSettings.enabled}
          onChange={e => updatePlaybackSettings({ seconds:Number(e.target.value) })} />
        <div className="playback-settings__range-scale"><span>0 giây</span><span>12 giây</span></div>
      </div>
    </section>
    <section className="space-view">
      <h2>Quyền riêng tư</h2>
      <FavoritesPrivacy />
    </section>
    <ChangePassword key={currentUser._id} user={currentUser} />
  </AccountLayout>;
}
