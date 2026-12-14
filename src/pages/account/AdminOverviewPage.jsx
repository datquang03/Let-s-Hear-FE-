import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Link } from "react-router-dom";
import { ArrowUpRight, AudioLines, CalendarDays, Clock3, Download, RefreshCw, Disc3, Headphones, Music2, Repeat2, UserRound, Users } from "lucide-react";
import AlbumCover from "../../components/AlbumCover";
import useAuth from "../../contexts/useAuth";
import api from "../../services/api";
import { getErrorMessage } from "../../utils/errorHandler";
import "./admin-overview.css";

const number = new Intl.NumberFormat("vi-VN");
const shortDate = new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" });
const fullDate = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeZone: "Asia/Bangkok" });
const hourLabel = (hour) => `${String(hour).padStart(2, "0")}:00`;
const dayLabel = (date) => shortDate.format(new Date(`${date}T12:00:00+07:00`));
const duration = (seconds) => seconds < 60 ? `${number.format(Math.floor(seconds))} giây`
  : seconds < 3600 ? `${number.format(Math.floor(seconds / 60))} phút`
  : `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(seconds / 3600)} giờ`;

const libraryMetrics = [
  ["users", "Tài khoản", Users, "/dashboard/users"], ["songs", "Bài hát", Music2, "/dashboard/songs"],
  ["albums", "Album", Disc3, "/dashboard/albums"], ["artists", "Nghệ sĩ", UserRound, "/dashboard/artists"],
];
const listeningMetrics = [
  ["listens", "Lượt nghe", AudioLines], ["listenedSeconds", "Thời gian nghe", Clock3],
  ["uniqueListeners", "Người nghe duy nhất", Headphones], ["repeatListeners", "Nghe từ 2 lượt", Repeat2],
];

function Metrics({ values, fields }) {
  return <dl className="admin-overview__metrics">{fields.map(([key, label, Icon, to]) => (
    <div key={key}><dt><Icon size={17} aria-hidden="true" />{to ? <Link to={to}>{label}<ArrowUpRight size={14} aria-hidden="true" /></Link> : label}</dt>
      <dd>{key === "listenedSeconds" ? duration(values[key]) : number.format(values[key])}</dd></div>
  ))}</dl>;
}

