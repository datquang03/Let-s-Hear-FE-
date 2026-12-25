import {resolvedTags} from "../utils/mentions";
import RayCards from "./RayCards";
import {isRayQuestion} from "./rayEngine";
import {Link} from "react-router-dom";
import {readPoll} from "../contexts/roomSocial";
import {formatPlaybackTime} from "../utils/formatPlaybackTime";
import {Fragment,memo,useEffect,useLayoutEffect,useRef,useState} from "react";
import {ArrowDown,MessageCircle,Music2} from "lucide-react";
import {getMediaUrl} from "../utils/mediaUrl";

import {nameOf,preview} from "../contexts/chatMessages";

const clock=new Intl.DateTimeFormat("vi-VN",{hour:"2-digit",minute:"2-digit"});


function dayLabel(date) {
  const today=new Date();
  if(date.toDateString()===today.toDateString()) return "Hôm nay";
  today.setDate(today.getDate()-1);
  return date.toDateString()===today.toDateString()?"Hôm qua":date.toLocaleDateString("vi-VN");
}

function MessageText({message,account}){
  const {text,mentions}=message;
  const parts=[];
  let cursor=0;
  if(isRayQuestion(text)){
    cursor=text.indexOf("@")+4;
    parts.push(<strong key="ray" className="ray-tag">{text.slice(0,cursor)}</strong>);
  }
  const tags=Array.isArray(mentions)?mentions.map(m=>({...m,user:m?.userId})):[];
  for(const {start,end,user} of resolvedTags(text,tags)){
    if(start<cursor || !/^[a-f0-9]{24}$/i.test(user)) continue;
    parts.push(text.slice(cursor,start),<Link key={start} className="rc-mention"
      to={account===user?"/profile":"/profile/"+user}>{text.slice(start,end)}</Link>);
    cursor=end;
  }
  return <p>{parts}{text.slice(cursor)}</p>;
}

const MessageRow=memo(function MessageRow({message:m,original,hostId,mine,account,grouped,options}) {
  const poll=readPoll(m.text,options);
  const counts=new Map();
  for(const {emoji} of m.reactions) counts.set(emoji,(counts.get(emoji)||0)+1);
  return <article data-id={m._id} data-self={mine} data-grouped={grouped}>
    {!grouped && <span className="rc-avatar">{m.sender.avatar?
      <img loading="lazy" src={getMediaUrl(m.sender.avatar)} alt=""/>:nameOf(m)[0]}</span>}
    <div>
      {!grouped && <small>{mine?"Bạn":nameOf(m)} {m.sender._id===hostId && <b className="cin-host">Chủ phòng</b>} <time dateTime={m.createdAt}>{clock.format(new Date(m.createdAt))}</time></small>}
      {m.deletedAt?<em>Tin nhắn đã xóa</em>:<>
        <div className="rc-message" tabIndex={0} aria-haspopup="true" title={clock.format(new Date(m.createdAt))}>
          {m.replyTo && <button className="rc-quote" data-jump={m.replyTo} disabled={!!original?.deletedAt}>
            <blockquote>{preview(original)}</blockquote>
          </button>}
          {m.moment && <Link className="pv-moment" to={"/songs/"+m.moment.songId}>
            {m.moment.coverImage && <img loading="lazy" alt="" src={getMediaUrl(m.moment.coverImage)}/>}
            <span><b>{m.moment.title}</b><small>{m.moment.artist} · {formatPlaybackTime(m.moment.positionMs/1000)}</small></span></Link>}
          {poll?<div className="pv-poll"><b>{poll.title}</b>{poll.choices.map(({emoji,label})=>
            <button key={emoji} data-emoji={emoji} aria-pressed={m.reactions.some(r=>r.user===account&&r.emoji===emoji)}>{emoji} {label}<b>{counts.get(emoji)||0}</b></button>)}<small>Chọn một cảm xúc để bỏ phiếu</small></div>:<MessageText message={m} account={account}/>}
        </div>
        {!poll && !!counts.size && <footer>{[...counts].map(([emoji,count])=>
          <button key={emoji+count} data-emoji={emoji} aria-pressed={m.reactions.some(r=>r.emoji===emoji && r.user===account)}>
            {emoji} {count}
          </button>)}</footer>}
      </>}
    </div>
  </article>;
});

function Skeleton() {
  return <div className="rc-skeleton" aria-label="Đang tải tin nhắn">
    {[0,1,2,3,4,5].map(i=><article key={i} data-self={i%2===1}>
      <span className="rc-avatar"/><div><small/><p/></div>
    </article>)}
  </div>;
}

