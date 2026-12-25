import RadioMascot from "./RadioMascot";
import RoomWaves from "./RoomWaves";
import "./liveStudio.css";
import RoomSocialPanel,{PartyBanner,Presence} from "./RoomSocialPanel";
import RoomChat from "./RoomChat";
import ReactionDock, { Activity, MemberBubble } from "./LiveReactionLayer";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Crown, Disc3, GripVertical, Heart, ListMusic, Pause, Play, Plus, Settings2, SkipForward, UserPlus, Volume2, VolumeX, X } from "lucide-react";
import { usePosition } from "../contexts/musicPlayerContext";
import { formatPlaybackTime } from "../utils/formatPlaybackTime";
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

function Members({ room, host, names, open, account, events }) {
  return <aside className="lr-panel lr-members">
    <header><h2>Thành viên</h2><small>{room.members.length}/20</small></header>
    <div className="lr-list" data-lenis-prevent>
      <AnimatePresence initial={false}>{room.members.map(id=>{
        const member = names[id];
        const owner = id===room.host;
        const name = member?.username || "Thành viên · "+id.slice(-6);
        return <motion.div key={id} initial={{opacity:0,y:6}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-6}} transition={{duration:.24}} className="lr-row">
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
    {host && <button onClick={()=>open({type:"invite"})}><UserPlus size={17}/>Mời bạn bè</button>}
    <Activity events={events} roomId={room._id} names={names}/>
    <small>Hết hạn {new Date(room.expires).toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"numeric",month:"numeric"})}</small>
  </aside>;
}

function QueueCover({url}){
  const [failed,fail]=useState(false);
  return url&&!failed?<img alt="" loading="lazy" src={getMediaUrl(url)} onError={()=>fail(true)}/>:<Disc3 size={32}/>;
}

function Queue({ listening, account, names, picker }) {
  const { room, track, host, busy, command } = listening;
  const [limit,more] = useState(10);
  const reorder=useRoomQueueOrder(room.queue,busy,command);
  const rows = room.queue.slice(0,limit);
  const songs = useDetails("song",rows.slice(1).map(x=>x.song).filter(id=>id!==track?._id));
  const next = nextItem(room.queue);
  return <aside className="lr-panel lr-queue">
    <header><h2>Hàng đợi <small>{room.queue.length}</small></h2>
      <button aria-label="Thêm bài hát hoặc album" onClick={picker}><Plus size={19}/></button></header>
    {!rows.length ? <div className="lr-blank"><ListMusic size={34}/><p>Chưa có bài hát trong hàng đợi.</p>
      <button onClick={picker}>Thêm bài hát hoặc album</button></div> : <>
      <p>Kéo tay nắm hoặc chạm để đổi thứ tự cho cả phòng.</p>
      <div className="lr-list" data-lenis-prevent>
        <AnimatePresence initial={false}>{rows.map((item,index)=>{
          const song = item.song===track?._id ? track : index ? songs[item.song] : listening.failed ? null : undefined;
          const voted = item.votes.includes(account);
          return <motion.div className="lr-row" key={item._id} layout="position" data-current={!index} data-queue-item-id={item._id}
            initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{layout:{type:"spring",stiffness:360,damping:38}}}>
            {index>0 && <button className="lr-reorder" disabled={busy} title="Kéo, chạm hoặc dùng phím ↑ ↓ để đổi thứ tự" aria-expanded={reorder.expanded===item._id} onClick={e=>reorder.toggle(item._id,e.detail===0)}
              aria-label={"Sắp xếp "+(song?.title??"bài")+" trong hàng đợi"} aria-keyshortcuts="ArrowUp ArrowDown"
              onPointerDown={event=>reorder.onPointerDown(event,item._id)} onKeyDown={event=>reorder.onKeyDown(event,index)}>
              <GripVertical size={17}/>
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
            {index>0 && reorder.expanded===item._id && <div className="lr-order-actions" data-order>
              <button disabled={busy||index===1} onClick={()=>reorder.submit(item._id,room.queue[0]._id)}>Phát tiếp</button>
              <button disabled={busy||index===1} onClick={()=>reorder.submit(item._id,room.queue[index-1]._id)}>↑ Lên</button>
              <button disabled={busy||index===room.queue.length-1} onClick={()=>{if(index===limit-1) more(n=>n+10);reorder.submit(item._id,room.queue[index+1]._id,true);}}>↓ Xuống</button>
            </div>}
            {host && <button disabled={busy} title="Gỡ khỏi hàng đợi" aria-label={"Gỡ "+(song?.title??"bài")} onClick={()=>command("REMOVE",{itemId:item._id})}><X size={15}/></button>}
          </motion.div>;
        })}</AnimatePresence>
        {rows.length<room.queue.length && <button onClick={()=>more(n=>n+10)}>Xem thêm bài</button>}
      </div>
    </>}
  </aside>;
}

function Progress({ player }) {
  const position = usePosition();
  const [draft,set] = useState(null);
  const total = player.duration || player.song.durationSeconds || 0;
  const value = Math.min(draft ?? position,total);
  return <div className="lr-progress">
    <input type="range" aria-label="Vị trí phát chung" value={value} max={total} step=".1" disabled={!player.listening.host || !total}
      onChange={e=>set(e.target.valueAsNumber)} onPointerCancel={()=>set(null)} onBlur={()=>set(null)}
      onPointerUp={e=>{player.seek(e.currentTarget.valueAsNumber);set(null);}}
      onKeyUp={e=>{if(draft!==null){player.seek(e.currentTarget.valueAsNumber);set(null);}}}/>
    <small>{formatPlaybackTime(value)}<span>{formatPlaybackTime(total)}</span></small>
  </div>;
}