function Trend({ rows, hourly = false }) {
  const [metric, setMetric] = useState("listens");
  const [point, setPoint] = useState(null);
  const id = useId();
  const format = metric === "listenedSeconds" ? duration : number.format;
  const label = (row) => hourly ? hourLabel(row.hour) : dayLabel(row.date);
  const max = Math.max(1, ...rows.map(row => row[metric]));
  const index = point === null ? null : Math.min(point, rows.length - 1);
  const active = index === null ? null : rows[index];
  const coordinates = rows.map((row, i) => [rows.length === 1 ? 300 : i * 600 / (rows.length - 1), 154 - row[metric] / max * 134]);
  const line = coordinates.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
  const peak = rows.reduce((best, row) => !best || row[metric] > best[metric] ? row : best, null);
  return <section className="admin-overview__panel">
    <header><h2>{hourly ? "Khung giờ nghe" : "Xu hướng theo ngày"}</h2>
      <select aria-label={hourly ? "Chỉ số theo giờ" : "Chỉ số theo ngày"} value={metric} onChange={event => setMetric(event.target.value)}>
        <option value="listens">Lượt nghe</option><option value="listenedSeconds">Thời gian nghe</option>
        {!hourly && <option value="uniqueListeners">Người nghe duy nhất</option>}
      </select>
    </header>
    <p className="admin-overview__hint">{peak?.[metric] > 0 ? `Cao nhất lúc ${label(peak)} · ${format(peak[metric])}` : "Chưa ghi nhận dữ liệu cho chỉ số này."}</p>
    {!!rows.length && <div className="analytics-chart">
      <div className="admin-overview__scale" aria-hidden="true"><span>{format(max)}</span><span>0</span></div>
      <div className="analytics-chart__plot"
        onPointerMove={event => {
          const bounds = event.currentTarget.getBoundingClientRect();
          setPoint(Math.max(0, Math.min(rows.length - 1, Math.round((event.clientX - bounds.left) / bounds.width * (rows.length - 1)))));
        }} onPointerLeave={() => setPoint(null)} onPointerDown={event => {
          if (event.pointerType === "touch") {
            const bounds = event.currentTarget.getBoundingClientRect();
            setPoint(Math.max(0, Math.min(rows.length - 1, Math.round((event.clientX - bounds.left) / bounds.width * (rows.length - 1)))));
          }
        }}>
        {hourly ? <div className="analytics-hourly" aria-hidden="true">
          {rows.map((row, i) => <i key={row.hour} data-active={index === i} style={{ "--height": `${row[metric] / max * 100}%` }} />)}
        </div> : <svg viewBox="0 0 600 154" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%"><stop stopColor="#a78bfa" stopOpacity=".52" /><stop offset="1" stopColor="#a78bfa" stopOpacity=".03" /></linearGradient></defs>
          {rows.length > 1 && <path d={`${line} L600,154 L0,154 Z`} fill={`url(#${id})`} />}
          <path className="analytics-line" d={line} pathLength="1" />
          {rows.length === 1 && <circle className="analytics-point" cx={300} cy={coordinates[0][1]} r="4" />}
          {active && <><line className="analytics-crosshair" x1={coordinates[index][0]} x2={coordinates[index][0]} y1="0" y2="154" />
            <circle className="analytics-point" cx={coordinates[index][0]} cy={coordinates[index][1]} r="4" /></>}
        </svg>}
        {active && <span className="analytics-tooltip">{label(active)} · {format(active[metric])}</span>}
        <input className="analytics-chart__keyboard" type="range" min="0" max={Math.max(0, rows.length - 1)} value={index ?? 0}
          aria-label={hourly ? "Xem giá trị từng giờ" : "Xem giá trị từng ngày"}
          aria-valuetext={active ? `${label(active)}: ${format(active[metric])}` : `${label(rows[0])}: ${format(rows[0][metric])}`}
          onFocus={() => setPoint(index ?? 0)} onBlur={() => setPoint(null)} onChange={event => setPoint(Number(event.target.value))} />
      </div>
    </div>}
    {!!rows.length && <div className="admin-overview__axis" aria-hidden="true"><span>{label(rows[0])}</span>{rows.length > 1 && <span>{label(rows.at(-1))}</span>}</div>}
    <details><summary>Xem dữ liệu</summary>
      <div className="admin-overview__table-wrap"><table><thead><tr><th scope="col">{hourly ? "Giờ" : "Ngày"}</th><th scope="col">Lượt nghe</th><th scope="col">Thời gian</th>{!hourly && <th scope="col">Người nghe</th>}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.date ?? row.hour}><th scope="row">{label(row)}</th><td>{number.format(row.listens)}</td><td>{duration(row.listenedSeconds)}</td>{!hourly && <td>{number.format(row.uniqueListeners)}</td>}</tr>)}</tbody>
      </table></div>
    </details>
  </section>;
}

function Ranking({ rows, songs = false }) {
  const max = Math.max(1, ...rows.map(row => row.listens));
  return <section className="admin-overview__panel">
    <header><h2>{songs ? "Bài hát được nghe nhiều" : "Thể loại được nghe nhiều"}</h2></header>
    {rows.length ? <div className="admin-overview__table-wrap"><table>
      <thead><tr><th scope="col">Hạng</th><th scope="col">{songs ? "Bài hát" : "Thể loại"}</th><th scope="col">Lượt nghe</th><th scope="col">Thời gian</th></tr></thead>
      <tbody>{rows.map((item, index) => <tr key={item.songId ?? item.genre}>
        <td>{index + 1}</td>
        <th scope="row">{songs ? <div className="admin-overview__track">
          <AlbumCover coverImage={item.song?.coverImage} />
          <span>{item.song ? <Link to={`/songs/${encodeURIComponent(item.songId)}`}>{item.song.title}</Link> : "Bài hát không còn thông tin"}
            <small>{item.song?.artist ?? (!item.song ? item.songId : "")}</small></span>
        </div> : item.genre}</th>
        <td>{number.format(item.listens)}<div className="analytics-rank-meter" aria-hidden="true"><i style={{width: `${item.listens / max * 100}%`}} /></div></td><td>{duration(item.listenedSeconds)}</td>
      </tr>)}</tbody>
    </table></div> : <p className="admin-overview__hint">Chưa có dữ liệu xếp hạng trong kỳ.</p>}
  </section>;
}

