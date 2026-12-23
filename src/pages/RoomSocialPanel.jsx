import {PartyRecap} from "./PartyRecap";
import {useContext,useEffect,useMemo,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {X,Disc3} from "lucide-react";
import {RoomSocial} from "../contexts/roomSocial";
import {getMediaUrl} from "../utils/mediaUrl";
import {parseLyrics,findLyricCue} from "../utils/lyrics";
import {roomPosition} from "../contexts/roomClock";
import {formatPlaybackTime} from "../utils/formatPlaybackTime";
import "./roomSocial.css";

const labels={playing:"Đang phát",paused:"Tạm dừng",connected:"Đã kết nối",muted:"Chưa bật âm thanh"};
export function Presence({id}){
  const {members}=useContext(RoomSocial);
  return <span className="pv-state" data-state={members[id]}>{members[id]==="playing" && <i className="ls-eq" aria-hidden="true"><i/><i/><i/></i>}{labels[members[id]]||"Chưa rõ trạng thái"}</span>;
}

export function PartyBanner({room,events,names}){
  const [notice,set]=useState(null);
  const id=room._id;
  useEffect(()=>{
    let timer;
    function show({detail:d}){
      if(d.roomId!==id || document.hidden) return;
      if(!d.combo && d.action!=="đã tham gia") return;
      set(d);
      clearTimeout(timer);
      timer=setTimeout(()=>set(null),3000);
    }
    events.addEventListener("activity",show);
    events.addEventListener("confirmed",show);
    return ()=>{
      clearTimeout(timer);
      events.removeEventListener("activity",show);
      events.removeEventListener("confirmed",show);
    };
  },[events,id]);
  if(!notice) return null;
  return <div className="pv-banner" role="status" key={notice.id||notice.emoji}>{notice.combo?
    notice.emoji+" × "+notice.combo+" · Cùng nhịp!":"👋 Chào "+(names[notice.user]?.username||"thành viên mới")+" đến phòng!"}</div>;
}

function Lyrics({room,song}){
  const lyrics=useMemo(()=>parseLyrics(song?.lyrics),[song?.lyrics]);
  const [index,set]=useState(-1);
  const [follow,toggle]=useState(true);
  const current=useRef(null);
  useEffect(()=>{
    if(lyrics.kind!=="timed") return;
    let timer;
    function update(){
      const elapsed=roomPosition(room,song.durationSeconds);
      const i=findLyricCue(lyrics.cues,elapsed);
      set(i);
      const next=lyrics.cues[i+1];
      if(room.playing && next && (!song.durationSeconds || next.time<=song.durationSeconds))
        timer=setTimeout(update,Math.max(40,(next.time-elapsed)*1000+15));
    }
    function resume(){clearTimeout(timer);if(!document.hidden) update();}
    resume();
    document.addEventListener("visibilitychange",resume);
    return ()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",resume);};
  },[room,song,lyrics]);
  useEffect(()=>{
    if(follow) current.current?.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  },[index,follow]);
  if(lyrics.kind==="empty") return <p>Bài này chưa có lời.</p>;
  if(lyrics.kind==="plain") return <div className="pv-lines">{lyrics.text}</div>;
  return <>
    <small>{song.title} · {room.playing?"Theo nhịp phòng":"Tạm dừng"}</small>
    <div className="pv-lines" onWheel={()=>toggle(false)} onTouchMove={()=>toggle(false)}>
      {lyrics.cues.map((cue,i)=><p key={i} aria-current={i===index} ref={i===index?current:null}>{cue.lines.join("\n")||"···"}</p>)}
    </div>
    {!follow && <button onClick={()=>toggle(true)}>Theo lời đang phát</button>}
  </>;
}

export default function RoomSocialPanel({modal,open,room,song,names,account}){
  const ref=useRef(null);
  const {stats,features}=useContext(RoomSocial);
  const [elapsed]=useState(()=>Math.max(0,(Date.now()-(stats.start||Date.now()))/1000));
  const user=names[modal.userId];
  useEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  const title={profile:"Thành viên",lyrics:"Lời bài hát",recap:"Tổng kết phiên"}[modal.type];
  return <dialog className="lr-dialog pv-dialog" aria-label={title} ref={ref} data-lenis-prevent onCancel={()=>open(null)}
    onClick={e=>{if(e.target===ref.current) open(null);}}>
    <div><header><h2>{title}</h2><button aria-label="Đóng" onClick={()=>open(null)}><X size={18}/></button></header>
      {modal.type==="profile" && <section className="pv-person">
        {user?.avatar?<img alt="" src={getMediaUrl(user.avatar)}/>:<Disc3 size={60}/>}
        <h2>{user?.username||"Thành viên"}</h2>
        <small>{room.host===modal.userId?"Chủ phòng":"Thành viên"} · <Presence id={modal.userId}/></small>
        <Link className="lr-primary" to={account===modal.userId?"/profile":"/profile/"+modal.userId}>Xem hồ sơ</Link>
      </section>}
      {modal.type==="lyrics" && <Lyrics room={room} song={song} key={room.queue[0]?._id}/>}
      {modal.type==="recap" && features?.recap && <PartyRecap id={room._id} account={account}/>}
      {modal.type==="recap" && !features?.recap && <section className="pv-person">
        <small>Thời gian trong phòng đến lúc mở tổng kết</small>
        <strong>{formatPlaybackTime(elapsed)}</strong>
        <div className="pv-totals">{[[stats.tracks.size,"Lượt bài đã phát"],[stats.people.size,"Thành viên"],[stats.reactions,"Cảm xúc V4"]].map(([value,label])=>
          <div key={label}><b>{value}</b><small>{label}</small></div>)}</div>
        <small>Dữ liệu quan sát trên thiết bị này từ khi vào phiên. Không bao gồm hoạt động khi mất kết nối.</small>
      </section>}
    </div>
  </dialog>;
}
