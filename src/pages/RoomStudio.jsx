import RadioMascot from "./RadioMascot";
import RoomWaves from "./RoomWaves";
import "./liveStudio.css";
import "./roomCinema.css";
import RoomEffects from "./RoomEffects";
import useRoomEffects from "./useRoomEffects";
import StudioTimeline from "../components/studio/StudioTimeline";
import {createPortal} from "react-dom";
import RoomSocialPanel,{PartyBanner,Presence} from "./RoomSocialPanel";
import RoomChat from "./RoomChat";
import ReactionDock, { Activity, MemberBubble } from "./LiveReactionLayer";
import { useEffect, useState, useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Crown, Disc3, GripVertical, Heart, ListMusic, Plus, Settings2, UserPlus, X } from "lucide-react";
import { getMediaUrl } from "../utils/mediaUrl";
import { usePalette } from "./songs/useSongAtmosphere";
import { nextItem } from "../contexts/roomClock";
import { useDetails } from "./roomData";
import RoomDialogs from "./RoomDialogs";
import useRoomQueueOrder from "./useRoomQueueOrder";

function Names({ track }) {
  const artistId = track.artistDetails?._id ?? track.artistId;
  const artist = track.artistDetails?.name || track.artist;
  return <>
    <Link to={"/songs/"+track._id} title={track.title}>{track.title}</Link>
    <small>{artistId ? <Link to={"/artists/"+artistId}>{artist}</Link> : artist}</small>
  </>;
}

function Members({ room, host, names, open, account, events,recap }) {
  return <aside className="lr-panel lr-members">
    <header><h2>Thành viên</h2><small>{room.members.length}/20</small></header>
    <div className="lr-list" data-lenis-prevent>
      <AnimatePresence initial={false}>{room.members.map(id=>{
        const member = names[id];
        const owner = id===room.host;
        const name = member?.username || "Thành viên · "+id.slice(-6);
        return <motion.div key={id} data-self={account===id} initial={{opacity:0,y:6}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-6}} transition={{duration:.24}} className="lr-row">
          {member===undefined ? <div className="lr-skeleton"/> : <>
            <button className="lr-profile" onClick={()=>open({type:"profile",userId:id})}>
              <div className="lr-face">{member?.avatar ? <img alt="" loading="lazy" src={getMediaUrl(member.avatar)}/> : <span>{Array.from(name)[0]}</span>}<MemberBubble events={events} roomId={room._id} user={id}/></div>
              <div><b>{name}{account===id?" · Bạn":""}</b>
                <small><Presence id={id}/></small></div>
            </button>
            {owner ? <Crown size={16}/> : host && <details><summary aria-label={"Quản lý "+name}>•••</summary>
              <button onClick={()=>open({type:"TRANSFER",userId:id})}>Trao quyền</button>
              <button className="lr-danger" onClick={()=>open({type:"KICK",userId:id})}>Mời ra</button>
            </details>}
          </>}
        </motion.div>;
      })}</AnimatePresence>
    </div>
    <Activity events={events} roomId={room._id} names={names}/>
    <button onClick={recap}>Tổng kết phiên</button>
    <small>Hết hạn {new Date(room.expires).toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"numeric",month:"numeric"})}</small>
  </aside>;
}

function QueueCover({url}){
  const [failed,fail]=useState(false);
  return url&&!failed?<img alt="" loading="lazy" src={getMediaUrl(url)} onError={()=>fail(true)}/>:<Disc3 size={32}/>;
}

function QueueMenu({children,close}){
  const ref=useRef(null);
  useLayoutEffect(()=>{
    const el=ref.current;
    const rect=el.parentElement.getBoundingClientRect();
    el.showPopover();
    el.querySelector("a,button:not(:disabled)")?.focus({preventScroll:true});
    el.style.left=Math.max(8,rect.right-el.offsetWidth-6)+"px";
    el.style.top=Math.max(8,Math.min(innerHeight-el.offsetHeight-8,rect.top+36))+"px";
    const hide=()=>el.hidePopover();
    const list=el.closest(".lr-list");
    list.addEventListener("scroll",hide);
    window.addEventListener("resize",hide);
    return ()=>{list.removeEventListener("scroll",hide);window.removeEventListener("resize",hide);};
  },[]);
  return <div ref={ref} role="group" aria-label="Tùy chọn bài hát" popover="auto" onToggle={e=>{if(e.newState==="closed") close();}} className="cin-menu">{children}</div>;
}

