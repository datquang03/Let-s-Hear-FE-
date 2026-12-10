import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  Disc3,
  Headphones,
  Music2,
  AudioLines,
  Piano,
  Play,
  Radio,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import SongCard from "../../components/SongCard";
import songApi from "../../services/songApi";
import { getErrorMessage } from "../../utils/errorHandler";
import "./homepage.css";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const GENRE_BRANCHES = [
  { genre: "Nhạc Pop", icon: Music2, color: "#ffda75", text: "Điệp khúc dễ nhớ cho những lúc muốn hát theo." },
  { genre: "Nhạc Indie", icon: Radio, color: "#ff9ab4", text: "Những giọng hát và cách phối mang dấu ấn riêng." },
  { genre: "Nhạc Jazz", icon: Piano, color: "#8be2c8", text: "Nhịp swing và những đoạn ngẫu hứng để nghe chậm lại." },
  { genre: "Nhạc điện tử", icon: AudioLines, color: "#b7a5ff", text: "Tiếng synth và nhịp bass cho những lúc cần thêm năng lượng." },
];
const WAVE_BARS = [16, 29, 47, 25, 65, 88, 43, 100, 58, 36, 75, 51, 24, 41, 18];

const STEPS = [
  { icon: Search, title: "Khám phá", text: "Tìm bài hát, nghệ sĩ hoặc thể loại phù hợp với cảm xúc của bạn." },
  { icon: Sparkles, title: "Chọn đúng chất", text: "Lọc theo gu âm nhạc để nhanh chóng tìm thấy những giai điệu dành cho bạn." },
  { icon: Headphones, title: "Đắm chìm", text: "Xem thông tin bản nhạc và lưu lại những khoảnh khắc bạn yêu thích." },
];

const ROLES = [
  {
    icon: ShieldCheck,
    name: "Quản trị viên",
    lead: "Chăm chút thư viện âm nhạc",
    items: ["Đăng và chỉnh sửa bài hát", "Khóa hoặc mở tài khoản người dùng", "Theo dõi lượt nghe"],
  },
  {
    icon: Headphones,
    name: "Người nghe",
    lead: "Nghe theo cách của bạn",
    items: ["Tìm bài theo thể loại, nghệ sĩ", "Nghe trực tiếp trên web", "Lưu bài yêu thích"],
  },
];

const normalizeSearchText = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLocaleLowerCase("vi");

const normalizeGenre = (value) => normalizeSearchText(value).trim().replace(/^nhac\s+/, "");

const Artwork = ({ index = 0 }) => (
  <svg className="lh-art" viewBox="0 0 300 300" aria-hidden="true">
    {Array.from({ length: 13 }, (_, i) => (
      <ellipse
        key={i}
        cx={150 + Math.sin(i * 0.35) * 24}
        cy={150}
        rx={20 + i * 8}
        ry={65 + i * 5}
        transform={`rotate(${index * 37 + i * 8} 150 150)`}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        opacity={0.4 + i * 0.04}
      />
    ))}
    <circle cx="150" cy="150" r="8" fill="currentColor" />
  </svg>
);

