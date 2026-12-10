import { AudioLines, CircleAlert, CircleCheck, X } from "lucide-react";
import { toast } from "sonner";
import "./music-toast.css";

const MusicToastCard = ({ id, tone, title, message, duration }) => {
  const StatusIcon = tone === "success" ? CircleCheck : CircleAlert;

  return (
    <article
      className={`music-toast music-toast--${tone}`}
      role={tone === "error" ? "alert" : "status"}
      aria-live={tone === "error" ? "assertive" : "polite"}
      style={{ "--music-toast-duration": `${duration}ms` }}
    >
      <div className="music-toast__art" aria-hidden="true">
        <div className="music-toast__record">
          <AudioLines size={21} strokeWidth={1.8} />
        </div>
        <span className="music-toast__status-icon">
          <StatusIcon size={15} strokeWidth={2.5} />
        </span>
      </div>

      <div className="music-toast__content">
        <div className="music-toast__eyebrow">
          <span className="music-toast__live-dot" />
          LET&apos;S HEAR <span>·</span> {tone === "success" ? "HOÀN TẤT" : "CẦN CHÚ Ý"}
        </div>
        <strong className="music-toast__title">{title}</strong>
        <p className="music-toast__message">{message}</p>
        <div className="music-toast__equalizer" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((bar) => (
            <i key={bar} />
          ))}
        </div>
      </div>

      <button
        className="music-toast__close"
        type="button"
        aria-label="Đóng thông báo"
        onClick={() => toast.dismiss(id)}
      >
        <X size={15} />
      </button>
      <span className="music-toast__progress" aria-hidden="true" />
    </article>
  );
};

export default MusicToastCard;