function Queue({ listening, account, names, picker }) {
  const { room, track, host, busy, command } = listening;
  const [limit,more] = useState(10);
  const reorder=useRoomQueueOrder(room.queue,busy,command);
  const rows = reorder.rows.slice(0,limit);
  const songs = useDetails("song",rows.slice(1).map(x=>x.song).filter(id=>id!==track?._id));
  const next = nextItem(reorder.rows);
  return <aside className="lr-panel lr-queue">
    <header><h2>Hàng đợi <small>{room.queue.length}</small></h2>
      <button aria-label="Thêm bài hát hoặc album" onClick={picker}><Plus size={19}/></button></header>
    {!rows.length ? <div className="lr-blank"><ListMusic size={34}/><p>Chưa có bài hát trong hàng đợi.</p>
      <button onClick={picker}>Thêm bài hát hoặc album</button></div> : <>

      <div className="lr-list" data-lenis-prevent>
        <AnimatePresence initial={false}>{rows.map((item,index)=>{
          const song = item.song===track?._id ? track : index ? songs[item.song] : listening.failed ? null : undefined;
          const voted = item.votes.includes(account);
          return <motion.div className="lr-row" key={item._id} layout="position" data-current={!index} data-queue-item-id={item._id}
            initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{layout:{type:"spring",stiffness:360,damping:38}}}>
            {index>0 && <button className="lr-reorder" disabled={busy} title="Kéo, chạm hoặc dùng phím ↑ ↓ để đổi thứ tự" aria-expanded={reorder.expanded===item._id} onClick={e=>reorder.toggle(item._id,e.detail===0)}
              aria-label={"Sắp xếp "+(song?.title??"bài")+" trong hàng đợi"} aria-keyshortcuts="ArrowUp ArrowDown"
              onPointerDown={event=>reorder.onPointerDown(event,item._id)} onKeyDown={event=>reorder.onKeyDown(event,index)}>
              <GripVertical size={14}/><sup>{index+1}</sup>
            </button>}
            {song===undefined ? <div className="lr-skeleton"/> : <>
              <QueueCover key={song?.coverImage} url={song?.coverImage}/>
              <div>{!index ? <em>{room.playing?"Đang phát":"Đang chọn"}</em> : next?._id===item._id && <em>Tiếp theo</em>}
                {song?<Names track={song}/>:<small>Bài không khả dụng</small>}
                {item.addedBy && <small>+ {names[item.addedBy]?.username || item.addedBy.slice(-6)}</small>}
              </div>
            </>}
            {index>0 && <button className="lr-vote" aria-pressed={voted} aria-label={(voted?"Hủy bình chọn ":"Bình chọn ")+(song?.title??"")} disabled={busy}
              onClick={()=>command(voted?"UNVOTE":"VOTE",{itemId:item._id})}><Heart size={15} fill={voted?"currentColor":"none"}/><b key={item.votes.length}>{item.votes.length}</b></button>}
            <button className="cin-more" aria-label={"Tùy chọn "+(song?.title||"bài hát")} aria-expanded={reorder.expanded===item._id}
              onClick={()=>reorder.toggle(item._id,true)}>•••</button>
            {reorder.expanded===item._id && <QueueMenu close={reorder.close}>
              {song && <Link to={"/songs/"+song._id}>Chi tiết bài hát</Link>}
              {index>0 && <>
              <button disabled={busy||index===1} onClick={()=>reorder.submit(item._id,room.queue[0]._id)}>Phát tiếp</button>
              <button disabled={busy||index===1} onClick={()=>reorder.submit(item._id,room.queue[index-1]._id)}>↑ Lên</button>
              <button disabled={busy||index===room.queue.length-1} onClick={()=>{if(index===limit-1) more(n=>n+10);reorder.submit(item._id,room.queue[index+1]._id,true);}}>↓ Xuống</button>
              </>}
            {host && <button disabled={busy} title="Gỡ khỏi hàng đợi" aria-label={"Gỡ "+(song?.title??"bài")} onClick={()=>command("REMOVE",{itemId:item._id})}><X size={15}/>Gỡ bài</button>}
            </QueueMenu>}
          </motion.div>;
        })}</AnimatePresence>
        {rows.length<room.queue.length && <button onClick={()=>more(n=>n+10)}>Xem thêm bài</button>}
      </div>
    </>}
  </aside>;
}