const genreColors = { phonk: "#b6a0ff", romance: "#fb90af", electronic: "#6bd8df", jazz: "#f5d38a", rock: "#ff777b", classical: "#f4e2bb" };
const extraColors = ["#86cbac", "#bc9df0", "#f6a879", "#82a9ed"];

function Genres({ rows }) {
  const [metric, setMetric] = useState("listens");
  const [selected, setSelected] = useState(null);
  const format = metric === "listenedSeconds" ? duration : number.format;
  const total = rows.reduce((sum, row) => sum + row[metric], 0);
  const current = rows.find(row => row.genre === selected);
  const slices = [];
  let offset = 0;
  for (const [i, row] of rows.entries()) {
    const length = total ? row[metric] / total * 100 : 0;
    const result = { ...row, length, offset, color: genreColors[row.genre.toLowerCase()] ?? extraColors[i % extraColors.length] };
    offset += length;
    slices.push(result);
  }
  return <section className="admin-overview__panel analytics-genres">
    <header><h2>Phân bổ thể loại</h2><select aria-label="Chỉ số phân bổ thể loại" value={metric} onChange={event => setMetric(event.target.value)}>
      <option value="listens">Lượt nghe</option><option value="listenedSeconds">Thời gian nghe</option></select></header>
    <p className="admin-overview__hint">Tỷ trọng trong các thể loại được xếp hạng.</p>
    {total > 0 ? <>
      <div className="analytics-donut">
        <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="47" className="analytics-donut__base" />
          {slices.filter(row=>row.length>0).map(row => <circle key={row.genre} cx="60" cy="60" r="47" pathLength="100"
            stroke={row.color} strokeDasharray={`${row.length} ${100 - row.length}`} strokeDashoffset={-row.offset}
            opacity={!current || current.genre === row.genre ? 1 : .27} />)}
        </svg>
        <div><strong>{format(current?.[metric] ?? total)}</strong><small>{current?.genre ?? "Trong bảng xếp hạng"}</small></div>
      </div>
      <ul className="analytics-legend">{slices.map(row => <li key={row.genre}>
        <button type="button" aria-pressed={selected === row.genre} onClick={() => setSelected(selected === row.genre ? null : row.genre)}>
          <i style={{background:row.color}} /><span>{row.genre}<small>{number.format(row.listens)} lượt · {duration(row.listenedSeconds)}</small></span><b>{row.length.toLocaleString("vi-VN",{maximumFractionDigits:1})}%</b>
        </button></li>)}</ul>
    </> : <p className="analytics-empty">Chưa có dữ liệu phân bổ cho chỉ số này.</p>}
    {rows.length > 0 && <details><summary>Xem dữ liệu thể loại</summary><ul>{rows.map(row => <li key={row.genre}>
      <Link to={`/search?${new URLSearchParams({genre:row.genre})}`}>{row.genre}</Link> · {number.format(row.listens)} lượt · {duration(row.listenedSeconds)}
    </li>)}</ul></details>}
  </section>;
}

