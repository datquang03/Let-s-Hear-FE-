import {roomMentions} from "../contexts/roomMentions";
import RayCards from "./RayCards";
import {isRayQuestion,opinion} from "./rayEngine";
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
import {Radio,Ellipsis,MessageCircle,Music2,Send,Smile,X} from "lucide-react";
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
    const mobile=matchMedia("(max-width:640px), (pointer:coarse) and (max-height:540px)");
    let frame,settle;
    function fit(){
      const top=view?.offsetTop||0;
      const height=view?.height||innerHeight;
      const end=top+height;
      const bar=mini?.getBoundingClientRect();
      // Safari pans the visual viewport independently of the page during focus.
      const editing=mobile.matches && el.matches(":has(textarea:focus, input:focus)");
      const keyboard=editing && (height<480 || height<innerHeight-80 || top>0);
      const bottom=!keyboard && bar?.height && bar.top>top ? Math.min(end,bar.top) : end;
      el.style.setProperty("--chat-top",(view?.pageTop ?? scrollY+top)+"px");
      el.toggleAttribute("data-editing",keyboard);
      el.toggleAttribute("data-compact",bottom-top<460);
      el.style.setProperty("--height",Math.max(0,bottom-top)+"px");
      el.style.setProperty("--bottom",innerHeight-bottom+"px");
    }
    function schedule(){
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(fit);
    }
    function focusChanged(){
      schedule();
      // The keyboard animation can finish after the last resize event on iOS.
      clearTimeout(settle);
      settle=setTimeout(schedule,400);
    }
    fit();
    const observer=new ResizeObserver(schedule);
    if(mini) observer.observe(mini);
    const controller=new AbortController();
    const options={signal:controller.signal,passive:true};
    view?.addEventListener("resize",schedule,options);
    view?.addEventListener("scroll",schedule,options);
    window.addEventListener("resize",schedule,options);
    window.addEventListener("scroll",schedule,options);
    el.addEventListener("focusin",focusChanged,options);
    el.addEventListener("focusout",focusChanged,options);
    return ()=>{
      observer.disconnect();
      controller.abort();
      cancelAnimationFrame(frame);
      clearTimeout(settle);
    };
  },[panel,open,songId]);
}

