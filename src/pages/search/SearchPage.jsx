import { useDiscovery } from "./useDiscovery";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Grid2X2, History, List, SearchX, X } from "lucide-react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import ArtistAvatar from "../../components/ArtistAvatar";
import songApi from "../../services/songApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import useSongRequest from "../songs/useSongRequest";
import SearchCommand from "./SearchCommand";
import SearchDatePicker from "./SearchDatePicker";
import SearchTracks from "./SearchTracks";
import { FILTER_KEYS, PAGE_SIZE, RECENT_KEY, TEXT_KEYS, readRecent, searchCriteria, songUrl, useSearchResults } from "./searchData";
import "./search-studio.css";

gsap.registerPlugin(Flip, ScrollTrigger);
const loadCatalog = (signal) => songApi.getAllSongs({ limit: 100 }, { signal });
const loadArtists = (signal) => songApi.getAllArtists({ signal });
const int = new Intl.NumberFormat("vi-VN");
const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeZone: "UTC" });
const mood = match => match.toLocaleLowerCase("vi");
const songArtist = song => song.artistDetails?.name ?? song.artist;
const orderDate = song => Date.parse(song.releaseDate ?? song.createdAt) || 0;
const genreEditorial = {
  phonk: { image: "/exhibition/search-phonk.jpg", description: "Bass dày, nhịp dồn trong sắc đêm." },
  romance: { image: "/exhibition/search-romance.jpg", description: "Những giai điệu dành cho phút lãng mạn." },
};

function SearchDiscovery({ genres, songs, artists, recent, selectGenre, submit, removeRecent, status, retry }) {
  const root = useRef(null);
  useLayoutEffect(() => {
    const media = gsap.matchMedia(root.current);
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const sections = root.current.querySelectorAll("section");
      for (const section of sections) {
        const cards = section.querySelectorAll(".find-genre, .find-discovery__artist, .find-track__art");
        if (!cards.length) continue;
        gsap.from(cards, {
          clipPath: "inset(0 12% 0 0)", opacity: .55, stagger: .06, duration: .56, ease: "power2.out",
          clearProps: "clipPath,opacity", scrollTrigger: { trigger: section, start: "top 95%", once: true },
        });
      }
    });
    return () => media.revert();
  }, [genres.length, artists.length, songs.length]);

  return <div ref={root} className="find-discovery">
    {recent.length > 0 && <section className="find-discovery__recent" aria-label="Tìm kiếm gần đây">
      <div className="find-section-title">
        <h2><History size={19} aria-hidden="true" /> Tìm kiếm gần đây</h2>
        <button type="button" className="find-text-link" onClick={() => removeRecent(null)}>Xóa tất cả</button>
      </div>
      <ul>{recent.map(term => <li key={term}>
        <button type="button" onClick={() => submit(term)}>{term}</button>
        <button type="button" aria-label={`Xóa tìm kiếm ${term}`} onClick={() => removeRecent(term)}><X size={15} /></button>
      </li>)}</ul>
    </section>}
    {status === "loading" && <p className="find-feedback" role="status">Đang tải thư viện…</p>}
    {status === "error" && <div className="find-feedback"><p role="alert">Không thể tải phần khám phá. Bạn vẫn có thể tìm theo từ khóa.</p><button type="button" className="find-action" onClick={retry}>Thử lại</button></div>}
    {genres.length > 0 && <section>
      <div className="find-section-title"><h2>Khám phá thể loại</h2></div>
      <div className="find-discovery__genres">
        {genres.slice(0, 6).map(({ name, cover, count }, index) => {
          const editorial = genreEditorial[mood(name)];
          const image = editorial?.image ?? getMediaUrl(cover);
          return <button type="button" className="find-genre" key={name} data-tone={index % 3} onClick={() => selectGenre(name)}>
            {image && <img src={image} loading="lazy" decoding="async" alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
            <span><strong>{name}</strong><small>{editorial?.description ?? `${int.format(count)} bài trong bộ sưu tập mới`}</small></span>
            <ArrowUpRight size={24} aria-hidden="true" />
          </button>;
        })}
      </div>
    </section>}
    <div className="find-discovery__shelves">
      {songs.length > 0 && <section><div className="find-section-title"><h2>Bài hát mới</h2></div><SearchTracks songs={songs} view="list" /></section>}
      {artists.length > 0 && <section>
        <div className="find-section-title"><h2>Nghệ sĩ</h2></div>
        <div className="find-discovery__artists">{artists.map(artist => {
          const destination = artist.artistId ? `/artists/${encodeURIComponent(artist.artistId)}` : `/search?${new URLSearchParams({ artist: artist.artist })}`;
          return <Link className="find-discovery__artist" to={destination} key={artist.artistId ?? artist.artist}>
            <ArtistAvatar name={artist.artist} avatar={artist.avatar} /><span><strong>{artist.artist}</strong>
              {Number.isFinite(artist.songCount) && <small>{int.format(artist.songCount)} bài hát</small>}</span>
            <ArrowUpRight size={17} aria-hidden="true" />
          </Link>;
        })}</div>
      </section>}
    </div>
    {status === "ready" && !songs.length && !artists.length && <p className="find-feedback">Thư viện chưa có bài hát để khám phá.</p>}
  </div>;
}