function PlaybackControls({player}) {
  const {song,listening:l}=player;
  return <>
      <div className="lr-transport">
        {(l.host || player.canJoinAudio) && <button disabled={!song || l.busy} className="lr-primary" aria-label={player.playing?"Tạm dừng":player.canJoinAudio?"Tham gia nghe":"Phát"} onClick={player.toggle}>
          {player.playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}{player.canJoinAudio && "Tham gia nghe"}</button>}
        {l.host ? <button disabled={l.busy} aria-label="Bài tiếp" onClick={()=>l.command("NEXT")}><SkipForward fill="currentColor"/></button> :
          <small>{l.room.playing?"Đang phát":"Tạm dừng"} · Chủ phòng điều khiển</small>}
      </div>
      <div className="lr-volume"><button aria-label={player.muted?"Bật tiếng":"Tắt tiếng"} onClick={player.toggleMute}>{player.muted?<VolumeX size={17}/>:<Volume2 size={17}/>}</button>
        <input type="range" min={0} max={1} step={.01} aria-label="Âm lượng cá nhân" value={player.muted?0:player.volume} onChange={e=>player.changeVolume(e.target.valueAsNumber)}/></div>
  </>;
}

function Stage({ player, names, picker, cover,accent }) {
  const { song, listening:l } = player;
  const reduced = useReducedMotion();
  const item = l.room.queue[0];
  return <section className="lr-stage">
    <small className="lr-kicker">NOW LISTENING TOGETHER</small>
    {item ? <>
      <div className="lr-orbit"><RoomWaves playing={player.playing} studioRef={player.studioRef} accent={accent}/><div className="lr-cover">
        <Disc3 size={78}/>
        <AnimatePresence>{cover && <motion.img key={cover} src={cover} alt="" exit={{opacity:0}} transition={{duration:reduced?0:.85}}/>}</AnimatePresence>
        {!song && !cover && !l.failed && <div className="lr-skeleton"/>}
      </div></div>
      <ReactionDock listening={l}/>
      {song ? <>
        <div className="lr-title"><Names track={song}/></div>
        <small>{[song.albumDetails?.name || song.album, item.addedBy && "Thêm bởi "+(names[item.addedBy]?.username || item.addedBy.slice(-6))].filter(Boolean).join(" · ")}</small>
        <Progress key={item._id} player={player}/>
        {player.error && <small role="alert">{player.error}</small>}
      </> : l.failed ? <button onClick={l.retry}>Không tải được bài · Thử lại</button> : <div className="lr-skeleton"/>}
      <PlaybackControls player={player}/>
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
  const colors = usePalette(cover);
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
  return <div className="lr-studio ls-studio" style={colors}>
    <div className="lr-backdrop" aria-hidden="true">
      <AnimatePresence>{cover && <motion.img key={cover} src={cover} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:reduced?0:1}}/>}</AnimatePresence>
    </div>
    <header className="lr-header">
      <button disabled={listening.busy} title="Về nghe riêng, vẫn giữ tư cách thành viên" aria-label="Về nghe riêng" onClick={disconnect}><ArrowLeft size={18}/></button>
      <div><h1>Phòng · {room._id.slice(-6)}</h1>
        <small role="status" data-live={synced}>{synced?"● Trực tiếp · Đã đồng bộ":"Đang kết nối lại…"} · {room.members.length}/20</small></div>
      <RoomChat recommend={recommend} rayOpen={rayOpen} dock={dock} chatSlot={chatSlot} duration={player.duration} key={account+":"+room._id} song={player.song} playing={player.playing} cover={cover} room={room} events={listening.events} synced={synced} roomId={room._id} open={chatOpen} onOpenChange={changeChat} {...{account,host,names,disconnect}}/>
      {host && <button aria-label="Mời bạn bè" className="lr-primary" onClick={()=>openModal({type:"invite"})}><UserPlus size={17}/>Mời bạn bè</button>}
      <button aria-label="Cài đặt phòng" onClick={()=>openModal({type:"settings"})}><Settings2 size={18}/></button>
    </header>
    <PartyBanner room={room} events={listening.events} names={names}/>
    <nav className="lr-tabs">{["Đang phát","Hàng đợi","Thành viên"].map((label,i)=>
      <button key={label} aria-pressed={tab===i} onClick={()=>select(i)}>{label}</button>)}</nav>
    <div className="lr-grid" data-tab={tab}>
      <Members events={listening.events} {...{room,host,names,open:openModal,account}}/>
      <div className="ls-center">
        <Stage {...{player,names,picker,cover}} accent={colors?.["--art-accent"]}/>
        <RadioMascot openRay={suggest=>changeChat(true,true,suggest)} key={account+":"+room._id} {...{room,account}} events={listening.events} song={player.song} playing={player.playing}/>
      </div>
      <section ref={placeChat} className="ls-interactions" data-chat={chatOpen}>
        <div className="ls-switch"><button aria-pressed={!chatOpen} onClick={()=>changeChat(false)}>Hàng đợi · {room.queue.length}</button><div ref={setDock}/></div>
        <Queue {...{listening,account,names,picker}}/>
      </section>
    </div>
    <div className="pv-nav"><button disabled={!player.song} onClick={()=>openModal({type:"lyrics"})}>♫ Lời bài hát</button><button onClick={()=>openModal({type:"recap"})}>Tổng kết phiên</button></div>
    {["lyrics","profile","recap"].includes(modal?.type)?<RoomSocialPanel song={player.song} modal={modal} open={openModal} {...{room,names,account}}/>:modal && <RoomDialogs key={modal.type} modal={modal} open={openModal} {...{listening,names}}/>}
  </div>;
}