export default function Homepage() {
  const root = useRef(null);
  const [params, setParams] = useSearchParams();
  const query = params.get("q") || "";
  const [genre, setGenre] = useState("Tất cả");
  const [{ songs, status, error }, setCollection] = useState({ songs: [], status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const genreOptions = new Map(songs.filter((song) => song.genre).map((song) => [normalizeGenre(song.genre), song.genre]));
  if (genre !== "Tất cả" && !genreOptions.has(normalizeGenre(genre))) {
    genreOptions.set(normalizeGenre(genre), genre);
  }
  const genres = ["Tất cả", ...genreOptions.values()];
  const normalizedQuery = normalizeSearchText(query.trim());
  const tracks = songs.filter((track) => {
    const matchesGenre = genre === "Tất cả" || normalizeGenre(track.genre) === normalizeGenre(genre);
    const matchesSearch = [track.title, track.artist, track.album, track.genre].some((value) =>
      normalizeSearchText(value).includes(normalizedQuery),
    );
    return matchesGenre && matchesSearch;
  });

  useEffect(() => {
    const controller = new AbortController();

    async function loadSongs() {
      try {
        const results = new Map();
        let page = 1;
        let pages;
        do {
          const response = await songApi.getAllSongs({ page }, { signal: controller.signal });
          if (controller.signal.aborted) return;
          for (const song of response.data) results.set(song._id, song);
          pages = response.pagination?.pages ?? 1;
          page += 1;
        } while (page <= pages);

        setCollection({ songs: [...results.values()], status: "ready" });
      } catch (requestError) {
        if (controller.signal.aborted) return;
        setCollection({
          songs: [],
          status: "error",
          error: requestError?.isAxiosError
            ? getErrorMessage(requestError, "Không thể tải bài hát.")
            : "Dữ liệu bài hát không hợp lệ.",
        });
      }
    }

    loadSongs();
    return () => controller.abort();
  }, [attempt]);

  function updateQuery(value) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value) next.set("q", value);
      else next.delete("q");
      return next;
    }, { replace: true });
  }

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const lenis = new Lenis({ anchors: true });
      const tick = (time) => lenis.raf(time * 1000);
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      const q = gsap.utils.selector(root);

      gsap.timeline({ defaults: { ease: "power3.out" } })
        .from(q(".lh-hero-copy > *"), { y: 45, autoAlpha: 0, stagger: 0.12, duration: 1 })
        .from(q(".lh-hero-art"), { scale: 0.72, rotation: -18, autoAlpha: 0, duration: 1.5 }, 0.15);

      gsap.to(q(".lh-progress"), {
        scaleX: 1,
        ease: "none",
        scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: true },
      });
      gsap.to(q(".lh-hero-art"), {
        yPercent: 18,
        scale: 0.88,
        ease: "none",
        scrollTrigger: { trigger: q(".lh-hero")[0], start: "top top", end: "bottom top", scrub: true },
      });
      q(".lh-reveal").forEach((element) =>
        gsap.from(element, {
          y: 48,
          autoAlpha: 0,
          duration: 0.9,
          ease: "power3.out",
          scrollTrigger: { trigger: element, start: "top 88%", once: true },
        }),
      );

      gsap.fromTo(
        q(".lh-manifesto h2 span"),
        { opacity: 0.16 },
        {
          opacity: 1,
          stagger: 0.1,
          ease: "none",
          scrollTrigger: { trigger: q(".lh-manifesto")[0], start: "top 78%", end: "bottom 45%", scrub: true },
        },
      );

      const desktop = gsap.matchMedia();
      desktop.add("(min-width: 901px) and (min-height: 620px)", () => {
        const story = q(".lh-story")[0];
        const panels = q(".lh-scene");
        story?.classList.add("lh-story-active");
        gsap.set(panels.slice(1), { autoAlpha: 0, y: 50 });
        const timeline = gsap.timeline({
          scrollTrigger: { trigger: story, start: "top 72px", end: () => "+=" + story.offsetHeight * 1.6, pin: true, scrub: 0.8, invalidateOnRefresh: true },
        });
        timeline
          .to(q(".lh-story-disc"), { rotation: 100, scale: 1.12, duration: 1 }, 0)
          .to(panels[0], { autoAlpha: 0, y: -45, duration: 0.4 }, 0.7)
          .to(panels[1], { autoAlpha: 1, y: 0, duration: 0.4 }, 1.1)
          .to(q(".lh-story-disc"), { rotation: 230, scale: 0.85, duration: 1 }, 1)
          .to(panels[1], { autoAlpha: 0, y: -45, duration: 0.4 }, 1.7)
          .to(panels[2], { autoAlpha: 1, y: 0, duration: 0.4 }, 2.1)
          .to(q(".lh-story-disc"), { rotation: 360, scale: 1.06, duration: 1 }, 2);
        return () => story?.classList.remove("lh-story-active");
      });

      gsap.from(q(".lh-tree-spine"), {
        scaleY: 0,
        ease: "none",
        scrollTrigger: { trigger: q(".lh-tree-branches")[0], start: "top 84%", end: "bottom 66%", scrub: true },
      });

      q(".lh-tree-branch").forEach((branch) => {
        gsap.timeline({
          scrollTrigger: { trigger: branch, start: "top 84%", once: true },
        })
          .from(branch.querySelector(".lh-tree-line"), { scaleX: 0, duration: 0.36, ease: "power2.inOut" })
          .from(branch.querySelector(".lh-tree-card"), { opacity: 0, x: -18, duration: 0.45, ease: "power3.out" }, "-=0.08");
      });

      const hero = q(".lh-hero")[0];
      const move = (event) => {
        const rect = hero.getBoundingClientRect();
        hero.style.setProperty("--mx", `${event.clientX - rect.left}px`);
        hero.style.setProperty("--my", `${event.clientY - rect.top}px`);
      };
      hero?.addEventListener("pointermove", move);

      return () => {
        hero?.removeEventListener("pointermove", move);
        desktop.revert();
        gsap.ticker.remove(tick);
        lenis.destroy();
      };
    });

    return () => mm.revert();
  }, { scope: root });

  useGSAP(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.utils.toArray(".song-card", root.current).forEach((element, index) =>
      gsap.from(element, {
        y: 50,
        rotateX: 12,
        autoAlpha: 0,
        duration: 0.8,
        delay: (index % 3) * 0.08,
        scrollTrigger: { trigger: element, start: "top 94%", once: true },
      }),
    );
    ScrollTrigger.refresh();
  }, { scope: root, dependencies: [query, genre, songs, status], revertOnUpdate: true });

  return (
    <div className="lh-home" ref={root}>
      <div className="lh-progress" aria-hidden="true" />
      <main className="lh-shell">
        <section className="lh-hero" id="top">
          <div className="lh-hero-copy">
            <span className="lh-eyebrow"><span className="lh-dot" /> YOUR SOUND. YOUR WORLD.</span>
            <h1>Chạm vào<br />thế giới<br /><em>âm nhạc.</em></h1>
            <p>Mỗi giai điệu, một cảm xúc riêng. Khám phá những bản nhạc mới và tìm thấy âm thanh dành cho bạn.</p>
            <div className="lh-actions">
              <a className="lh-button lh-primary" href="#tracks"><Play size={17} fill="currentColor" /> Khám phá ngay</a>
              <a className="lh-button lh-outline" href="#how">Về Let's Hear <ArrowUpRight size={17} /></a>
            </div>
          </div>
          <div className="lh-hero-art" aria-hidden="true">
            <div className="lh-orbit lh-orbit-one" />
            <div className="lh-orbit lh-orbit-two" />
            <div className="lh-hero-note"><Music2 size={25} /></div>
            <div className="lh-record">
              <div className="lh-record-label"><Disc3 size={34} /><strong>let's hear.</strong><span>SIDE A · 33 RPM</span></div>
            </div>
            <div className="lh-wave">
              {WAVE_BARS.map((height, index) => (
                <span key={index} style={{ "--bar-height": `${height}%`, "--bar-delay": `${index * -0.11}s` }} />
              ))}
            </div>
            <div className="lh-art-tag"><Headphones size={22} /><div><strong>Find your frequency.</strong><small>Âm nhạc theo cách của bạn</small></div></div>
            <span className="lh-art-index">01 / SOUND CULTURE</span>
          </div>
          <a href="#tracks" className="lh-scroll" aria-label="Cuộn đến bài hát"><ArrowDown size={18} /></a>
        </section>

        <section className="lh-manifesto">
          <span className="lh-eyebrow">DESIGNED FOR THE WAY YOU FEEL</span>
          <h2>{"Không chỉ là âm nhạc. Là cách bạn cảm nhận thế giới.".split(" ").map((word, index) => <span key={index}>{word} </span>)}</h2>
        </section>

        <section className="lh-story" aria-label="Trải nghiệm Let's Hear">
          <div className="lh-story-visual" aria-hidden="true">
            <div className="lh-story-halo" />
            <div className="lh-story-disc"><Artwork index={2} /><div className="lh-story-core"><Disc3 size={42} /></div></div>
          </div>
          <div className="lh-scenes">
            {[
              { title: "Tìm thấy chất riêng.", text: "Từ những giai điệu nhẹ nhàng đến âm thanh đầy năng lượng." },
              { title: "Đắm chìm trong từng nhịp.", text: "Khám phá những bài hát và nghệ sĩ theo sở thích của bạn." },
              { title: "Âm nhạc, theo cách bạn muốn.", text: "Một không gian dành cho những khoảnh khắc của riêng bạn." },
            ].map((scene, index) => (
              <article className="lh-scene" key={scene.title}>
                <span className="lh-eyebrow">THE EXPERIENCE / 0{index + 1}</span>
                <h2>{scene.title}</h2>
                <p>{scene.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="lh-section" id="tracks">
          <div className="lh-heading lh-reveal">
            <div><span className="lh-eyebrow">01 / THE COLLECTION</span><h2>{query ? "Kết quả tìm kiếm" : "Giai điệu dành cho bạn."}</h2><p>Khám phá thư viện theo cảm xúc và sở thích.</p></div>
            <label className="lh-search">
              <Search size={19} />
              <input aria-label="Tìm bài hát" placeholder="Tên bài hát, nghệ sĩ..." value={query} onChange={(event) => updateQuery(event.target.value)} />
              {query && <button type="button" aria-label="Xóa tìm kiếm" onClick={() => updateQuery("")}><X size={17} /></button>}
            </label>
          </div>
          <div className="lh-filters" aria-label="Thể loại">
            {genres.map((item) => (
              <button key={item} type="button" aria-pressed={normalizeGenre(genre) === normalizeGenre(item)} onClick={() => setGenre(item)}>{item}</button>
            ))}
          </div>
          {status === "loading" && <div className="lh-empty" role="status"><Disc3 size={32} /><p>Đang tải bài hát…</p></div>}
          {status === "error" && (
            <div className="lh-empty">
              <p role="alert">{error}</p>
              <button className="lh-button lh-outline" type="button" onClick={() => {
                setCollection({ songs: [], status: "loading" });
                setAttempt((previous) => previous + 1);
              }}>Thử lại</button>
            </div>
          )}
          {status === "ready" && <p className="lh-count" aria-live="polite">{tracks.length} bài hát</p>}
          {tracks.length > 0 && (
            <div className="lh-tracks">
              {tracks.slice(0, 6).map((track) => <SongCard key={track._id} song={track} />)}
            </div>
          )}
          {status === "ready" && (
            <Link className="lh-button lh-library-link" to={query.trim() ? `/search?${new URLSearchParams({ q: query.trim() })}` : "/songs"}>
              {query.trim() ? "Tìm trong thư viện" : "Xem thêm bài hát"} <ArrowUpRight size={18} />
            </Link>
          )}
          {status === "ready" && !tracks.length && (
            <div className="lh-empty">
              <Search size={32} />
              <h3>{songs.length ? "Chưa tìm thấy bài hát phù hợp" : "Thư viện chưa có bài hát"}</h3>
              {songs.length > 0 && <button className="lh-button lh-outline" type="button" onClick={() => { updateQuery(""); setGenre("Tất cả"); }}>Xóa bộ lọc</button>}
            </div>
          )}
        </section>

        <section className="lh-tree" id="genres" aria-labelledby="lh-tree-title">
          <div className="lh-tree-inner">
            <div className="lh-tree-intro lh-reveal">
              <span className="lh-eyebrow"><span className="lh-dot" /> BẢN ĐỒ THỂ LOẠI</span>
              <h2 id="lh-tree-title">Rẽ nhánh<br /><em>theo gu.</em></h2>
              <p>Chọn một nhánh để khám phá các bài hát thuộc thể loại bạn muốn nghe.</p>
              <div className="lh-tree-record" aria-hidden="true"><Disc3 size={38} /></div>
            </div>
            <ul className="lh-tree-branches">
              <li className="lh-tree-spine" aria-hidden="true" />
              {GENRE_BRANCHES.map(({ genre: branchGenre, icon: Icon, color, text }) => (
                <li className="lh-tree-branch" key={branchGenre} style={{ "--branch-color": color }}>
                  <span className="lh-tree-line" aria-hidden="true" />
                  <a
                    className="lh-tree-card"
                    href="#tracks"
                    onClick={(event) => {
                      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                      setGenre(branchGenre);
                      if (query) updateQuery("");
                    }}
                  >
                    <span className="lh-tree-icon"><Icon size={23} aria-hidden="true" /></span>
                    <span><strong>{branchGenre}</strong><small>{text}</small></span>
                    <ArrowUpRight className="lh-tree-arrow" size={19} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="lh-section" id="how">
          <div className="lh-heading lh-reveal"><div><span className="lh-eyebrow">02 / THE EXPERIENCE</span><h2>Âm nhạc, gần hơn.</h2><p>Ba bước để kết nối với thế giới âm thanh.</p></div></div>
          <div className="lh-bento">
            {STEPS.map(({ icon: Icon, title, text }, index) => (
              <article className="lh-feature lh-reveal" key={title}><div className="lh-feature-top"><Icon size={30} /><span>0{index + 1}</span></div><div><h3>{title}</h3><p>{text}</p></div></article>
            ))}
          </div>
        </section>

        <section className="lh-section" id="roles">
          <div className="lh-heading lh-reveal"><div><span className="lh-eyebrow">03 / OUR COMMUNITY</span><h2>Một nơi, nhiều kết nối.</h2></div></div>
          <div className="lh-roles">
            {ROLES.map(({ icon: Icon, name, lead, items }) => (
              <article className="lh-role lh-reveal" key={name}>
                <Icon size={32} /><h3>{name}</h3><p>{lead}</p>
                <ul>{items.map((item) => <li key={item}><Check size={17} />{item}</li>)}</ul>
              </article>
            ))}
          </div>
        </section>

        <section className="lh-cta lh-reveal">
          <span className="lh-eyebrow">MAKE IT YOURS</span>
          <h2>Giai điệu mới.<br />Cảm xúc mới.</h2>
          <p>Bắt đầu hành trình âm nhạc của riêng bạn.</p>
          <Link className="lh-button lh-dark" to="/register">Tạo tài khoản miễn phí <ArrowUpRight size={19} /></Link>
        </section>

        <footer className="lh-footer">
          <a href="#top"><Disc3 size={24} /> let's hear.</a><span>© 2026 Let's Hear.</span><a href="#tracks">Khám phá âm nhạc <ArrowUpRight size={15} /></a>
        </footer>
      </main>
    </div>
  );
}
