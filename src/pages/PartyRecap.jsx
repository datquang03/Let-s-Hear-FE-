import {useEffect,useState,useEffectEvent} from "react";
import {Link,useNavigate,useParams} from "react-router-dom";
import {useSelector} from "react-redux";
import {toast} from "sonner";
import {Disc3} from "lucide-react";
import {chatEvents} from "../services/roomChatApi";
import {fetchRecap,readHistory,remember} from "../services/recapHistory";
import {partyError} from "../services/partyApi";
import {getMediaUrl} from "../utils/mediaUrl";
import {useDetails} from "./roomData";
import "./partyRecap.css";

const day=86400000;
const link=id=>"/rooms/"+id+"/recap";
const stamp=value=>new Date(value).toLocaleString("vi-VN",{dateStyle:"short",timeStyle:"short"});

export function RecapSignals({account}){
  const navigate=useNavigate();
  const visit=useEffectEvent(id=>navigate(link(id)));
  useEffect(()=>{
    if(!account) return;
    const controller=new AbortController();
    const {signal}=controller;
    const notified=new Set();
    async function collect(id){
      if(signal.aborted || !id || notified.has(id)) return;
      try {
        const data=await fetchRecap(account,id,signal);
        if(signal.aborted || data.roomId!==id || !data.endedAt || notified.has(id)) return;
        notified.add(id);
        remember(account,id,Date.parse(data.endedAt)+day,true);
        toast.success("Đã có tổng kết phòng · "+id.slice(-6),{id:"recap-"+id,duration:9000,
          action:{label:"Xem ngay",onClick:()=>visit(id)}});
      } catch(err){
        if(!signal.aborted && err.response?.status===404) remember(account,id,0,true);
      }
    }
    function recover(){
      for(const entry of readHistory(account).filter(r=>!r.final).slice(0,5)) void collect(entry.id);
    }
    chatEvents.addEventListener("recap",({detail})=>{
      if(detail.account===account) void collect(detail.payload?.roomId);
    },{signal});
    window.addEventListener("listening-room",({detail})=>{
      if(detail?.connection) recover();
      if(detail?.action==="CLOSE" && readHistory(account).some(r=>r.id===detail.roomId && !r.final))
        void collect(detail.roomId);
    },{signal});
    queueMicrotask(()=>{if(!signal.aborted) recover();});
    return ()=>{
      controller.abort();
      notified.forEach(id=>toast.dismiss("recap-"+id));
    };
  },[account]);
  return null;
}

export function RecentRecaps({account}){
  const [history,set]=useState(()=>readHistory(account));
  useEffect(()=>{
    const update=()=>set(readHistory(account));
    window.addEventListener("party-history",update);
    window.addEventListener("storage",update);
    return ()=>{
      window.removeEventListener("party-history",update);
      window.removeEventListener("storage",update);
    };
  },[account]);
  const closed=history.filter(r=>r.final);
  return closed.length?<section className="pr-recent"><h2>Tổng kết gần đây</h2>
    {closed.map(r=><Link key={r.id} to={link(r.id)}>Phòng · {r.id.slice(-6)} <small>{stamp(r.until-day)}</small> ↗</Link>)}
  </section>:null;
}

function Report({data}){
  const tracks=useDetails("song",data.highlights.map(h=>h.songId));
  const seconds=Math.floor(data.playingMs/1000);
  const time=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,"0")).join(":");
  return <section className="pr-report">
    <small>{data.endedAt?"Đã kết thúc":"Tạm tính · Phòng đang mở"} · {data.roomId.slice(-6)}</small>
    <strong>{time}</strong><small>Thời gian phát nhạc của phòng</small>
    <p>{data.startedAt && "Bắt đầu "+stamp(data.startedAt)}{data.endedAt && " · Kết thúc "+stamp(data.endedAt)}</p>
    {data.partial && <p className="pr-note">Dữ liệu chưa đầy đủ. Chỉ hiển thị hoạt động máy chủ đã ghi nhận.</p>}
    <div className="pr-grid">{[[data.uniqueMembers,"Thành viên"],[data.tracksStarted,"Lượt phát"],
      [data.messagesSent,"Tin nhắn"],[data.liveReactions,"Cảm xúc trực tiếp"]].map(([value,label])=>
      <div key={label}><b>{value}</b><small>{label}</small></div>)}</div>
    {!!data.highlights.length && <h3>Bài hát nổi bật</h3>}
    {data.highlights.map(({songId,starts,reactions})=>{
      const song=tracks[songId];
      return <div key={songId} className="pr-track">
        {song?.coverImage?<img alt="" loading="lazy" src={getMediaUrl(song.coverImage)}/>:<Disc3/>}
        <div>{song?<Link to={"/songs/"+songId}>{song.title}</Link>:song===undefined?"Đang tải…":"Bài hát không còn khả dụng"}
          <small>{starts} lượt phát · {reactions} cảm xúc</small></div>
      </div>;
    })}
    {data.endedAt && <small>Xem đến {stamp(Date.parse(data.endedAt)+day)}</small>}
  </section>;
}

export function PartyRecap({account,id}){
  const [data,set]=useState(null);
  const [error,fail]=useState("");
  const [retry,reload]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    async function load(){
      try {
        const result=await fetchRecap(account,id,signal);
        if(signal.aborted || result.roomId!==id) return;
        set(result);
        fail("");
        if(result.endedAt) remember(account,id,Date.parse(result.endedAt)+day,true);
      } catch(err){
        if(signal.aborted) return;
        set(null);
        fail(partyError(err));
        if(err.response?.status===404) remember(account,id,0,true);
      }
    }
    chatEvents.addEventListener("recap",({detail})=>{
      if(detail.account===account && detail.payload?.roomId===id) void load();
    },{signal});
    window.addEventListener("listening-room",e=>{if(e.detail?.connection) void load();},{signal});
    queueMicrotask(()=>{if(!signal.aborted) void load();});
    return ()=>controller.abort();
  },[account,id,retry]);
  return <>
    {data?<Report data={data}/>:error?<p role="alert">{error}</p>:<div className="lr-skeleton" aria-label="Đang tải tổng kết"/>}
    {(error || data&&!data.endedAt) && <button onClick={()=>reload(n=>n+1)}>Cập nhật tổng kết</button>}
  </>;
}

export default function RecapPage(){
  const {roomId}=useParams();
  const account=useSelector(s=>s.auth.currentUser?._id??s.auth.currentUser?.id);
  return <main className="rooms pr-page"><div>
    <Link to="/rooms">← Phòng nghe chung</Link>
    <h2>Tổng kết phòng</h2>
    {!/^[a-f0-9]{24}$/i.test(roomId)?<p>Đường dẫn không hợp lệ.</p>:!account?<Link to="/login">Đăng nhập để xem</Link>:<PartyRecap key={account+roomId} account={account} id={roomId}/>}
  </div></main>;
}
