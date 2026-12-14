import { useEffect, useState } from "react";
import { findLyricCue, lineProgress } from "../../utils/lyrics";

export default function useLyricsSync({ cues, getAudioElement, viewport, fill, reactive = false }) {
  const [activeIndex, setActiveIndex] = useState(-1);
  const [jump, setJump] = useState(0);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const audio = getAudioElement();
    const area = viewport.current;
    if (!audio || !area || !cues.length) return;
    let index = -1;
    let frame = 0;
    let waiting = audio.readyState < 3;
    let lastRunning;
    let lastProgress;
    let lastTime = audio.currentTime;
    let started = false;
    const paint = () => {
      const time = audio.currentTime;
      const next = findLyricCue(cues, time);
      if (next !== index || !started) {
        index = next;
        area.dataset.activeIndex = String(index);
        setActiveIndex(index);
      }
      if (started && time < lastTime - .25) setJump(value => value + 1);
      started = true;
      lastTime = time;
      const progress = fill ? (lineProgress(cues, index, time, audio.duration) * 100).toFixed(1) : "100";
      if (progress !== lastProgress) {
        area.style.setProperty("--lyric-progress", `${progress}%`);
        lastProgress = progress;
      }
    };
    const canRun = () => !document.hidden && !waiting && !audio.paused && !audio.ended && !audio.seeking;
    function draw() {
      frame = 0;
      paint();
      if (canRun()) frame = requestAnimationFrame(draw);
    }
    function sync(event) {
      if (event?.type === "waiting" || event?.type === "loadstart" || event?.type === "emptied") waiting = true;
      if (event?.type === "playing" || event?.type === "canplay" || event?.type === "seeked") waiting = audio.readyState < 3;
      if (event?.type === "seeking" || event?.type === "seeked" || (event?.type === "visibilitychange" && !document.hidden)) setJump(value => value + 1);
      paint();
      const next = canRun();
      if (next !== lastRunning) {
        lastRunning = next;
        setRunning(next);
        area.dataset.reactive = String(reactive && next);
      }
      if (next && !frame) frame = requestAnimationFrame(draw);
      if (!next && frame) { cancelAnimationFrame(frame); frame = 0; }
    }
    const events = ["playing", "canplay", "pause", "seeking", "seeked", "timeupdate", "ratechange", "waiting", "ended", "loadstart", "emptied", "durationchange"];
    for (const event of events) audio.addEventListener(event, sync);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      cancelAnimationFrame(frame);
      for (const event of events) audio.removeEventListener(event, sync);
      document.removeEventListener("visibilitychange", sync);
      delete area.dataset.reactive;
      delete area.dataset.activeIndex;
      area.style.removeProperty("--lyric-progress");
    };
  }, [cues, getAudioElement, viewport, fill, reactive]);

  return { activeIndex, jump, running };
}