export default function RoomChat({recommend,rayOpen,dock,chatSlot,duration,roomId,account,host,names,disconnect,room,events,synced,song,playing,cover,open,onOpenChange}) {
  const length=song?.durationSeconds||duration;
  const {features}=useContext(RoomSocial);
  const panel=useRef(null);
  const input=useRef(null);
  const trigger=useRef(null);
  const [pollOpen,setPollOpen]=useState(false);
  const [menu,setMenu]=useState("");
  const [muted,mute]=useState(false);
  const c=useRoomChat(roomId,account,disconnect,panel,rayOpen);
  const outgoing=rayOpen && !/^@ray(?:\s|$)/i.test(c.draft.trim()) ? "@RAY "+c.draft : c.draft;
  const members=features?.mentions && !rayOpen ? room.members
    .filter(id=>names[id]?.username && names[id].isActive!==false)
    .map(userId=>({userId,username:names[userId].username})) : [];
  const limit=features?.maxMentionUsers??5;
  const {mentions,overLimit}=roomMentions(outgoing.trim(),members,limit);
  const invalid=overLimit || rayOpen && (!isRayQuestion(outgoing) || outgoing.trim().length>500);
  const [receivedAnswers,setAnswers]=useState([]);
  const [dismissedTag,dismissTag]=useState(false);
  const showTag=!rayOpen && !dismissedTag && !menu && !c.sending && /^\s*@(?:r(?:ay?)?)?$/i.test(c.draft);
  const [caret,setCaret]=useState(0);
  const query=members.length>0 && !dismissedTag && !menu && !c.sending &&
    /(?:^|\s)@\{?([^@{}\s]*)$/u.exec(c.draft.slice(0,caret));
  const choices=query?members.filter(m=>m.userId!==account &&
    m.username.toLowerCase().startsWith(query[1].toLowerCase())):[];
  function tagMember(username){
    const start=c.draft.lastIndexOf("@",caret-1);
    const token=/\s/.test(username)||/^ray$/i.test(username)?"@{"+username+"}":"@"+username;
    const prefix=c.draft.slice(0,start)+token+" ";
    const tail=c.draft.slice(caret);
    const next=prefix+tail.replace(c.draft.startsWith("@{",start)?/^}? ?/:/^ ?/,"");
    if(next.length>500) return;
    suggest(next);
    dismissTag(true);
    requestAnimationFrame(()=>input.current?.setSelectionRange(prefix.length,prefix.length));
  }
  const taggedDraft="@RAY "+c.draft.trimStart().replace(/^@(?:r(?:ay?)?)?(?:\s+|$)/i,"");
  function tagRay(){
    if(c.sending || taggedDraft.length>500) return;
    setMenu("");
    suggest(taggedDraft);
  }
  const [remember,setContext]=useState(true);
  const [personality,setPersonality]=useState("");
  const [slang,setSlang]=useState(true);
  const [profanity,setProfanity]=useState(false);
  const v4=features?.mascotEngine==="ray-local-v4";
  useEffect(()=>{
    events.dispatchEvent(new CustomEvent("ray-thinking",{detail:{roomId,active:c.asking>0}}));
  },[events,roomId,c.asking]);
  const ai=features?.mascotAI===true;
  const askingRay=ai && isRayQuestion(outgoing);
  const disabled=invalid || c.sending || c.blocked || !c.draft.trim() ||
    (askingRay && c.resetStatus==="pending");
  function submit(choice="ask"){
    if(!open || disabled) return;
    setMenu("");
    if(!askingRay) return c.send(undefined,undefined,outgoing,undefined,mentions);
    c.send(undefined,choice==="chat"?null:outgoing,outgoing,
      {useContext:remember,personalize:choice==="personal",
        ...(v4 && personality ? {personality,slangEnabled:slang,profanityEnabled:slang && profanity}:{})},mentions);
  }
  const actions=useMessageActions(panel);
  const byId=new Map(c.messages.map(m=>[m._id,m]));
  // The socket may deliver an answer before the original chat arrives.
  const answers=receivedAnswers.map(a=>{
    const question=byId.get(a.messageId);
    return question ? {...a,after:question.sequence,at:Math.max(a.at,Date.parse(question.createdAt)||0)} : a;
  });
  // Only the asker sees the fallback. A late server reply supersedes it.
  const failure=c.rayError && (c.rayError.queueRejected || !answers.some(a=>a.messageId===c.rayError.messageId)) ? c.rayError : null;
  const failedQuestion=byId.get(failure?.messageId);
  const fallback=failure?.local && failedQuestion && !failedQuestion.deletedAt;
  const selected=byId.get(actions.active?.id);
  const [wide,setWide]=useState(()=>matchMedia("(min-width:761px)").matches);
  const nextAnswer=useRef(0);
  const recordAnswer=useEffectEvent(({detail})=>{
    if(detail.id!==roomId) return;
    const item={...detail,id:"ray-"+(++nextAnswer.current),at:Date.now(),
      after:detail.after??c.messages.at(-1)?.sequence};
    setAnswers(prev=>[...prev.slice(-39),item]);
  });
  useEffect(()=>{
    const mq=matchMedia("(min-width:761px)");
    const change=()=>setWide(mq.matches);
    mq.addEventListener("change",change);
    const reply=e=>recordAnswer(e);
    events.addEventListener("ray-answer",reply);
    return ()=>{events.removeEventListener("ray-answer",reply);mq.removeEventListener("change",change);};
  },[events,roomId]);
  const embedded=wide && dock && chatSlot;
  useViewport(panel,open&&!embedded,song?._id);
  function show() {
    c.read();
    onOpenChange(true);
  }
  function close() {
    actions.dismiss();
    setMenu("");
    onOpenChange(false);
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
  },[c.draft,open,rayOpen]);
  const escape=useEffectEvent(e=>{
    if(e.key!=="Escape" || e.isComposing || e.defaultPrevented || document.querySelector("dialog:modal")) return;
    if(showTag || choices.length) dismissTag(true);
    else if(actions.active) actions.dismiss();
    else if(menu) setMenu("");
    else close();
  });
  useEffect(()=>{
    if(!open) return;
    if(rayOpen) input.current?.focus({preventScroll:true});
    else panel.current?.querySelector('button[aria-label="Đóng trò chuyện"]')?.focus({preventScroll:true});
    window.addEventListener("keydown",escape);
    return ()=>window.removeEventListener("keydown",escape);
  },[open,rayOpen]);
  const writers=c.writers.map(id=>names[id]?.username||"Thành viên");
  const mentioned=c.unseen.filter(id=>byId.get(id)?.mentions?.some(m=>m.userId===account)).length;
  const chatLabel=mentioned?"Trò chuyện trong phòng · "+mentioned+" tin nhắc bạn":"Trò chuyện trong phòng";
  const triggerButton=<button ref={trigger} className="rc-trigger" aria-expanded={open} aria-label={chatLabel} title={chatLabel} onClick={open&&!embedded?close:show} aria-pressed={open}>
      <MessageCircle size={17}/>{embedded?"Trò chuyện":""}{pollOpen && <i className="pv-dot" title="Đang có bình chọn" aria-label="Đang có bình chọn"/>}{!!c.unseen.length && <b key={c.unseen.length}>{c.unseen.length}{mentioned>0 && " · @"+mentioned}</b>}
    </button>;
  return <>
    {embedded?createPortal(triggerButton,dock):triggerButton}
    {createPortal(<>
      {!muted && <aside className="rc-bubbles" aria-live="polite">
        {c.bubbles.map(({id})=>{
          const m=byId.get(id);
          return <button key={id} onClick={show}><strong>{nameOf(m)}</strong> {m.text} {m.reactions.map(r=>r.emoji).join("")}</button>;
        })}
      </aside>}
    </>,document.body)}
    {createPortal(<dialog data-lenis-prevent className="rc-panel" ref={panel} open={open} aria-label="Trò chuyện trong phòng"
        onPointerDown={e=>{if(!e.target.closest(".rc-menu,.rc-toggle")) setMenu("");}}>
        <header>
          <span>{rayOpen?<Radio size={20}/>:<MessageCircle size={20}/>}</span>
          <div><strong>{rayOpen?"Chat với RAY":"Trò chuyện"}</strong><small data-live={synced}>{rayOpen?"Công khai trong phòng":<>{room.members.length} thành viên · {synced?"Trực tiếp":"Kết nối lại…"}</>}</small></div>
          <button className="ray-switch" disabled={c.sending} onClick={()=>{actions.dismiss();setMenu("");onOpenChange(true,!rayOpen);}}>{rayOpen?<><MessageCircle size={15}/> Phòng</>:<><Radio size={15}/> RAY</>}</button>
          {!rayOpen && <button className="rc-toggle" aria-label="Tùy chọn trò chuyện" aria-expanded={menu==="options"} onClick={()=>setMenu(menu==="options"?"":"options")}><Ellipsis size={19}/></button>}
          <button aria-label="Đóng trò chuyện" onClick={close}><X size={19}/></button>
          {menu==="options" && <div className="rc-menu"><button onClick={()=>{mute(!muted);setMenu("");}}>{muted?"Hiện":"Ẩn"} bong bóng khi đóng chat</button>
            {host && (features?.polls ? !pollOpen : c.emojis.length>=2) && <button disabled={!features?.polls && (c.sending||!!c.draft||!!c.moment||!!c.reply)} onClick={()=>setMenu("poll")}>Tạo bình chọn</button>}</div>}
        </header>
        {rayOpen?<RayThread {...{recommend,answers,ai,account,open}} messages={c.messages} suggest={suggest} busy={c.sending||!!c.draft}/>:<>
        {!features?.polls && menu==="poll" && <QuickPoll emojis={c.emojis} close={()=>setMenu("")} send={c.send}/>}
        <NowPlaying {...{song,playing,cover}}/>
        {features?.polls && <LivePoll report={setPollOpen} {...{account,roomId,host}} creating={menu==="poll"} close={()=>setMenu("")}/>}
        <ChatTimeline hostId={room.host} tagRay={tagRay} tagDisabled={c.sending||taggedDraft.length>500} {...{answers,c,account,events,roomId,names,open,choose}} actions={{...actions,suggest}}/>
        {selected && !selected.deletedAt && <ChatActions key={selected._id}
          {...{actions,account,host,c,choose}} message={selected} reply={id=>{
            actions.dismiss();c.quote(id);input.current.focus();
          }}/>}
        </>}
        {fallback && <div className="ray-line ray-private" data-bot="true" role="status">
          <b>RAY · Dự phòng trên thiết bị · Chỉ bạn thấy</b>
          <div>{opinion(room.queue.length?song:null,failedQuestion.text)}</div>
        </div>}
        <form onSubmit={e=>{e.preventDefault();submit();}}>
          {askingRay && menu==="ray" && <div className="rc-menu ray-options">
            <small>RAY xử lý câu hỏi và thông tin nhạc trên máy chủ. Cả phòng thấy câu hỏi và câu trả lời. Đừng nhập thông tin riêng tư.</small>
            <label><input type="checkbox" checked={remember} onChange={e=>setContext(e.target.checked)}/><span>Dùng ngữ cảnh trong phòng (tối đa 10 lượt trong 10 phút). Bỏ chọn để hỏi riêng từng lượt.</span></label>
            {v4 && <>
              <label>Phong cách RAY <select value={personality} onChange={e=>setPersonality(e.target.value)}>
                <option value="">Theo máy chủ</option>
                {["GEN_Z","CHAOTIC","SAVAGE","CHILL","DJ","SHY","COOL","DRAMATIC","NERD","WHOLESOME"].map(name=>
                  <option key={name} value={name}>{name.replace("_"," ")}</option>)}
              </select></label>
              {personality && <>
                <label><input type="checkbox" checked={slang} onChange={e=>setSlang(e.target.checked)}/>Tiếng lóng</label>
                <label><input type="checkbox" disabled={!slang} checked={slang && profanity} onChange={e=>setProfanity(e.target.checked)}/>Chửi thề nhẹ</label>
              </>}
            </>}
            <button type="button" disabled={disabled} onClick={()=>submit("personal")}>Hỏi với lịch sử nghe và yêu thích của tôi lần này</button>
            <button type="button" disabled={disabled} onClick={()=>submit("chat")}>Chỉ gửi chat</button>
      <div className="ray-memory">
        <button type="button" disabled={!!c.asking || c.resetStatus==="pending"} onClick={c.clearRayContext}>
          {c.resetStatus==="pending"?"Đang xóa…":"Xóa bộ nhớ gợi ý của tôi"}
        </button>
        <small role="status">{c.resetStatus==="done"?"Đã xóa bộ nhớ gợi ý trong phòng. Tin nhắn vẫn được giữ.":c.resetStatus==="failed"?"Không xóa được bộ nhớ. Hãy thử lại.":"Chỉ áp dụng trong phòng này. Tin nhắn vẫn được giữ."}</small>
      </div>
          </div>}
          <div className="rc-status">{c.asking>0?<small role="status">Đang chờ RAY…</small>:failure?<small role="alert">{failure.notice}</small>:overLimit?<small role="alert">Tối đa {limit} thành viên và 100 lượt nhắc.</small>:invalid && c.draft?<small>Nhập câu hỏi tối đa 495 ký tự</small>:isRayQuestion(outgoing)&&!ai&&!c.error?<small>Gửi công khai trong phòng · RAY trả lời tại thiết bị</small>:c.error?<small role="alert">{c.error}</small>:!!writers.length &&
            <small role="status">{writers.join(", ")} đang nhập<i/><i/><i/></small>}</div>
          {askingRay && <button type="button" className="rc-toggle ray-settings" aria-expanded={menu==="ray"}
            onClick={()=>setMenu(menu==="ray"?"":"ray")}>Công khai trong phòng · Tùy chọn RAY ▾</button>}
          {c.reply && <div className="rc-preview"><blockquote>{preview(byId.get(c.reply))}</blockquote>
            <button type="button" disabled={c.sending} aria-label="Hủy trả lời" onClick={()=>c.quote(null)}><X size={16}/></button></div>}
          {menu==="emoji" && <div className="rc-menu">{["👋","🎶","🥰","😮","🤩","💜",...c.emojis].map(emoji=>
            <button type="button" key={emoji} disabled={c.sending||emoji.length+c.draft.length>500} onClick={()=>{
              const {selectionStart:a,selectionEnd:b}=input.current;
              suggest(c.draft.slice(0,a)+emoji+c.draft.slice(b));
              setMenu("");
            }}>{emoji}</button>)}</div>}
          {c.moment && <div className="rc-preview"><blockquote>♫ {formatPlaybackTime(c.moment.positionMs/1000)} · {room.queue[0]?._id===c.moment.queueItemId?song?.title:"Bài đã đổi"}</blockquote><button type="button" disabled={c.sending} onClick={()=>c.attach(null)}>Bỏ mốc</button></div>}
          {(showTag || choices.length>0) && <div className="rc-menu ray-mention" data-lenis-prevent>
            {showTag && <button type="button" onMouseDown={e=>e.preventDefault()} onClick={tagRay}>
              <Radio size={20}/><strong>@RAY</strong><span>{ai?"RAY Local":"Bot cục bộ"} · Hỏi trong phòng</span>
            </button>}
            {choices.map(({userId,username})=><button key={userId} type="button"
              onMouseDown={e=>e.preventDefault()} onClick={()=>tagMember(username)}>
              <strong>@{username}</strong><span>Thành viên</span>
            </button>)}
          </div>}
          <div className="rc-compose">
            {!rayOpen && features?.momentToleranceMs && song && length>0 && room.queue[0] && <button type="button" disabled={c.sending} aria-label="Gắn mốc nhạc" title="Gắn mốc nhạc hiện tại" onClick={()=>{
              c.attach({queueItemId:room.queue[0]._id,positionMs:Math.floor(roomPosition(room,length)*1000)});
              input.current.focus();
            }}><Music2 size={18}/></button>}
            <button type="button" className="rc-toggle" aria-label="Chọn emoji" aria-expanded={menu==="emoji"} onClick={()=>setMenu(menu==="emoji"?"":"emoji")}><Smile size={21}/></button>
            <textarea ref={input} aria-label="Tin nhắn" rows={1} readOnly={c.sending} maxLength={500}
              placeholder={rayOpen?"Hỏi RAY về âm nhạc…":"Nhắn tin hoặc gõ @ để nhắc tên"} value={c.draft} onSelect={e=>setCaret(e.currentTarget.selectionStart)} onChange={e=>{setCaret(e.target.selectionStart);dismissTag(false);c.edit(e.target.value);}}
              onKeyDown={e=>{
                if(!showTag && choices.length && e.key==="Tab" && !e.shiftKey && !e.nativeEvent.isComposing){e.preventDefault();tagMember(choices[0].username);return;}
                if(showTag && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode!==229 &&
                    (e.key==="Tab" || (e.key==="Enter" && !/ray$/i.test(c.draft)))){
                  e.preventDefault();
                  tagRay();
                  return;
                }
                if(e.key==="Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode!==229) {
                  e.preventDefault();
                  if(!e.repeat && !c.blocked && !c.sending && c.draft.trim()) e.currentTarget.form.requestSubmit();
                }
              }}/>
            <button className="rc-send" data-ray={askingRay} aria-label={askingRay?"Hỏi RAY":"Gửi tin"} disabled={disabled}>{c.sending?"…":askingRay?"Hỏi RAY":<Send size={18}/>}</button>
          </div>
        </form>
      </dialog>,embedded?chatSlot:document.body)}
  </>;
}