function Stage({ player, names, picker, cover,effects }) {
  const { song, listening:l } = player;
  const reduced = useReducedMotion();
  const item = l.room.queue[0];
  return <section className="lr-stage">

    {item ? <>
      <div className="lr-orbit" data-mode={effects.mode}><RoomWaves playing={player.playing} studioRef={player.studioRef} effects={effects} trackId={song?._id}/><div className="lr-cover">
        <Disc3 size={78}/>
        <AnimatePresence>{cover && <motion.img key={cover} src={cover} alt="" initial={{opacity:0,scale:.94}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:1.04}} transition={{duration:reduced||effects.reduce?0:.55}}/>}</AnimatePresence>
        {!song && !cover && !l.failed && <div className="lr-skeleton"/>}
      </div></div>
      <ReactionDock listening={l}/>
      {song ? <>
        <div key={"title-"+item._id} className="lr-title"><Names track={song}/></div>
        <small>{[song.albumDetails?.name || song.album, item.addedBy && "Thêm bởi "+(names[item.addedBy]?.username || item.addedBy.slice(-6))].filter(Boolean).join(" · ")}</small>
        <StudioTimeline key={item._id} player={player} roomStage/>
        {player.error && <small role="alert">{player.error}</small>}
      </> : l.failed ? <button onClick={l.retry}>Không tải được bài · Thử lại</button> : <div className="lr-skeleton"/>}
      {player.canJoinAudio && <button className="lr-primary" onClick={player.toggle}>Tham gia nghe</button>}
    </> : <>
      <div className="lr-record"><Disc3/></div>
      <h2>Mọi phiên nghe đều bắt đầu bằng một giai điệu.</h2>
      <p>Thêm bài hát hoặc album đầu tiên để bắt đầu nghe cùng nhau.</p>
      <button className="lr-primary" onClick={picker}><Plus size={17}/>Chọn bài hát hoặc album</button>
      <ReactionDock listening={l}/>
    </>}
  </section>;
}

function useCover(track, empty) {
  const url = getMediaUrl(track?.coverImage);
  const [ready,set] = useState(null);
  useEffect(()=>{
    if (!url) return;
    const image = new Image();
    image.onload = ()=>set(url);
    image.onerror = ()=>set(null);
    image.src=url;
    return ()=>{image.onload=image.onerror=null;};
  },[url]);
  return empty || (track && !url) ? null : ready;
}