function Audience({ data }) {
  const { listens, uniqueListeners, repeatListeners, listenedSeconds } = data.listening;
  const ratio = (a,b) => b ? a/b : null;
  const decimal = new Intl.NumberFormat("vi-VN",{maximumFractionDigits:1});
  const peak = data.hourly.reduce((best,row) => row.listens > (best?.listens ?? 0) ? row : best,null);
  const top = data.topSongs[0];
  return <section className="admin-overview__panel analytics-audience">
    <h2>Thông tin người nghe</h2>
    <dl>
      <div><dt>Lượt mỗi người nghe</dt><dd>{uniqueListeners ? decimal.format(ratio(listens,uniqueListeners)) : "—"}</dd></div>
      <div><dt>Nghe từ hai lượt trở lên</dt><dd>{uniqueListeners ? `${decimal.format(ratio(repeatListeners,uniqueListeners)*100)}%` : "—"}</dd></div>
      <div><dt>Thời gian mỗi lượt</dt><dd>{listens ? duration(ratio(listenedSeconds,listens)) : "—"}</dd></div>
    </dl>
    <ul>
      {top && <li>Bài dẫn đầu <strong>{top.song?.title ?? "Bài hát không còn thông tin"}</strong> · {number.format(top.listens)} lượt</li>}
      {data.topGenres[0] && <li>Thể loại dẫn đầu <strong>{data.topGenres[0].genre}</strong></li>}
      {peak && <li>Giờ cao điểm <strong>{hourLabel(peak.hour)}</strong> · {number.format(peak.listens)} lượt</li>}
      <li>Tổng thời gian trong kỳ <strong>{duration(listenedSeconds)}</strong></li>
    </ul>
  </section>;
}

