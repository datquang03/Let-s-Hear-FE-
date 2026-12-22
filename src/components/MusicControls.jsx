import { useId, useRef, useState } from "react";
import { Pause, Play, Repeat, Repeat1, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from "lucide-react";
import { useMusicPlayer, usePosition } from "../contexts/musicPlayerContext";
import { formatPlaybackTime } from "../utils/formatPlaybackTime";
import "./music-player.css";

export function MusicTransport({ active = true, onPlay, onSkip, repeatFirst = false }) {
  const { playing, hasPrevious, hasNext, repeat, repeatMode, toggleRepeat } = useMusicPlayer();
  const repeatButton = (
    <button type="button" onClick={toggleRepeat} aria-pressed={repeat} aria-label={repeatMode === "ALL" ? "Lặp toàn bộ" : repeatMode === "ONE" ? "Lặp một bài" : "Tắt lặp"} title={repeatMode === "ALL" ? "Lặp toàn bộ" : repeatMode === "ONE" ? "Lặp một bài" : "Tắt lặp"}>{repeatMode === "ONE" ? <Repeat1 size={19}/> : <Repeat size={19}/>}</button>
  );
  return (
    <div className="music-transport">
      {repeatFirst && repeatButton}
      <button type="button" onClick={() => onSkip(-1)} disabled={!active || !hasPrevious} aria-label="Bài trước" title="Bài trước"><SkipBack size={19} /></button>
      <button className="music-transport__play" type="button" onClick={onPlay} aria-label={active && playing ? "Tạm dừng" : "Phát bài hát"}>
        {active && playing ? <Pause size={21} fill="currentColor" /> : <Play size={21} fill="currentColor" />}
      </button>
      <button type="button" onClick={() => onSkip(1)} disabled={!active || !hasNext} aria-label="Bài tiếp theo" title="Bài tiếp theo"><SkipForward size={19} /></button>
      {!repeatFirst && repeatButton}
    </div>
  );
}

export function MusicVolume() {
  const { volume, muted, changeVolume, toggleMute } = useMusicPlayer();
  const silent = muted || volume === 0;
  const VolumeIcon = silent ? VolumeX : volume <= .5 ? Volume1 : Volume2;
  const panelId = useId();
  const trigger = useRef(null);
  const [open, setOpen] = useState(false);
  const percent = Math.round(volume * 100);
  const updateVolume = (event) => changeVolume(Number(event.currentTarget.value) / 100);
  return (
    <div
      className="music-volume"
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setOpen(true); }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") setOpen(false);
      }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          trigger.current.focus();
        }
      }}
    >
      <button ref={trigger} type="button" aria-label="Chỉnh âm lượng" aria-expanded={open} aria-controls={panelId}
        onClick={(event) => setOpen((visible) => event.detail > 0 && "pointerType" in event.nativeEvent && event.nativeEvent.pointerType === "mouse" ? true : !visible)}>
        <VolumeIcon size={20} aria-hidden="true" />
      </button>
      <div className="music-volume__panel" id={panelId} hidden={!open}>
        <input type="range" min="0" max="100" value={silent ? 0 : percent} aria-label="Âm lượng" aria-orientation="vertical"
          onInput={updateVolume} onChange={updateVolume} />
        <button type="button" onClick={toggleMute} aria-label={silent ? "Bật tiếng" : "Tắt tiếng"} title={silent ? "Bật tiếng" : "Tắt tiếng"}>
          <VolumeIcon size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function MusicSeek({ active = true }) {
  const position = usePosition();
  const { duration, seek } = useMusicPlayer();
  return (
    <input className="music-seek" type="range" min="0" max={active && duration ? duration : 1} step="0.1"
      disabled={!active || !duration} value={active ? Math.min(position, duration) : 0}
      aria-label="Vị trí phát" aria-valuetext={formatPlaybackTime(active ? position : 0)}
      onChange={(event) => seek(Number(event.target.value))} />
  );
}