function SearchFeedback({ status, text, message, retry, reset }) {
  if (status === "loading") return <div className="find-feedback" role="status">Đang tìm giai điệu…<div className="find-loading-line" aria-hidden="true" /></div>;
  if (status === "error") return <div className="find-feedback">
    <h3>Không thể tải kết quả</h3><p role="alert">{message}</p>
    <button type="button" className="find-action" onClick={retry}>Thử lại</button>
  </div>;
  return <div className="find-feedback">
    <SearchX size={29} aria-hidden="true" />
    <h3>Chưa tìm thấy giai điệu phù hợp</h3>
    <p>{text && <>Không có kết quả cho “{text}”. </>}Thử từ khóa khác hoặc xóa bộ lọc.</p>
    <button type="button" className="find-action" onClick={reset}>Xóa bộ lọc</button>
  </div>;
}

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const pendingParams = useRef(params);
  const root = useRef(null);
  const input = useRef(null);
  const timer = useRef(null);
  const pendingFlip = useRef(null);
  const activeFlip = useRef(null);
  const typed = useRef(false);
  const [localRecent, setRecent] = useState(readRecent);
  const [pulse, setPulse] = useState(0);
  const [draft, setDraft] = useState(null);
  const criteria = searchCriteria(params);
  const query = TEXT_KEYS.map(key => criteria.get(key)).find(Boolean) ?? "";
  const genre = criteria.get("genre") ?? "";
  const date = criteria.get("releaseDate") ?? "";
  const active = criteria.size > 0;
  const criteriaKey = criteria.toString();
  const value = draft?.source === criteriaKey ? draft.text : query;
  const discovery = useDiscovery(value);
  const recent = discovery.account ? [] : localRecent;
  const view = params.get("view") === "list" ? "list" : "grid";
  const order = params.get("sort") ?? "default";
  const requestedPage = Number(params.get("page"));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const capture = useCallback(() => {
    if (!root.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    activeFlip.current?.progress(1);
    pendingFlip.current = Flip.getState(root.current.querySelectorAll("[data-flip-id]"));
  }, []);
  const catalogResult = useSearchResults(criteriaKey, page, capture);
  const fullSongs = discovery.matches?.songs?.filter(song => song.audioFile);
  const useGlobal = fullSongs?.length && page === 1 && criteria.size === 1 && criteria.get("q") === value.trim() &&
    !catalogResult.response?.data?.length && catalogResult.status !== "loading";
  const result = useGlobal ? { ...catalogResult, status: "ready", response: { data: fullSongs, pagination: { total: fullSongs.length, pages: 1 } } } : catalogResult;
  const catalog = useSongRequest(loadCatalog);
  const artistRequest = useSongRequest(loadArtists);
  const featuredArtists = artistRequest.response?.data?.filter(artist => artist.artist).slice(0, 5) ?? [];
  const genres = useMemo(() => {
    const groups = new Map();
    for (const song of catalog.response?.data ?? []) {
      const name = song.genre?.trim();
      if (!name) continue;
      const key = mood(name);
      const group = groups.get(key) ?? { name, cover: song.coverImage, count: 0 };
      group.count++;
      groups.set(key, group);
    }
    return [...groups.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "vi"));
  }, [catalog.response]);
  const latest = useMemo(() => [...(catalog.response?.data ?? [])].sort((a, b) => orderDate(b) - orderDate(a)).slice(0, 5), [catalog.response]);
  const rows = result.response?.data ?? [];
  const sorted = order === "latest" ? [...rows].sort((a, b) => orderDate(b) - orderDate(a))
    : order === "plays" ? [...rows].sort((a, b) => (b.totalListens ?? 0) - (a.totalListens ?? 0))
      : rows;

  useEffect(() => {
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(localRecent)); } catch { /* Storage is optional. */ }
  }, [localRecent]);
  useLayoutEffect(() => { pendingParams.current = params; }, [params]);
  const urlKey = params.toString();
  useEffect(() => () => window.clearTimeout(timer.current), [urlKey]);

  useLayoutEffect(() => {
    const media = gsap.matchMedia(root.current);
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.timeline({ defaults: { ease: "power3.out" } })
        .from(".find-header h1 span", { yPercent: 100, duration: .58 }, 0)
        .from(".find-header p", { clipPath: "inset(0 100% 0 0)", duration: .48, stagger: .12 }, .05)
        .from(".find-header__signal path", { strokeDashoffset: 1, duration: .92 }, 0)
        .from(".find-command__field", { scaleX: .97, duration: .5 }, .09);
    });
    return () => media.revert();
  }, []);

  useLayoutEffect(() => {
    const previous = pendingFlip.current;
    if (!previous || !root.current) return;
    pendingFlip.current = null;
    activeFlip.current = Flip.from(previous, {
      targets: root.current.querySelectorAll("[data-flip-id]"),
      duration: .43,
      ease: "power2.inOut",
      scale: true,
      nested: true,
      onEnter: (nodes) => gsap.fromTo(nodes.filter(node => node.hasAttribute("data-find-motion")),
        { opacity: .3, y: 7 }, { opacity: 1, y: 0, duration: .32, stagger: .035, clearProps: "opacity,transform" }),
    });
  }, [active, criteriaKey, result.response, result.status, order, view, page]);

  useEffect(() => () => { activeFlip.current?.kill(); }, []);

  function commit(next, replace = false) {
    window.clearTimeout(timer.current);
    if (next.toString() === pendingParams.current.toString()) return;
    pendingParams.current = next;
    capture();
    setParams(next, { replace, preventScrollReset: true });
  }

  function remember(term) {
    if (!discovery.account && term) setRecent(items => [term, ...items.filter(item => mood(item) !== mood(term))].slice(0, 8));
  }

  function applyQuery(text, { automatic = false } = {}) {
    const term = text.trim();
    const next = new URLSearchParams(pendingParams.current);
    TEXT_KEYS.forEach(key => next.delete(key));
    if (term) {
      next.delete("releaseDate");
      next.set("q", term);
    }
    next.delete("page");
    setDraft(null);
    if (!automatic) {
      discovery.submit(term);
      setPulse(count => count + 1);
      remember(term);
    }
    const replace = automatic && typed.current && params.has("q");
    typed.current = automatic;
    commit(next, replace);
  }

  function changeInput(text, composing) {
    discovery.typing();
    window.clearTimeout(timer.current);
    setDraft({ source: criteriaKey, text });
    if (!composing && text.trim() !== query) timer.current = window.setTimeout(() => applyQuery(text, { automatic: true }), 300);
  }

  function applyDraft(next) {
    if (draft?.source !== criteriaKey) return;
    TEXT_KEYS.forEach(key => next.delete(key));
    if (value.trim()) {
      next.delete("releaseDate");
      next.set("q", value.trim());
    }
    next.delete("page");
    setDraft(null);
  }

  function selectGenre(name) {
    const next = new URLSearchParams(pendingParams.current);
    next.delete("releaseDate");
    next.delete("page");
    applyDraft(next);
    if (name) next.set("genre", name);
    else next.delete("genre");
    typed.current = false;
    commit(next);
  }

  function setDate(nextDate) {
    const next = new URLSearchParams(pendingParams.current);
    if (nextDate) {
      FILTER_KEYS.forEach(key => next.delete(key));
      next.set("releaseDate", nextDate);
    } else next.delete("releaseDate");
    next.delete("page");
    setDraft(null);
    typed.current = false;
    commit(next);
  }

  function reset() {
    const next = new URLSearchParams(pendingParams.current);
    FILTER_KEYS.forEach(key => next.delete(key));
    next.delete("page");
    setDraft(null);
    typed.current = false;
    commit(next);
  }

  function setDisplay(key, option, initial) {
    const next = new URLSearchParams(pendingParams.current);
    applyDraft(next);
    if (option === initial) next.delete(key);
    else next.set(key, option);
    commit(next);
  }

  function removeRecent(term) {
    setRecent(items => term ? items.filter(item => item !== term) : []);
  }

  function pageLink(value) {
    const next = new URLSearchParams(params);
    if (value > 1) next.set("page", value);
    else next.delete("page");
    return { search: next.size ? `?${next}` : "" };
  }

  const normalizedInput = mood(value.trim());
  const matching = discovery.matches?.songs ?? (normalizedInput && normalizedInput === mood(query) && result.status === "ready" ? rows.slice(0, 5) : []);
  const suggestions = [];
  function group(label, options) { if (options.length) suggestions.push({ label, options }); }
  const matchingArtists = new Map();
  const matchingAlbums = new Map();
  for (const song of matching) {
    const artist = song.artistDetails?._id ?? song.artistId;
    const album = song.albumDetails?._id ?? song.albumId;
    if (artist && songArtist(song)) matchingArtists.set(artist, {
      id: `artist-${artist}`, kind: "artist", title: songArtist(song), image: song.artistDetails?.avatar,
      action: () => { remember(value.trim()); navigate(`/artists/${encodeURIComponent(artist)}`); },
    });
    if (album && (song.albumDetails?.name ?? song.album)) matchingAlbums.set(album, {
      id: `album-${album}`, kind: "album", title: song.albumDetails?.name ?? song.album, image: song.albumDetails?.coverImage,
      action: () => { remember(value.trim()); navigate(`/albums/${encodeURIComponent(album)}`); },
    });
  }
  group("Bài hát", matching.slice(0, 4).map(song => ({
    id: `song-${song._id}`, kind: "track", title: song.title, image: song.coverImage, meta: songArtist(song),
    action: () => { remember(value.trim()); navigate(songUrl(song._id)); },
  })));
  if (!discovery.matches) group("Nghệ sĩ", [...matchingArtists.values()].slice(0, 2));
  if (!discovery.matches) group("Album", [...matchingAlbums.values()].slice(0, 2));
  const categories = [["artists", "Nghệ sĩ"], ["albums", "Album"], ["playlists", "Playlist"]];
  for (const [key, label] of categories) {
    group(label, (discovery.matches?.[key] ?? []).map(item => ({
      id: key + item._id, title: item.name, image: item.avatar ?? item.coverImage,
      action: () => navigate("/" + key + "/" + item._id)
    })));
  }
  group("Thể loại", genres.filter(item => normalizedInput && mood(item.name).includes(normalizedInput)).slice(0, 3).map(item => ({
    id: `genre-${item.name}`, title: item.name, action: () => selectGenre(item.name),
  })));
  group("Tìm kiếm gần đây", recent.filter(term => !normalizedInput || mood(term).includes(normalizedInput)).slice(0, 4).map(term => ({
    id: `recent-${term}`, kind: "recent", title: term, action: () => applyQuery(term),
  })));

  const toolbarGenres = genre && !genres.some(item => mood(item.name) === mood(genre)) ? [...genres, { name: genre }] : genres;
  const filterCount = Number(Boolean(genre)) + Number(Boolean(date));
  const pagination = result.response?.pagination;
  const total = pagination?.total ?? rows.length;
  const busy = active && (result.status === "loading" || value.trim() !== query);
  const dateLabel = date && Number.isFinite(Date.parse(date)) ? dateFormat.format(new Date(date)) : date;
  const label = [query, genre, dateLabel].filter(Boolean).join(" · ");

  return <main ref={root} className="find-page" data-mode={active ? "results" : "discovery"}>
    <div className="find-shell">
      <header className="find-header">
        <p>LET’S HEAR / FIND YOUR SOUND</p>
        <h1><span>Bạn muốn nghe gì?</span></h1>
        <p>Tìm thấy giai điệu dành riêng cho bạn.</p>
        <svg className="find-header__signal" viewBox="0 0 330 94" aria-hidden="true" fill="none">
          <path pathLength="1" d="M1 48h41c14 0 19-17 29-17s13 30 25 30 16-48 27-48 14 67 28 67 16-79 29-79 16 88 30 88 17-63 29-63 15 36 26 36 17-14 31-14h33" />
          <path pathLength="1" d="M1 48h329" />
        </svg>
      </header>
      <div className="find-command-wrap">
        <SearchCommand inputRef={input} value={value} onChange={changeInput} submit={applyQuery} suggestions={suggestions} loading={busy} />
        {discovery.account && <div className="search-cloud">
          <label><input type="checkbox" checked={discovery.enabled} onChange={discovery.toggle} /> Lưu tìm kiếm vào tài khoản</label>
          {!active && discovery.history.length > 0 && <div>Lịch sử tài khoản
            {discovery.history.map(entry => <span key={entry._id}><button onClick={() => applyQuery(entry.text)}>{entry.text}</button>
              <button aria-label={"Xóa " + entry.text} onClick={() => discovery.remove(entry._id)}>×</button></span>)}
            <button onClick={() => discovery.remove()}>Xóa tất cả</button></div>}
          {!active && discovery.trending.length > 0 && <div>Xu hướng {discovery.trending.map(term =>
            <button key={term} onClick={() => applyQuery(term)}>{term}</button>)}</div>}
          {active && query === value.trim() && categories.map(([key, label]) => discovery.matches?.[key]?.length > 0 &&
            <div key={key}>{label}{discovery.matches[key].map(item =>
              <Link key={item._id} to={"/" + key + "/" + item._id}>{item.name}</Link>)}</div>)}
        </div>}
        {pulse > 0 && <i key={pulse} className="find-command-pulse" aria-hidden="true" />}
      </div>
      <div className="find-toolbar" data-flip-id="find-toolbar">
        <div className="find-toolbar__genres" role="group" aria-label="Lọc thể loại">
          {["", ...toolbarGenres.map(item => item.name)].map(name => {
            const selected = !date && mood(genre) === mood(name);
            return <button key={name} type="button" aria-pressed={selected} onClick={() => selectGenre(name)}>
              {selected && <i data-flip-id="find-chip-selected" />}
              <span>{name || "Tất cả"}</span>{selected && name && <Check size={13} aria-hidden="true" />}
            </button>;
          })}
        </div>
        <div className="find-toolbar__options">
          <SearchDatePicker value={date} onChange={setDate} />
          {active && <>
            <label className="find-sort"><span>Trang này</span>
              <select aria-label="Sắp xếp kết quả trên trang này" value={["plays", "latest"].includes(order) ? order : "default"}
                onChange={event => setDisplay("sort", event.target.value, "default")}>
                <option value="default">Mặc định</option><option value="latest">Mới nhất</option><option value="plays">Nhiều lượt nghe</option>
              </select>
            </label>
            <div className="find-view" role="group" aria-label="Kiểu hiển thị">
              <button type="button" aria-pressed={view === "grid"} aria-label="Dạng lưới" title="Dạng lưới" onClick={() => setDisplay("view", "grid", "grid")}><Grid2X2 size={17} /></button>
              <button type="button" aria-pressed={view === "list"} aria-label="Dạng danh sách" title="Dạng danh sách" onClick={() => setDisplay("view", "list", "grid")}><List size={19} /></button>
            </div>
            <button type="button" className="find-clear-all" onClick={reset}><X size={15} aria-hidden="true" /> Xóa {filterCount ? `(${filterCount})` : ""}</button>
          </>}
        </div>
      </div>
      {active ? <section className="find-results" aria-labelledby="find-results-title" aria-busy={busy}>
        <header className="find-section-title">
          <h2 id="find-results-title">Kết quả tìm kiếm{label && <span> / {label}</span>}</h2>
          <p role="status">{result.status === "ready" ? `${int.format(total)} bài hát` : busy ? "Đang cập nhật…" : ""}</p>
        </header>
        {sorted.length > 0 && result.status !== "error"
          ? <SearchTracks songs={sorted} view={view} busy={busy} spotlight={sorted.length === 1} offset={(page - 1) * PAGE_SIZE} />
          : <SearchFeedback status={result.status} text={label} message={result.message} retry={result.retry} reset={reset} />}
        {!busy && result.status === "ready" && (pagination?.pages > 1 || page > 1) && <nav className="find-pagination" aria-label="Phân trang kết quả">
          {page > 1 && <Link to={pageLink(page - 1)} onClick={capture}><ArrowLeft size={17} /> Trang trước</Link>}
          <span>Trang {page}{pagination.pages > 0 && ` / ${pagination.pages}`}</span>
          {page < pagination.pages && <Link to={pageLink(page + 1)} onClick={capture}>Trang sau <ArrowRight size={17} /></Link>}
        </nav>}
      </section> : <SearchDiscovery genres={genres} songs={latest} artists={featuredArtists} recent={recent}
        selectGenre={selectGenre} submit={applyQuery} removeRecent={removeRecent} status={catalog.status} retry={catalog.retry} />}
    </div>
  </main>;
}