function RayThread({recommend,answers,messages,account,ai,open,suggest,busy}){
  const list=useRef(null);
  const questions=messages.filter(m=>!m.deletedAt && m.text && isRayQuestion(m.text)).map(m=>({
    at:Date.parse(m.createdAt),id:m._id,author:m.sender?._id===account?"Bạn":nameOf(m),
    text:m.text.replace(/^\s*@ray\s+/i,"")
  }));
  const items=[...questions,...answers].sort((a,b)=>a.at-b.at);
  const last=items.at(-1);
  useLayoutEffect(()=>{
    if(open) list.current.scrollTop=list.current.scrollHeight;
  },[open,last?.at,last?.id]);
  return <div className="ray-thread" ref={list} data-lenis-prevent>
    <div className="ray-intro">
      <Radio size={26}/>
      <strong>{ai?"RAY · Trợ lý âm nhạc":"RAY · Bot cục bộ"}</strong>
      <p>{recommend?"Chọn một chủ đề rồi nhấn Hỏi RAY để nhận gợi ý công khai.":"Cả phòng xem được câu hỏi của bạn. Câu trả lời chỉ lưu trong lần tham gia này."}</p>
    </div>
    <div role="log" aria-label="Hội thoại với RAY">
      {items.map(item=><div className="ray-line" data-bot={!!item.bot} key={item.id}>
        <b>{item.bot?"RAY · "+item.bot:item.author}</b>
        <div>{item.text}</div><RayCards cards={item.cards}/>
      </div>)}
    </div>
    {!busy && <div className="ray-prompts">
      {(recommend && ai?["Gợi ý nhạc chill","Tìm nhạc piano","Gợi ý nhạc sôi động"]:ai?["Ai hát bài này?","Gợi ý bài tương tự","Tìm nhạc Pop"]:["Ai hát bài này?","Buồn thì nghe gì?","Piano hay Phonk?"]).map(q=>
        <button type="button" key={q} onClick={()=>suggest(q)}>{q}</button>)}
    </div>}
  </div>;
}
