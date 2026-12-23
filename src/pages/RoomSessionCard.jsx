import {memo,useCallback,useState} from "react";
import {Link} from "react-router-dom";
import {AnimatePresence,motion,useReducedMotion} from "motion/react";
import {ArrowUpRight,Clock3,Copy,Disc3,Ellipsis,LoaderCircle,Users} from "lucide-react";
import {toast} from "sonner";
import {getMediaUrl} from "../utils/mediaUrl";
import {useDetails} from "./roomData";
import RoomDialogs from "./RoomDialogs";

const date=new Intl.DateTimeFormat("vi-VN",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});

function RoomMemberStack({members,profiles}) {
  return <div className="ll-stack">
    {members.slice(0,3).map(id=>{
      const profile=profiles[id];
      const label=profile?.username || "Thành viên";
      return <Link key={id} to={"/profile/"+id} aria-label={label} title={label}>
        {profile?.avatar?<img loading="lazy" alt="" src={getMediaUrl(profile.avatar)}/>:<span>{profile?.username?.[0]||<Users size={13}/>}</span>}
      </Link>;
    })}
    <small>{members.length}/20 thành viên</small>
  </div>;
}

function RoomNowPlaying({track,id}) {
  if(!id) return <p>Đang chờ bài hát đầu tiên.</p>;
  if(track===undefined) return <i className="ll-shimmer"/>;
  if(!track) return <p>Không tải được thông tin bài hát.</p>;
  const artist=track.artistDetails?.name||track.artist;
  const artistId=track.artistDetails?._id||track.artistId;
  return <div className="ll-title">
    <Link to={"/songs/"+id}>{track.title}</Link>
    {artistId?<Link to={"/artists/"+artistId}>{artist}</Link>:<span>{artist}</span>}
  </div>;
}

const RoomSessionCard=memo(function RoomSessionCard({room,account,track,profiles,index,enter,busy,entering,manage,retry}) {
  const reduced=useReducedMotion();
  const id=room._id;
  const host=account===room.host;
  const song=room.queue?.[0]?.song;
  const [broken,setBroken]=useState(null);
  const source=getMediaUrl(track?.coverImage);
  const art=broken===source?null:source;
  async function copy(){
    if(!host || !room.invite) return;
    try {
      await navigator.clipboard.writeText(id+" "+room.invite);
      toast.success("Đã sao chép lời mời riêng.");
    } catch {manage(id,"invite");}
  }
  return <article className="ll-session" style={{"--delay":Math.min(index,4)*70+"ms"}}
    onClick={e=>{
      if(e.target.closest("button,a,summary,details")) return;
      if(!busy) enter(id);
    }}>
    <AnimatePresence initial={false}>{art && <motion.img key={art} loading="lazy" className="ll-background"
      src={art} alt="" onError={()=>setBroken(art)} initial={{opacity:0}} animate={{opacity:.24}} exit={{opacity:0}} transition={{duration:reduced?0:.55}}/>}</AnimatePresence>
    <div className="ll-art"><Disc3/>
      <AnimatePresence>{art && <motion.img key={art} loading="lazy" src={art} alt="" onError={()=>setBroken(art)} initial={{opacity:0}}
        animate={{opacity:1}} exit={{opacity:0}} transition={{duration:reduced?0:.55}}/>}</AnimatePresence>
    </div>
    <div className="ll-info">
      <div className="ll-role">Phòng · {id.slice(-6)} <span>{host?"Chủ phòng":"Thành viên"}</span></div>
      {room.members ? <>
        <small className="ll-state" data-playing={room.playing}>{room.playing?"Đang phát":song?"Tạm dừng":"Đang mở"}</small>
        <RoomNowPlaying track={track} id={song}/>
        <RoomMemberStack members={room.members} profiles={profiles}/>
      </> : !room.failed && <i className="ll-shimmer"/>}
      {room.failed && <button onClick={()=>retry(id)}>Chưa tải được phòng · Thử lại</button>}
    </div>
    <div className="ll-tools">
      {room.expires && <small><Clock3 size={14}/> Hết hạn {date.format(new Date(room.expires))}</small>}
      <div>
        <button className="ll-return" disabled={busy} onClick={()=>enter(id)}>
          Quay lại phòng {entering?<LoaderCircle className="ll-spin" size={17}/>:<ArrowUpRight size={17}/>}
        </button>
        {host && room.invite && <button aria-label="Sao chép lời mời" title="Sao chép lời mời" onClick={copy}><Copy size={17}/></button>}
        {room.members && <details onBlur={e=>{if(e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open=false;}}
          onKeyDown={e=>{if(e.key==="Escape") e.currentTarget.open=false;}}>
          <summary aria-label="Thao tác phòng"><Ellipsis size={19}/></summary>
          <div onClick={e=>{e.currentTarget.parentElement.open=false;}}>
            <button disabled={busy} onClick={()=>manage(id,"LEAVE")}>Rời phòng</button>
            {host && <button disabled={busy} className="lr-danger" onClick={()=>manage(id,"CLOSE")}>Đóng phòng</button>}
          </div>
        </details>}
      </div>
    </div>
  </article>;
});

export default function ActiveRoomsSection({lounge,account,listening,onReturn}) {
  const [modal,setModal]=useState(null);
  const manage=useCallback((id,type)=>setModal({id,type}),[]);
  const {rooms,pending,limit,command,more,retry}=lounge;
  const visible=rooms.slice(0,limit);
  const songs=useDetails("song",visible.map(r=>r.queue?.[0]?.song));
  const profiles=useDetails("member",visible.flatMap(r=>r.members?.slice(0,3)||[]));
  const selected=visible.find(r=>r._id===modal?.id);
  const {enter}=listening;
  const resume=useCallback(id=>{
    onReturn("");
    return enter(id);
  },[enter,onReturn]);
  const busy=!!pending||listening.busy;
  return <section className="ll-active">
    <h2>Phòng của bạn <span>{rooms.length}{rooms.length===30?"+":""}</span></h2>
    <div className="ll-grid">
      {visible.map((room,index)=><RoomSessionCard key={room._id} {...{room,index,profiles,account,busy,retry}}
        enter={resume} track={songs[room.queue?.[0]?.song]} entering={listening.enteringMode===room._id}
        manage={manage}/>)}
    </div>
    {rooms.length>limit && <button onClick={more}>Xem thêm phòng</button>}
    {selected && <RoomDialogs modal={modal} open={setModal} listening={{room:selected,host:selected.host===account,
      busy,command:action=>command(selected,action)}}/>}
  </section>;
}
