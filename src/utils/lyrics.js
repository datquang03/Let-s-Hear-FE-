const timestamp = /\[(\d{1,4}):([0-5]\d)(?:[.:](\d{1,3}))?\]/y;
const metadata = /^\[([a-z][a-z0-9_-]*):([^\]]*)\]$/i;

function lyricOffset(tag) {
  const value = tag?.[2].trim();
  if (tag?.[1].toLowerCase() === "offset" && /^[+-]?\d{1,7}$/.test(value)) return Number(value);
  return null;
}

export function stampLyricLine(value, cursor, playbackTime) {
  const lines = value.split("\n");
  const lineIndex = value.slice(0, cursor).split("\n").length - 1;
  const isLyric = (line) => Boolean(line.trim()) && !metadata.test(line.trim());
  const target = lines.findIndex((line, index) => index >= lineIndex && isLyric(line));
  if (target === -1) return null;

  let offset = 0;
  for (const line of lines) offset = lyricOffset(metadata.exec(line.trim())) ?? offset;
  const centiseconds = Math.max(0, Math.round((playbackTime * 1000 + offset) / 10));
  const minutes = String(Math.floor(centiseconds / 6000)).padStart(2, "0");
  const seconds = String(Math.floor(centiseconds / 100) % 60).padStart(2, "0");
  const fraction = String(centiseconds % 100).padStart(2, "0");

  const text = lines[target].trimStart().replace(/^(?:\[\d{1,4}:[0-5]\d(?:[.:]\d{1,3})?\]\s*)+/, "");
  const mark = `[${minutes}:${seconds}.${fraction}]`;
  lines[target] = text ? `${mark} ${text}` : mark;

  const next = lines.findIndex((line, index) => index > target && isLyric(line));
  const nextCursor = lines.slice(0, next === -1 ? target : next)
    .reduce((length, line) => length + line.length + 1, 0);
  return { value: lines.join("\n"), cursor: nextCursor, mark };
}

export function parseLyrics(value) {
  if (typeof value !== "string") return { kind: "empty" };
  const source = value.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (!source.trim()) return { kind: "empty" };

  const events = [];
  const plain = [];
  let offset = 0;
  for (const raw of source.split("\n")) {
    const line = raw.trim().replace(/\\$/, "").trimEnd();
    const tag = metadata.exec(line);
    if (tag) {
      offset = lyricOffset(tag) ?? offset;
      continue;
    }
    plain.push(raw);
    const times = [];
    let start = 0;
    while (start < line.length) {
      timestamp.lastIndex = start;
      const match = timestamp.exec(line);
      if (match) {
        const [, minute, second, fraction = ""] = match;
        times.push(Number(minute) * 60_000 + Number(second) * 1000 + Number(fraction.padEnd(3, "0")));
        start = timestamp.lastIndex;
      } else {
        const invalid = /^\[\d[^\]]*\]/.exec(line.slice(start));
        if (!invalid) break;
        start += invalid[0].length;
      }
      while (line[start] === " " || line[start] === "\t") start++;
    }
    const text = line.slice(start).trim();
    for (const time of times) events.push({ time, text: /^[.·…\s]+$/.test(text) ? "" : text });
  }

  if (!events.some(event => event.text)) {
    if (events.length) return { kind: "empty" };
    const text = plain.join("\n").trim();
    return text ? { kind: "plain", text } : { kind: "empty" };
  }

  const cues = [];
  events.sort((a, b) => a.time - b.time);
  for (const event of events) {
    // A positive LRC offset advances the display relative to media time.
    const time = Math.max(0, event.time - offset) / 1000;
    let cue = cues.at(-1);
    if (cue?.time !== time) {
      cue = { time, lines: [] };
      cues.push(cue);
    }
    if (event.text && !cue.lines.includes(event.text)) cue.lines.push(event.text);
  }
  return { kind: "timed", cues };
}

export function findLyricCue(cues, time) {
  let low = 0;
  let high = cues.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (cues[mid].time <= time) low = mid + 1;
    else high = mid;
  }
  return low - 1;
}

export function lineProgress(cues, index, time, duration) {
  const cue = cues[index];
  if (!cue) return 0;
  const end = cues[index + 1]?.time ?? duration;
  return end > cue.time ? Math.max(0, Math.min(1, (time - cue.time) / (end - cue.time))) : 1;
}
