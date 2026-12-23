import LivePoll from "./LivePoll";
import {useContext} from "react";
import {RoomSocial} from "../contexts/roomSocial";
import {roomPosition} from "../contexts/roomClock";
import {formatPlaybackTime} from "../utils/formatPlaybackTime";
import QuickPoll from "./QuickPoll";
import {useEffectEvent,useEffect,useLayoutEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {Link} from "react-router-dom";
import {AnimatePresence,motion,useReducedMotion} from "motion/react";
import {Ellipsis,MessageCircle,Music2,Send,Smile,X} from "lucide-react";
import {nameOf,preview} from "../contexts/chatMessages";
import {useRoomChat} from "./useRoomChat";
import ChatTimeline from "./ChatTimeline";
import ChatActions from "./ChatActions";
import {useMessageActions} from "./useMessageActions";
import "./roomChat.css";

function NowPlaying({song,playing,cover}) {
  const artistId=song?.artistDetails?._id ?? song?.artistId;
  const artist=song?.artistDetails?.name || song?.artist;
  const reduced=useReducedMotion();
  return <div className="rc-track">
    <AnimatePresence initial={false}>
      <motion.div key={song?._id||"idle"} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
        transition={{duration:reduced?0:.45}}>
        {cover?<img src={cover} alt=""/>:<Music2 size={26}/>}
        <div>{song?<Link to={"/songs/"+song._id}>{song.title}</Link>:"Nghe chung"}
          <small>{artistId?<Link to={"/artists/"+artistId}>{artist}</Link>:artist||"Chưa chọn bài"}</small>
        </div>
      </motion.div>
    </AnimatePresence>
    <span data-playing={playing}><i/><i/><i/>{playing?"Đang nghe chung":song?"Tạm dừng":"Chờ phát"}</span>
  </div>;
}

function useViewport(panel,open,songId) {
  useLayoutEffect(()=>{
    if(!open) return;
    const el=panel.current;
    const view=window.visualViewport;
    const mini=document.querySelector(".music-mini");
    function fit(){
      const top=view?.offsetTop||0;
      const end=top+(view?.height||innerHeight);
      const bar=mini?.getBoundingClientRect();
      const bottom=bar?.height && bar.top>top ? Math.min(end,bar.top) : end;
      el.toggleAttribute("data-compact",bottom-top<460);
      el.style.setProperty("--height",Math.max(0,bottom-top)+"px");
      el.style.setProperty("--bottom",innerHeight-bottom+"px");
    }
    fit();
    const observer=new ResizeObserver(fit);
    if(mini) observer.observe(mini);
    view?.addEventListener("resize",fit);
    view?.addEventListener("scroll",fit);
    window.addEventListener("resize",fit);
    return ()=>{
      observer.disconnect();
      view?.removeEventListener("resize",fit);
      view?.removeEventListener("scroll",fit);
      window.removeEventListener("resize",fit);
    };
  },[panel,open,songId]);
}

export default function RoomChat({duration,roomId,account,host,names,disconnect,room,events,synced,song,playing,cover}) {
  const length=song?.durationSeconds||duration;
  const {features}=useContext(RoomSocial);
  const panel=useRef(null);
  const input=useRef(null);
  const trigger=useRef(null);
  const [pollOpen,setPollOpen]=useState(false);
  const [open,setOpen]=useState(false);
  const [menu,setMenu]=useState("");
  const [muted,mute]=useState(false);
  const c=useRoomChat(roomId,account,disconnect,panel);
  const actions=useMessageActions(panel);
  const byId=new Map(c.messages.map(m=>[m._id,m]));
  const selected=byId.get(actions.active?.id);
  useViewport(panel,open,song?._id);
  function show() {
    c.read();
    setOpen(true);
  }
  function close() {
    actions.dismiss();
    setMenu("");
    setOpen(false);
    trigger.current?.focus({preventScroll:true});
  }
  function suggest(text) {
    c.edit(text);
    input.current.focus();
  }
  function choose(id,emoji) {
    const current=byId.get(id)?.reactions.find(r=>r.user===account);
    c.change(id,current?.emoji===emoji?null:emoji);
    actions.dismiss();
  }
  useLayoutEffect(()=>{
    if(!open) return;
    const field=input.current;
    field.style.height="auto";
    field.style.height=field.scrollHeight+"px";
  },[c.draft,open]);
  const escape=useEffectEvent(e=>{
    if(e.key!=="Escape" || e.isComposing || e.defaultPrevented || document.querySelector("dialog:modal")) return;
    if(actions.active) actions.dismiss();
    else if(menu) setMenu("");
    else close();
  });
  useEffect(()=>{
    if(!open) return;
    panel.current.querySelector('button[aria-label="Đóng trò chuyện"]')?.focus({preventScroll:true});
    window.addEventListener("keydown",escape);
    return ()=>window.removeEventListener("keydown",escape);
  },[open]);
  const writers=c.writers.map(id=>names[id]?.username||"Thành viên");
  return <>
    <button ref={trigger} className="rc-trigger" aria-expanded={open} aria-label="Trò chuyện trong phòng" title="Trò chuyện trong phòng" onClick={open?close:show}>
      <MessageCircle size={19}/>{pollOpen && <i className="pv-dot" title="Đang có bình chọn" aria-label="Đang có bình chọn"/>}{!!c.unseen.length && <b key={c.unseen.length}>{c.unseen.length}</b>}
    </button>
    {createPortal(<>
      {!muted && <aside className="rc-bubbles" aria-live="polite">
        {c.bubbles.map(({id})=>{
          const m=byId.get(id);
          return <button key={id} onClick={show}><strong>{nameOf(m)}</strong> {m.text} {m.reactions.map(r=>r.emoji).join("")}</button>;
        })}
      </aside>}
      <dialog className="rc-panel" ref={panel} open={open} aria-label="Trò chuyện trong phòng"
        onPointerDown={e=>{if(!e.target.closest(".rc-menu,.rc-toggle")) setMenu("");}}>
        <header>
          <span><MessageCircle size={20}/></span>
          <div><strong>Trò chuyện</strong><small data-live={synced}>{room.members.length} thành viên · {synced?"Trực tiếp":"Kết nối lại…"}</small></div>
          <button className="rc-toggle" aria-label="Tùy chọn trò chuyện" aria-expanded={menu==="options"} onClick={()=>setMenu(menu==="options"?"":"options")}><Ellipsis size={19}/></button>
          <button aria-label="Đóng trò chuyện" onClick={close}><X size={19}/></button>
          {menu==="options" && <div className="rc-menu"><button onClick={()=>{mute(!muted);setMenu("");}}>{muted?"Hiện":"Ẩn"} bong bóng khi đóng chat</button>
            {host && (features?.polls ? !pollOpen : c.emojis.length>=2) && <button disabled={!features?.polls && (c.sending||!!c.draft||!!c.moment||!!c.reply)} onClick={()=>setMenu("poll")}>Tạo bình chọn</button>}</div>}
        </header>
        {!features?.polls && menu==="poll" && <QuickPoll emojis={c.emojis} close={()=>setMenu("")} send={c.send}/>}
        <NowPlaying {...{song,playing,cover}}/>
        {features?.polls && <LivePoll report={setPollOpen} {...{account,roomId,host}} creating={menu==="poll"} close={()=>setMenu("")}/>}
        <ChatTimeline {...{c,account,events,roomId,names,open,choose}} actions={{...actions,suggest}}/>
        {selected && !selected.deletedAt && <ChatActions key={selected._id}
          {...{actions,account,host,c,choose}} message={selected} reply={id=>{
            actions.dismiss();c.quote(id);input.current.focus();
          }}/>}
        <form onSubmit={e=>{e.preventDefault();c.send();}}>
          <div className="rc-status">{c.error?<small role="alert">{c.error}</small>:!!writers.length &&
            <small role="status">{writers.join(", ")} đang nhập<i/><i/><i/></small>}</div>
          {c.reply && <div className="rc-preview"><blockquote>{preview(byId.get(c.reply))}</blockquote>
            <button type="button" disabled={c.sending} aria-label="Hủy trả lời" onClick={()=>c.quote(null)}><X size={16}/></button></div>}
          {menu==="emoji" && <div className="rc-menu">{["👋","🎶","🥰","😮","🤩","💜",...c.emojis].map(emoji=>
            <button type="button" key={emoji} disabled={c.sending||emoji.length+c.draft.length>500} onClick={()=>{
              const {selectionStart:a,selectionEnd:b}=input.current;
              suggest(c.draft.slice(0,a)+emoji+c.draft.slice(b));
              setMenu("");
            }}>{emoji}</button>)}</div>}
          {c.moment && <div className="rc-preview"><blockquote>♫ {formatPlaybackTime(c.moment.positionMs/1000)} · {room.queue[0]?._id===c.moment.queueItemId?song?.title:"Bài đã đổi"}</blockquote><button type="button" disabled={c.sending} onClick={()=>c.attach(null)}>Bỏ mốc</button></div>}
          <div className="rc-compose">
            {features?.momentToleranceMs && song && length>0 && room.queue[0] && <button type="button" disabled={c.sending} aria-label="Gắn mốc nhạc" title="Gắn mốc nhạc hiện tại" onClick={()=>{
              c.attach({queueItemId:room.queue[0]._id,positionMs:Math.floor(roomPosition(room,length)*1000)});
              input.current.focus();
            }}><Music2 size={18}/></button>}
            <button type="button" className="rc-toggle" aria-label="Chọn emoji" aria-expanded={menu==="emoji"} onClick={()=>setMenu(menu==="emoji"?"":"emoji")}><Smile size={21}/></button>
            <textarea ref={input} aria-label="Tin nhắn" rows={1} readOnly={c.sending} maxLength={500}
              placeholder="Nhắn gì đó cho cả phòng..." value={c.draft} onChange={e=>c.edit(e.target.value)}
              onKeyDown={e=>{
                if(e.key==="Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode!==229) {
                  e.preventDefault();
                  if(!e.repeat && !c.blocked && !c.sending && c.draft.trim()) e.currentTarget.form.requestSubmit();
                }
              }}/>
            <button className="rc-send" aria-label="Gửi tin" disabled={c.sending||c.blocked||!c.draft.trim()}>{c.sending?"…":<Send size={18}/>}</button>
          </div>
        </form>
      </dialog>
    </>,document.body)}
  </>;
}
