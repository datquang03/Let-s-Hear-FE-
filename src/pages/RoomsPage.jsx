import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { toast } from "sonner";
import { useMusicPlayer } from "../contexts/musicPlayerContext";
import { roomsApi } from "../services/roomsApi";
import { searchApi, validTerm } from "../services/searchApi";
import songApi from "../services/songApi";
import "./rooms.css";

function Lobby({ enter, busy }) {
  const [rooms, setRooms] = useState(null);
  const [code, setCode] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    roomsApi("", "", null, controller.signal).then(({ data }) => setRooms(data))
      .catch(() => { if (!controller.signal.aborted) setRooms(false); });
    return () => controller.abort();
  }, []);
  const [id, invite] = code.trim().split(/\s+/);
  return <>
    <section>
      <h2>Mở phòng mới</h2>
      <p>Mời tối đa 19 người khác cùng nghe và bình chọn bài tiếp theo.</p>
      <button disabled={busy} onClick={() => enter("")}>Tạo phòng</button>
    </section>
    <section>
      <h2>Nhận được lời mời?</h2>
      <form onSubmit={e => { e.preventDefault(); void enter(id, invite); }}>
        <input type="password" autoComplete="off" aria-label="Mã phòng và mã mời" placeholder="Dán lời mời riêng" value={code} onChange={e => setCode(e.target.value)} />
        <button disabled={busy || !/^[a-f0-9]{24}$/i.test(id) || !/^[\w-]{32}$/.test(invite)}>Tham gia</button>
      </form>
    </section>
    <section><h2>Phòng của bạn</h2>
      {rooms === null ? "Đang tải…" : !rooms ? "Không tải được danh sách phòng." : !rooms.length ? "Bạn chưa tham gia phòng nào." :
        rooms.map(r => <button disabled={busy} key={r._id} onClick={() => enter(r._id)}>Mở phòng · {r._id.slice(-6)}</button>)}
    </section>
  </>;
}

function QueueItem({ item, current, account, host, command, busy }) {
  const [song, setSong] = useState(null);
  useEffect(() => {
    if (current) return;
    const controller = new AbortController();
    songApi.getSongById(item.song, { signal: controller.signal }).then(({ data }) => setSong(data)).catch(() => {});
    return () => controller.abort();
  }, [item.song, current]);
  const voted = item.votes.includes(account);
  return <div className="room-row">
    <span>{current ? "Đang chọn" : song ? song.title + " · " + song.artist : "Bài " + item.song.slice(-6)}</span>
    {!current && <button aria-pressed={voted} disabled={busy} onClick={() => command(voted ? "UNVOTE" : "VOTE", { itemId:item._id })}>
      {voted ? "Hủy bình chọn" : "Bình chọn"} · {item.votes.length}</button>}
    {host && <button disabled={busy} onClick={() => command("REMOVE", { itemId:item._id })}>Gỡ</button>}
  </div>;
}

function Party({ player, account }) {
  const { room, host, busy, command, react, disconnect } = player.listening;
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState([]);
  const [page, setPage] = useState(0);
  const offset = Math.min(page, Math.max(0, Math.ceil(room.queue.length / 6) - 1)) * 6;
  useEffect(() => {
    if (!validTerm(query)) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchApi.find(query, true, controller.signal).then(({ data }) => {
        if (!controller.signal.aborted) setMatches(data.songs);
      }).catch(() => {});
    }, 350);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [query]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(room._id + " " + room.invite);
      toast.success("Đã sao chép. Chỉ chia sẻ riêng với người bạn muốn mời.");
    } catch { toast.error("Trình duyệt chặn sao chép."); }
  }
  return <>
    <section>
      <small>PHÒNG {room._id.slice(-6)} · {host ? "CHỦ PHÒNG" : "THÀNH VIÊN"} · {room.members.length}/20</small>
      <h2>{player.song?.title ?? (room.queue.length ? "Đang tải bài…" : "Thêm bài đầu tiên")}</h2>
      <p>{player.error || player.song?.artist}</p>
      {player.song && (host || (room.playing && !player.playing)) &&
        <button disabled={busy} onClick={player.toggle}>{room.playing ? player.playing ? "Tạm dừng" : "Tham gia nghe" : "Phát"}</button>}
      {host && room.queue.length > 0 && <button disabled={busy} onClick={() => command("NEXT")}>Bài tiếp</button>}
      <div>{["❤️","🔥","👏","🎵","😂","👍"].map(emoji => <button key={emoji} disabled={busy} onClick={() => react(emoji)}>{emoji}</button>)}</div>
    </section>
    <section>
      <h2>Hàng đợi · {room.queue.length}</h2>
      <input type="search" maxLength={80} placeholder="Tìm bài để thêm…" aria-label="Tìm bài" value={query} onChange={e => { setQuery(e.target.value); setMatches([]); }} />
      {matches.map(s => <div className="room-row" key={s._id}><span>{s.title} · {s.artist}</span>
        <button disabled={busy} onClick={() => command("ADD", { songId:s._id })}>+ Thêm</button></div>)}
      {room.queue.slice(offset, offset + 6).map((item,i) => <QueueItem key={item._id} {...{ item, account, host, busy, command }} current={offset + i === 0} />)}
      {offset > 0 && <button onClick={() => setPage(offset / 6 - 1)}>Trang trước</button>}
      {offset + 6 < room.queue.length && <button onClick={() => setPage(offset / 6 + 1)}>Trang sau</button>}
    </section>
    <section><h2>Quản lý phòng</h2>
      {host && <>
        <button onClick={copy}>Sao chép lời mời</button>
        <button disabled={busy} onClick={() => command("ROTATE_INVITE")}>Đổi mã mời</button>
        {room.members.filter(id => id !== account).map(userId => <div className="room-row" key={userId}>
          <Link to={"/profile/" + userId}>Thành viên · {userId.slice(-6)}</Link>
          <button disabled={busy} onClick={() => window.confirm("Chuyển quyền chủ phòng?") && command("TRANSFER", { userId })}>Trao quyền</button>
          <button disabled={busy} onClick={() => window.confirm("Mời thành viên này ra khỏi phòng?") && command("KICK", { userId })}>Mời ra</button>
        </div>)}
      </>}
      <div><button disabled={busy} onClick={disconnect}>Về nghe riêng</button>
        <button disabled={busy} onClick={() => command("LEAVE")}>Rời phòng</button>
        {host && <button disabled={busy} onClick={() => window.confirm("Đóng phòng cho tất cả thành viên?") && command("CLOSE")}>Đóng phòng</button>}
      </div>
    </section>
  </>;
}

export default function RoomsPage() {
  const player = useMusicPlayer();
  const account = useSelector(s => s.auth.currentUser?._id ?? s.auth.currentUser?.id);
  return <main className="rooms"><small>LET’S HEAR / LISTEN TOGETHER</small><h1>Nghe chung</h1>
    {!account ? <Link to="/login">Đăng nhập để tham gia</Link> : player.listening.room ?
      <Party player={player} account={account} /> : <Lobby key={account} {...player.listening} />}
  </main>;
}
