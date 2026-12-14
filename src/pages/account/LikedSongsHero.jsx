import { useEffect, useId, useLayoutEffect, useMemo, useRef } from "react";
import { AudioLines, Pause, Play, Shuffle } from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export function HeartArt({ outline = false }) {
  const id = useId();
  return <svg viewBox="0 0 260 250" aria-hidden="true" className="liked-glass">
    <defs>
      <radialGradient id={id} cx=".38" cy=".28" r=".76">
        <stop stopColor="#ffe3fc"/><stop offset=".26" stopColor="#eb97d5"/>
        <stop offset=".58" stopColor="#9351b4"/><stop offset=".78" stopColor="#522780"/>
        <stop offset=".94" stopColor="#e398ee"/><stop offset="1" stopColor="#ffecbc"/>
      </radialGradient>
      <linearGradient id={id+"rim"} x2="1" y2=".35">
        <stop stopColor="#fff0d6"/><stop offset=".4" stopColor="#966df6"/><stop offset=".8" stopColor="#ffbbdc"/><stop offset="1" stopColor="#ffdf9e"/>
      </linearGradient>
    </defs>
    <g transform="rotate(-10 130 125)">
      <path d="M130 225 C105 212 17 154 17 88 C17 17 96 6 130 58 C165 6 243 17 243 88 C243 154 155 212 130 225Z"
        fill={outline ? "none" : "url(#"+id+")"} stroke={"url(#"+id+"rim)"} strokeWidth={outline ? 7 : 4}/>
      <path d="M35 87Q46 27 100 49 M155 58Q199 18 228 77" fill="none" stroke="#fff3ec" strokeLinecap="round" strokeWidth={7} opacity=".72"/>
      <path d="M223 114 Q198 169 133 207" stroke="#ffdeb1" opacity=".52" strokeWidth="4" fill="none"/>
    </g>
  </svg>;
}

function HeartScene() {
  const host = useRef(null);
  useEffect(() => {
    const node = host.current;
    const media = matchMedia("(min-width: 761px) and (prefers-reduced-motion: no-preference)");
    let dispose, version = 0;
    async function sync() {
      const ticket = ++version;
      dispose?.();
      dispose = null;
      if (!media.matches || navigator.connection?.saveData || navigator.hardwareConcurrency <= 2) return;
      try {
        const { mountHeart } = await import("./favoriteHeartScene");
        if (ticket === version) dispose = mountHeart(node);
      } catch {
        // Keep the SVG when WebGL or the optional scene chunk is unavailable.
      }
    }
    sync();
    media.addEventListener("change", sync);
    return () => { version++; media.removeEventListener("change", sync); dispose?.(); };
  }, []);
  return <div className="liked-scene" aria-hidden="true">
    <i className="liked-orbit" /><i className="liked-orbit" />
    <div className="liked-heart" ref={host}><HeartArt /></div>
    <i className="liked-orbit liked-front" />
    {Array.from({ length: 14 }, (_, i) => <b key={i} style={{ "--i": i, left: 5 + i * 47 % 90 + "%", top: 9 + i * 23 % 82 + "%" }} />)}
  </div>;
}

function totalTime(songs) {
  if (songs.some(s => !s.seconds)) return null;
  const total = Math.round(songs.reduce((sum, song) => sum + song.seconds, 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total % 3600 / 60);
  return [hours && hours + " giờ", minutes && minutes + " phút", total % 60 && total % 60 + " giây"].filter(Boolean).join(" ");
}

export default function LikedSongsHero({ songs, activeId, playing, play }) {
  const hero = useRef(null);
  const count = useRef(null);
  const previous = useRef(null);
  const duration = useMemo(() => totalTime(songs), [songs]);
  const artists = useMemo(() => new Set(songs.map(s => s.artistDetails?._id || s.artistId || s.artist?.trim().toLowerCase())), [songs]);
  const playable = songs.filter(s => s.audioFile);

  useLayoutEffect(() => {
    const node = hero.current;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const select = gsap.utils.selector(node);
      const timeline = gsap.timeline({ defaults: { ease: "power3.out", duration: .65 } });
      timeline.from(select(".liked-aura"), { opacity: 0 })
        .from(select(".liked-scene"), { opacity: 0, scale: .74 }, .06)
        .from(select(".liked-label"), { opacity: 0, y: 9 }, .14)
        .from(select("h1 span"), { clipPath: "inset(100% 0 0)", y: 15, stagger: .08 }, .2)
        .from(select(".liked-caption, .liked-stats > span"), { opacity: 0, y: 9, stagger: .05 }, .36);
      if (select(".liked-actions").length) timeline.from(select(".liked-actions"), { opacity: 0, y: 10, clearProps: "transform,opacity" }, .54);
      gsap.to(node, { "--travel": 1, ease: "none", scrollTrigger: {
        trigger: node, start: "top top", end: "bottom top", scrub: .5,
      } });
    });
    return () => media.revert();
  }, []);

  useLayoutEffect(() => {
    const first = previous.current === null;
    const start = previous.current ?? 0;
    previous.current = songs.length;
    const node = count.current;
    const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.textContent = songs.length;
    if (!motion || start === songs.length) return;
    const animation = gsap.context(() => {
      gsap.fromTo(node, { textContent: start }, { textContent: songs.length, snap: { textContent: 1 }, duration: .45 });
      if (songs.length > start && !first) {
        gsap.fromTo(".liked-heart", { scale: .9 }, { scale: 1, duration: .65, ease: "back.out(4)" });
        gsap.fromTo(".liked-scene b", { left: "50%", top: "50%", scale: 2 }, {
          left: i => 5 + i * 47 % 90 + "%", top: i => 9 + i * 23 % 82 + "%", scale: 1, duration: .65,
        });
      }
    }, hero.current);
    return () => animation.kill();
  }, [songs.length]);

  function shuffle() {
    const list = [...playable];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    play(list);
  }

  return <header className="liked-hero" ref={hero} data-playing={playing}>
    <div className="liked-aura" /><HeartScene />
    <div className="liked-copy">
      <div className="liked-label"><AudioLines size={19} /> YOUR PERSONAL SOUND / 01</div>
      <h1><span>Những giai điệu</span><span>bạn yêu.</span></h1>
      <p className="liked-caption">Mỗi bài hát là một khoảnh khắc bạn muốn giữ lại.</p>
      <div className="liked-stats">
        <span><strong ref={count} /> bài hát</span>
        {duration && <span>{duration}</span>}
        {artists.size > 0 && [...artists].every(Boolean) && <span>{artists.size} nghệ sĩ</span>}
      </div>
      {!!playable.length && <div className="liked-actions">
        <button className="liked-button" onClick={() => play(playable, playing ? activeId : undefined)}>
          {playing ? <><Pause size={17} fill="currentColor" /> Tạm dừng</> : <><Play size={17} fill="currentColor" /> Phát tất cả</>}
        </button>
        {playable.length > 1 && <button className="liked-shuffle" onClick={shuffle}><Shuffle size={18} /> Phát ngẫu nhiên</button>}
      </div>}
    </div>
  </header>;
}