export default function ChatTimeline({hostId,answers,tagRay,tagDisabled,c,account,events,roomId,names,open,actions,choose}) {
  const list=useRef(null);
  const anchor=useRef(null);

  const [seen,setSeen]=useState(null);
  const [target,jump]=useState(null);
  const [updates,setUpdates]=useState([]);
  const {load,history}=c;
  const last=c.messages.at(-1)?.sequence;
  const byId=new Map(c.messages.map(m=>[m._id,m]));
  const unread=!open || seen==null?0:c.messages.filter(m=>m.sequence>seen && !m.deletedAt).length;
  function bottom() {
    anchor.current=null;
    setSeen(null);
    list.current.scrollTop=list.current.scrollHeight;
  }
  useEffect(()=>{
    function activity({detail}) {
      if(detail.roomId!==roomId || detail.emoji || !detail.action) return;
      setUpdates(old=>[...old.slice(-11),{...detail,after:last}]);
    }
    events.addEventListener("activity",activity);
    return ()=>events.removeEventListener("activity",activity);
  },[events,last,roomId]);

  useLayoutEffect(()=>{
    if(!open) return;
    const el=list.current;
    const restore=()=>{
      if(!anchor.current) el.scrollTop=el.scrollHeight;
      else {
        const {row,y}=anchor.current;
        if(row.isConnected) el.scrollTop+=row.getBoundingClientRect().top-el.getBoundingClientRect().top-y;
      }
    };
    restore();
    const observer=new ResizeObserver(restore);
    observer.observe(el);
    return ()=>observer.disconnect();
  },[open,c.messages,history,updates,answers]);

  useEffect(()=>{
    if(!target || !open || history.loading) return;
    const row=list.current.querySelector('[data-id="'+CSS.escape(target)+'"]');
    if(!row && history.more && !history.error) {
      load(true);
      return;
    }
    if(row) {
      row.scrollIntoView({block:"center"});
      if(!matchMedia("(prefers-reduced-motion: reduce)").matches)
        row.animate([{background:"#efcd924d"},{background:"transparent"}],1500);
    }
    const timer=setTimeout(()=>jump(null),0);
    return ()=>clearTimeout(timer);
  },[target,open,history,load]);

  function rayReplies(after) {
    return answers.filter(a=>a.after===after).map(a=>
      <div key={a.id} className="ray-line" data-bot="true" role="status">
        <b>RAY · {a.bot}</b>
        <RayCards cards={a.cards}/><div>{a.text}<button disabled={tagDisabled} onClick={tagRay}>Trả lời</button></div>
      </div>);
  }
  function system(after) {
    return updates.filter(u=>u.after===after).map(u=>
      <div className="rc-system" key={u.id}>{u.user?(names[u.user]?.username||"Thành viên")+" ":""}{u.action}</div>);
  }
  return <>
    <section className="rc-list" ref={list} aria-label="Lịch sử trò chuyện"
      onScroll={({currentTarget:el})=>{
        if(!open) return;
        actions.dismiss();
        if(el.scrollHeight-el.scrollTop-el.clientHeight<48) {
          anchor.current=null;
          setSeen(null);
        } else {
          const rect=el.getBoundingClientRect();
          const top=rect.top;
          const visible=document.elementFromPoint(rect.left+rect.width/2,top+2)?.closest("article[data-id]");
          const row=visible && el.contains(visible) ? visible : Array.from(el.querySelectorAll("[data-id]")).find(r=>r.getBoundingClientRect().bottom>top);
          if(row) anchor.current={row,y:row.getBoundingClientRect().top-top};
          setSeen(prev=>prev??last);
        }
      }}
      {...actions.handlers}
      onClick={e=>{
        const button=e.target.closest("button");
        if(button?.dataset.jump) jump(button.dataset.jump);
        if(button?.dataset.emoji) choose(button.closest("article").dataset.id,button.dataset.emoji);
      }}>
      {!c.messages.length && history.loading ? <Skeleton/> :
        history.error ? <button onClick={()=>load(history.older)}>{history.error} · Thử lại</button> :
        history.more ? <button className="rc-older" disabled={history.loading} onClick={()=>load(true)}>
          {history.loading?"Đang tải…":"Xem tin trước"}</button> :
        !c.messages.length && <div className="rc-empty">
          <div><MessageCircle size={42}/><Music2 size={20}/></div>
          <strong>Bắt đầu câu chuyện</strong><p>Âm nhạc hay hơn khi được chia sẻ.</p>
          {["Xin chào mọi người 👋","Bài này hay quá 🔥","Cùng chill nào 🎧"].map(text=>
            <button key={text} disabled={c.sending} onClick={()=>actions.suggest(text)}>{text}</button>)}
        </div>}
      {system(undefined)}
      {rayReplies(undefined)}
      {c.messages.map((m,i)=>{
        const prev=c.messages[i-1];
        const date=new Date(m.createdAt);
        const newDay=!prev || date.toDateString()!==new Date(prev.createdAt).toDateString();
        const grouped=!newDay && prev.sender._id===m.sender._id && date-Date.parse(prev.createdAt)<60000 &&
          !updates.some(u=>u.after===prev.sequence) && !answers.some(a=>a.after===prev.sequence);
        return <Fragment key={m._id}>
          {newDay && <div className="rc-date">{dayLabel(date)}</div>}
          <MessageRow hostId={hostId} options={c.emojis} message={m} original={byId.get(m.replyTo)} mine={m.sender._id===account} account={account} grouped={grouped}/>
          {system(m.sequence)}
          {rayReplies(m.sequence)}
        </Fragment>;
      })}
    </section>
    {(!!unread || seen!=null) && <button className="rc-jump" onClick={bottom}><ArrowDown size={15}/>{unread?"Tin nhắn mới · "+unread:"Về cuối"}</button>}
  </>;
}
