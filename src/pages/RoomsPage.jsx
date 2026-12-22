import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { Clipboard, Disc3, Headphones, Users, ArrowUpRight, Radio } from "lucide-react";
import { MotionConfig } from "motion/react";
import { useMusicPlayer } from "../contexts/musicPlayerContext";
import { roomsApi } from "../services/roomsApi";
import { getMediaUrl } from "../utils/mediaUrl";
import { parseInvite } from "../contexts/roomClock";
import { useDetails } from "./roomData";
import RoomStudio from "./RoomStudio";
import "./rooms.css";

function Spaces({ account, enter, busy }) {
  const [rooms,setRooms] = useState(null);
  const [limit,more] = useState(3);
  const [revision,retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    roomsApi("", "", null, controller.signal).then(({ data }) => {
      if (!controller.signal.aborted) setRooms(data);
    }).catch(() => { if (!controller.signal.aborted) setRooms(false); });
    return () => controller.abort();
  }, [revision]);
  const visible = rooms ? rooms.slice(0,limit) : [];
  const details = useDetails("room",visible.map(r=>r._id));
  const songs = useDetails("song",visible.map(r=>details[r._id]?.song));
  return <section className="lr-spaces">
    <h2>Phòng của bạn</h2>
    {rooms === null ? <div className="lr-skeleton" role="status" aria-label="Đang tải phòng"/> :
      !rooms ? <button onClick={() => retry(n=>n+1)}>Không tải được phòng · Thử lại</button> :
      !rooms.length ? <div className="lr-empty"><Headphones/>Âm nhạc hay hơn khi được sẻ chia.</div> :
      <div>{visible.map(r => {
        const detail = details[r._id];
        const track = songs[detail?.song];
        return <button key={r._id} disabled={busy} onClick={() => enter(r._id)} title="Quay lại phòng">
          {track?.coverImage ? <img src={getMediaUrl(track.coverImage)} loading="lazy" alt=""/> : <Disc3/>}
          <span><b>Phòng · {r._id.slice(-6)}</b>
            <small>{r.host===account ? "Chủ phòng" : "Thành viên"}{detail && " · "+detail.count+"/20"}</small>
            {detail && <small>{detail.playing ? "Đang phát" : detail.song ? "Tạm dừng" : "Chưa có bài"} {track?.title}</small>}
            <span>Quay lại phòng ↗</span>
          </span>
        </button>;
      })}</div>}
    {rooms?.length > limit && <button onClick={()=>more(n=>n+3)}>Xem thêm phòng</button>}
  </section>;
}

function Lobby({ account, listening }) {
  const { busy,enter,enteringMode,issue } = listening;
  const [code,setCode] = useState("");
  const [message,setMessage] = useState("");
  const pair = parseInvite(code);
  async function paste() {
    try { setCode(await navigator.clipboard.readText()); setMessage(""); }
    catch { setMessage("Hãy dán lời mời trực tiếp vào ô nhập."); }
  }
  return <div className="lr-lobby">
    <header className="lr-hero">
      <div className="lr-record" aria-hidden="true"><Disc3/></div>
      <div className="lr-wrap">
        <small className="lr-kicker"><Radio size={18}/> LET'S HEAR / SOCIAL AUDIO</small>
        <h1>Cùng một giai điệu.<br/><em>Cùng một nhịp.</em></h1>
        <p>Mở một phòng nghe riêng, mời bạn bè và cùng bình chọn bài hát tiếp theo.</p>
        <span><Users size={17}/> Tối đa 20 người mỗi phòng</span>
      </div>
    </header>
    <div className="lr-wrap">
      {!account ? <Link className="lr-primary" to="/login">Đăng nhập để nghe chung</Link> : <>
        <div className="lr-actions">
          <section><Headphones/><h2>Tạo không gian nghe.</h2><p>Bạn là chủ phòng và có thể mời bạn bè bằng mã riêng.</p>
            <button className="lr-primary" disabled={busy} onClick={()=>enter("")}>{enteringMode==="create"?"Đang tạo phòng…":"Tạo phòng nghe"}<ArrowUpRight size={18}/></button>
          </section>
          <form onSubmit={e=>{e.preventDefault();if(pair) void enter(...pair);}}>
            <Users/><h2>Tham gia cùng bạn bè.</h2><p>Dán lời mời gồm ID phòng và mã mời từ chủ phòng.</p>
            <div><label><input type="password" autoComplete="off" value={code} onChange={e=>{setCode(e.target.value);setMessage("");}}
              placeholder="Dán lời mời riêng" aria-label="Mã phòng và mã mời"/>
              <button type="button" onClick={paste} aria-label="Dán lời mời"><Clipboard size={17}/></button></label>
              <button disabled={busy || !pair}>{enteringMode==="join"?"Đang vào…":"Tham gia phòng"}</button></div>
            {(message || (code && !pair)) && <small role="alert">{message || "Vui lòng dán đầy đủ ID phòng và mã mời."}</small>}
          </form>
        </div>
        {issue && <p role="alert">{issue}</p>}
        <Spaces {...{account,enter,busy}}/>
      </>}
    </div>
    {enteringMode && <div className="lr-connecting" role="status"><div className="lr-record"><Disc3/></div>
      <b>Let's Hear</b>Đang kết nối không gian nghe…
      <div className="lr-placeholder" aria-hidden="true">
        <div>{[1,2,3].map(n=><i className="lr-skeleton" key={n}/>)}</div>
        <div><i className="lr-skeleton"/><i className="lr-skeleton"/></div>
        <div>{[1,2,3].map(n=><i className="lr-skeleton" key={n}/>)}</div>
      </div></div>}
  </div>;
}

export default function RoomsPage() {
  const player = useMusicPlayer();
  const account = useSelector(s=>s.auth.currentUser?._id ?? s.auth.currentUser?.id);
  const room = player.listening.room;
  return <MotionConfig reducedMotion="user"><main className="rooms">
    {room ? <RoomStudio key={room._id} player={player} account={account}/> :
      <Lobby key={account} account={account} listening={player.listening}/>}
  </main></MotionConfig>;
}