function exportReport(data) {
  const safeCell = value => {
    let text = String(value ?? "");
    if (/^[\s]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"','""') + '"';
  };
  const rows = [
    ["Khoảng thống kê", data.period.from, data.period.to, data.period.timeZone],
    ["Thư viện", "Chỉ số", "Giá trị"],
    ...libraryMetrics.map(([key,label]) => ["Thư viện",label,data.overview[key]]),
    ...listeningMetrics.map(([key,label]) => ["Hoạt động",label,data.listening[key]]),
    ["Theo ngày", "Ngày", "Lượt nghe", "Giây nghe", "Người nghe"],
    ...data.daily.map(row=>["Theo ngày",row.date,row.listens,row.listenedSeconds,row.uniqueListeners]),
    ["Theo giờ", "Khung giờ", "Lượt nghe", "Giây nghe"],
    ...data.hourly.map(row=>["Theo giờ",hourLabel(row.hour),row.listens,row.listenedSeconds]),
    ["Bài hát", "Tên hoặc ID", "Lượt nghe", "Giây nghe"],
    ...data.topSongs.map(row=>["Bài hát",row.song?.title ?? row.songId,row.listens,row.listenedSeconds]),
    ["Thể loại", "Tên", "Lượt nghe", "Giây nghe"],
    ...data.topGenres.map(row=>["Thể loại",row.genre,row.listens,row.listenedSeconds]),
  ];
  const url = URL.createObjectURL(new Blob(["\uFEFF",rows.map(row=>row.map(safeCell).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = "lets-hear-analytics.csv"; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function DashboardStats() {
  const [days, setDays] = useState(30);
  const [custom, setCustom] = useState("");
  const [limit, setLimit] = useState(10);
  const [retry, setRetry] = useState(0);
  const [snapshot, setSnapshot] = useState(null);
  const key = `${days}:${limit}:${retry}`;
  const result = snapshot?.result;
  const data = result?.value;
  const pending = snapshot?.key !== key;
  const failure = pending ? null : snapshot?.error;
  const root = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/admin/dashboard", { params: { days, limit }, signal: controller.signal }).then(({data: response}) => {
      if (!controller.signal.aborted) setSnapshot({ key, result: { value: response.data, updated: new Date() } });
    }, error => {
      if (controller.signal.aborted) return;
      const status = error.response?.status;
      setSnapshot(previous => ({
        key,
        result: status === 401 || status === 403 ? null : previous?.result,
        error: { status, message: status === 401 ? "Phiên đăng nhập đã hết hạn." : status === 403
          ? "Bạn không có quyền xem thống kê." : getErrorMessage(error, "Không thể tải thống kê.") },
      }));
    });
    return () => controller.abort();
  }, [days, limit, key]);

  const hasData = Boolean(data);
  useLayoutEffect(() => {
    if (!hasData || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const context = gsap.context(() => {
      gsap.from(".analytics-entrance", { opacity: .55, y: 12, stagger: .055, ease: "power3.out", duration: .48, clearProps: "opacity,transform" });
    }, root);
    return () => context.revert();
  }, [hasData]);

  return <div ref={root} className="analytics-body">
    <div className="admin-overview__filters" aria-label="Điều khiển báo cáo">
      <label><CalendarDays size={17} aria-hidden="true" /> Khoảng thống kê <select value={custom !== "" ? "custom" : days} onChange={event => {
        if(event.target.value !== "custom") {
          setDays(Number(event.target.value));
          setCustom("");
        }
        else setCustom(String(days));
      }}>
        {[1,7,14,30,60,90].map(value=><option key={value} value={value}>{value===1 ? "Hôm nay" : `${value} ngày`}</option>)}
        {![1,7,14,30,60,90].includes(days) && <option value={days}>{days} ngày</option>}
        <option value="custom">Số ngày tùy chỉnh</option>
      </select></label>
      {custom !== "" && <form onSubmit={event => {event.preventDefault();setDays(Number(custom));setCustom("");}}>
        <input type="number" min="1" max="90" step="1" required value={custom} aria-label="Số ngày, từ 1 đến 90" onChange={event=>setCustom(event.target.value || "1")} />
        <button type="submit">Áp dụng</button><button type="button" onClick={() => setCustom("")}>Hủy</button>
      </form>}
      <label>Số hạng <select value={limit} onChange={event=>setLimit(Number(event.target.value))}>
        {[5,10,15,25].map(value=><option key={value}>{value}</option>)}
      </select></label>
      <button type="button" aria-label="Làm mới báo cáo" disabled={pending} onClick={()=>setRetry(value=>value+1)}><RefreshCw size={16} /> Làm mới</button>
      <button type="button" disabled={!data || pending || Boolean(failure)} onClick={()=>exportReport(data)}><Download size={16} /> Xuất CSV</button>
    </div>
    <p className="analytics-request" role="status">{pending ? "Đang cập nhật thống kê…" : data ? `Cập nhật lúc ${result.updated.toLocaleTimeString("vi-VN",{timeZone:"Asia/Bangkok"})} (UTC+7)` : ""}</p>
    {failure && <div className="admin-overview__panel analytics-error"><p role="alert">{failure.message}{data && " Đang hiển thị dữ liệu lần tải trước."}</p>
      {failure.status === 401 ? <Link to="/login">Đăng nhập lại</Link> : failure.status !== 403 && <button type="button" onClick={()=>setRetry(value=>value+1)}>Thử lại</button>}
    </div>}
    {!data && pending && <div className="analytics-skeleton" aria-hidden="true"><i /><i /><i /></div>}
    {data && <>
      <section className="analytics-listening analytics-entrance">
        <header><div><h2>Nhịp nghe trong kỳ</h2><p>{fullDate.format(new Date(data.period.from))} – {fullDate.format(new Date(new Date(data.period.to).getTime() - 1))} · UTC+7</p></div><AudioLines size={38} aria-hidden="true" /></header>
        <Metrics fields={listeningMetrics} values={data.listening} />
      </section>
      <section className="admin-overview__section analytics-entrance" aria-labelledby="admin-library"><h2 id="admin-library">Thư viện hiện tại</h2><Metrics fields={libraryMetrics} values={data.overview} /></section>
      <div className="analytics-grid analytics-grid--activity analytics-entrance"><Trend rows={data.daily} /><Genres rows={data.topGenres} /></div>
      <div className="analytics-grid analytics-grid--tracks analytics-entrance"><Ranking rows={data.topSongs} songs /><Trend rows={data.hourly} hourly /></div>
      <Audience data={data} />
    </>}
  </div>;
}

export default function AdminOverviewPage() {
  const { currentUser, isLoading } = useAuth();
  return <main className="admin-overview">
    <header className="admin-overview__hero"><div><p>QUẢN TRỊ LET’S HEAR</p><h1>Tổng quan</h1><span>Phân tích hoạt động nghe và hiệu suất thư viện.</span></div>
      {currentUser?.role === "admin" && <Link to="/dashboard/songs">Quản lý bài hát</Link>}
    </header>
    {isLoading ? <p role="status">Đang kiểm tra tài khoản…</p> : currentUser?.role === "admin"
      ? <DashboardStats key={currentUser._id ?? currentUser.id} />
      : <p>Bạn cần quyền quản trị để xem trang này. {!currentUser && <Link to="/login">Đăng nhập</Link>}</p>}
  </main>;
}