export default function RoomStudio({player,account}) {
  const listening = player.listening;
  const { room,host,synced,disconnect } = listening;
  const [modal,setModal] = useState(null);
  const [recommend,setRecommend]=useState(false);
  const [rayOpen,setRayOpen]=useState(false);
  const [chatOpen,setChatOpen] = useState(false);
  const [dock,setDock]=useState(null);
  const [chatSlot,placeChat]=useState(null);
  const [tab,select] = useState(0);
  const names = useDetails("member",room.members);
  const cover = useCover(player.song,!room.queue.length || listening.failed);
  const palette = usePalette(cover);
  const {effects,update,slot,root}=useRoomEffects(player.song?._id);
  const colors=effects.album?palette:{};
  const reduced = useReducedMotion();
  function openModal(next) {
    if(next) setChatOpen(false);
    setModal(next);
  }
  function changeChat(next,ray=false,suggest=false) {
    setRecommend(suggest);
    setRayOpen(ray);
    if(next) setModal(null);
    setChatOpen(next);
  }
  const picker = ()=>openModal({type:"picker"});
  const tools=<div className="cin-tools">
    <small className="cin-sync" data-online={synced} title={synced?"Đã đồng bộ":"Kết nối lại…"}>{synced?"Đã đồng bộ":"Kết nối lại…"}</small>
    <button title="Lời bài hát" aria-label="Lời bài hát" disabled={!player.song} onClick={()=>openModal({type:"lyrics"})}><ListMusic size={18}/></button>
    <button title={effects.ray?"Chat với RAY":"Hiện RAY"} onClick={()=>{select(0);if(effects.ray) changeChat(true,true);else update({ray:true});}}>RAY</button>
    <RoomEffects {...{effects,update,player}}/>
  </div>;
  return <MotionConfig reducedMotion={effects.reduce?"always":"user"}><div ref={root} className="lr-studio ls-studio cinema" data-reduce={effects.reduce} style={colors}>
    <div className="lr-backdrop" aria-hidden="true" style={{opacity:.48+.52*effects.light}}>
      <AnimatePresence>{effects.album && cover && <motion.img key={cover} src={cover} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:reduced||effects.reduce?0:1}}/>}</AnimatePresence>
    </div>
    <header className="lr-header">
      <button disabled={listening.busy} title="Về nghe riêng, vẫn giữ tư cách thành viên" aria-label="Về nghe riêng" onClick={disconnect}><ArrowLeft size={18}/></button>
      <div><h1><i className="cin-live" data-online={synced}>{synced?"LIVE":"OFFLINE"}</i>{room.name || "Phòng · "+room._id.slice(-6)}</h1>
        <small key={String(synced)} role="status" data-live={synced}>{synced?"Đã đồng bộ":"Đang kết nối lại…"} · {room.members.length}/20 <span>· Chủ phòng {names[room.host]?.username||room.host.slice(-6)} · Hết hạn {new Date(room.expires).toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"})}</span></small></div>
      {slot?createPortal(tools,slot):tools}
      <RoomChat recommend={recommend} rayOpen={rayOpen} dock={dock} chatSlot={chatSlot} duration={player.duration} key={account+":"+room._id} song={player.song} playing={player.playing} cover={cover} room={room} events={listening.events} synced={synced} roomId={room._id} open={chatOpen} onOpenChange={changeChat} {...{account,host,names,disconnect}}/>
      {host && <button aria-label="Mời bạn bè" className="lr-primary" onClick={()=>openModal({type:"invite"})}><UserPlus size={17}/><span>Mời bạn bè</span></button>}
      <button aria-label="Cài đặt phòng" onClick={()=>openModal({type:"settings"})}><Settings2 size={18}/></button>
    </header>
    <PartyBanner room={room} events={listening.events} names={names}/>
    <nav className="lr-tabs">{["Đang phát","Hàng đợi","Thành viên"].map((label,i)=>
      <button key={label} aria-pressed={tab===i} onClick={()=>select(i)}>{label}</button>)}</nav>
    <button className="cin-members" aria-expanded={tab===2} onClick={()=>select(tab===2?0:2)}>Thành viên · {room.members.length}</button>
    <div className="lr-grid" data-tab={tab}>
      <Members recap={()=>openModal({type:"recap"})} events={listening.events} {...{room,host,names,open:openModal,account}}/>
      <div className="ls-center">
        <Stage {...{player,names,picker,cover,effects}}/>
        <RadioMascot minimized={!effects.ray} onVisibility={ray=>update({ray})} reduced={effects.reduce} openRay={suggest=>changeChat(true,true,suggest)} key={account+":"+room._id} {...{room,account}} events={listening.events} song={player.song} playing={player.playing}/>
      </div>
      <section ref={placeChat} className="ls-interactions" data-chat={chatOpen}>
        <div className="ls-switch"><button aria-pressed={!chatOpen} onClick={()=>changeChat(false)}>Hàng đợi · {room.queue.length}</button><div ref={setDock}/></div>
        <Queue {...{listening,account,names,picker}}/>
      </section>
    </div>
    {["lyrics","profile","recap"].includes(modal?.type)?<RoomSocialPanel song={player.song} modal={modal} open={openModal} {...{room,names,account}}/>:modal && <RoomDialogs key={modal.type} modal={modal} open={openModal} {...{listening,names}}/>}
  </div></MotionConfig>;
}
