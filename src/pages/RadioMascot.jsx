import {lineBank,rayPersonality} from "./rayLines";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/600.css";
import "./rayStage.css";
import {RoomSocial} from "../contexts/roomSocial";
import {createPortal} from "react-dom";
import {useContext,useEffect,useId,useRef,useState} from "react";
import {ChevronUp,MessageCircle,Minus,Music2,Radio,Settings2,X} from "lucide-react";
import {opinion,rayController,isRayQuestion,rayInbox} from "./rayEngine";
import {chatEvents} from "../services/roomChatApi";

function RaySpeech({text,invite,openRay}){
  const id=useId();
  const [reading,setReading]=useState("");
  return <div className="ray-speech">
    <div className="ray-line-preview" aria-live="polite" aria-atomic="true">
      {invite?<button onClick={()=>openRay(true)}>{text}</button>:<span key={text}>{text}</span>}
    </div>
    {text.length>20 && <button className="ray-expand" onClick={()=>setReading(text)} popoverTarget={id} aria-label="Đọc đầy đủ lời RAY" title="Đọc đầy đủ"><ChevronUp size={16}/></button>}
    <section popover="auto" id={id} className="ray-full" aria-label="Lời RAY" data-lenis-prevent>
      <strong>RAY</strong>
      <button popoverTarget={id} popoverTargetAction="hide" aria-label="Đóng"><X size={16}/></button>
      <p>{reading}</p>
    </section>
  </div>;
}

function RayModel({lite,...state}){
  const root=useRef(null);
  const anchor=useRef(null);
  const props=useRef(state);
  useEffect(()=>{props.current=state;});
  useEffect(()=>{
    let cancelled=false,dispose;
    import("./rayScene").then(({mountRay})=>{
      if(!cancelled) dispose=mountRay(root.current,props,lite,anchor.current);
    });
    return ()=>{cancelled=true;dispose?.();};
  },[lite]);
  return <><div ref={anchor} className="ray-anchor" aria-hidden="true"/>
    {createPortal(<div className="ray-model ray-flight" tabIndex={0} role="button" ref={root}
    aria-label="Chào RAY" title="Kéo để di chuyển, vuốt đầu, chạm anten hoặc xoay núm">
    <div className="ray-flat"><i>{({ANNOYED:">_ <",GRUMPY:"¬_¬",DIZZY:"@_@",SLEEPY:"– · –",SURPRISED:"O o O",THINKING:"· · ·",HAPPY:"^ ‿ ^",SMILING:"^ ‿ ^"})[state.mood]||"• ◡ •"}</i>◉</div>
    <canvas aria-hidden="true"/>
    <span className="ray-ouch" role="status"/>
  </div>,document.body)}</>;
}

export default function RadioMascot({room,openRay,minimized,onVisibility,reduced,song,account,events,playing}){
  const {features}=useContext(RoomSocial);
  const ai=features?.mascotAI===true;
  const [pose,set]=useState(null);
  const [thinking,think]=useState("");
  const [mode,choose]=useState(()=>{
    try {
      const saved=localStorage.getItem("lh-ray-mode");
      if(["full","lite"].includes(saved)) return saved;
    } catch { /* Storage can be disabled. */ }
    return navigator.hardwareConcurrency<=4?"lite":"full";
  });
  const [auto,toggle]=useState(true);
  const [roam,setRoam]=useState(true);
  const [reset,home]=useState(0);
  const [style,setStyle]=useState(()=>{
    try {
      const saved=JSON.parse(localStorage.getItem("lh-ray-personality"));
      if(typeof saved?.slangEnabled==="boolean" && typeof saved.profanityEnabled==="boolean" &&
        Number.isFinite(saved.profanityLevel) && saved.profanityLevel>=0 && saved.profanityLevel<=1)
        return {slangEnabled:saved.slangEnabled,profanityEnabled:saved.profanityEnabled,profanityLevel:saved.profanityLevel};
    } catch { /* Optional preferences. */ }
    const {slangEnabled,profanityEnabled,profanityLevel}=rayPersonality;
    return {slangEnabled,profanityEnabled,profanityLevel};
  });
  const prefs=useRef(style);
  function updateStyle(change){
    const next={...style,...change};
    prefs.current=next;
    setStyle(next);
    try{localStorage.setItem("lh-ray-personality",JSON.stringify(next));}catch{ /* Session only */ }
  }
  const [line]=useState(()=>{
    const pick=lineBank();
    return key=>pick(key,prefs.current);
  });
  const lastTouch=useRef(0);
  const lastInvite=useRef(-Infinity);
  const lastReaction=useRef(-Infinity);
  const previous=useRef({track:song?._id,playing});
  const track=song?._id;
  const [sleep,rest]=useState(false);
  const controller=useRef(null);
  const enabled=useRef(ai);
  useEffect(()=>{enabled.current=ai;},[ai]);
  const songRef=useRef(song);
  const offset=useRef(room.offset);
  useEffect(()=>{offset.current=room.offset;},[room.offset]);
  const id=room._id;
  const peak=Math.max(0,...room.queue.map(item=>item.votes.length));
  const lastPeak=useRef(peak);
  useEffect(()=>{songRef.current=song;},[song]);
  useEffect(()=>{
    const engine=rayController(set);
    controller.current=engine;
    let timer;
    function awake(){
      rest(false);
      clearTimeout(timer);
      timer=setTimeout(()=>rest(true),75000);
    }
    timer=setTimeout(()=>rest(true),75000);
    function react({detail:d}){
      if(d.roomId!==id || document.hidden) return;
      awake();
      const event=({
        "đã tham gia":"memberJoin","đã rời phòng":"memberLeave",
        "đã thêm một bài":"queueAdded","đã bình chọn":"vote"
      })[d.action];
      if(d.combo) engine.respond("CELEBRATING",line("celebrate"),2);
      else if(event) engine.respond(event==="memberJoin"?"SURPRISED":"HAPPY",line(event),2);
      else if(d.emoji && performance.now()-lastReaction.current>14000){
        lastReaction.current=performance.now();engine.respond("HAPPY",line("reaction"),1,2200);
      }
    }
    const seen=new Set();

    const controllerAbort=new AbortController();
    const {signal}=controllerAbort;

    function answer(text,bot="Bot cục bộ",after,data){
      events.dispatchEvent(new CustomEvent("ray-answer",{detail:{id,text,bot,after,cards:data?.cards,messageId:data?.messageId}}));
    }
    const broadcast=rayInbox(id,data=>{
      awake();
      const text=data.displayDurationMs ? [data.reaction,data.message].filter(Boolean).join(" ") : "";
      engine.respond(data.pose?.emotion==="laughing"?"LAUGHING":data.emotion,text,5,data.displayDurationMs,data.act);
      if(text) answer(text,"Local",undefined,data);
    },signal,account,()=>Number.isFinite(offset.current)?offset.current:0);
    function chat({detail:{account:user,payload}}){
      if(enabled.current || account!==user || payload?.roomId!==id || payload.action!=="SEND") return;
      const m=payload.message;
      if(!m?._id || typeof m.text!=="string" || !isRayQuestion(m.text) || seen.has(m._id)) return;
      seen.add(m._id);
      if(seen.size>200) seen.delete(seen.values().next().value);
      const text=opinion(songRef.current,m.text);
      engine.ask(text);
      answer(text,"Bot cục bộ",m.sequence);
    }
    events.addEventListener("ray-thinking",({detail})=>{if(detail.roomId===id) think(detail.active?(line("thinking")||"Đang nghĩ…"):"");},{signal});
    window.addEventListener("listening-room",({detail})=>{
      if(typeof detail?.connection==="boolean" && !document.hidden)
        engine.respond(detail.connection?"HAPPY":"CONFUSED",line(detail.connection?"connected":"reconnect"),1);
    },{signal});
    events.addEventListener("activity",react);
    events.addEventListener("confirmed",react);
    chatEvents.addEventListener("chat",chat,{signal});
    chatEvents.addEventListener("ray-sent",chat,{signal});
    chatEvents.addEventListener("mascot",({detail})=>{
      if(detail.account===account) broadcast(detail.payload);
    },{signal});
    return ()=>{
      clearTimeout(timer);engine.dispose();
      events.removeEventListener("activity",react);
      events.removeEventListener("confirmed",react);
      controllerAbort.abort();
    };
  },[account,id,events,line]);
  useEffect(()=>{
    if(peak>=3 && peak>lastPeak.current) controller.current.respond("CELEBRATING",peak+" phiếu cho một bài rồi!",3);
    lastPeak.current=peak;
  },[peak]);
  useEffect(()=>{
    const before=previous.current;
    previous.current={track,playing};
    if(!auto || mode==="off" || document.hidden) return;
    if(track && before.track!==track) controller.current.comment(line("change"));
    else if(before.playing!==playing) controller.current.comment(line(playing?"start":"pause"));
  },[track,playing,auto,mode,line]);
  useEffect(()=>{
    if(!auto || playing || mode==="off" || thinking || pose) return;
    function invite(){
      const now=performance.now();
      if(document.hidden || now-lastTouch.current<30000 || now-lastInvite.current<210000) return;
      lastInvite.current=now;
      const text=line(room.queue.length?"pause":"empty");
      if(text) controller.current.respond("MUSIC_REQUEST",text,1,9000);
    }
    const timer=setInterval(invite,45000);
    return ()=>clearInterval(timer);
  },[auto,playing,mode,thinking,line,pose,room.queue.length]);
  function say(key,face){
    lastTouch.current=performance.now();
    rest(false);
    if(key==="hurt") controller.current.respond(face,"đau quó",4,4400);
    else controller.current.respond(face,line(key),4,2400);
  }
  const mood=pose?.emotion||(thinking?"THINKING":playing?"VIBING":sleep?"SLEEPY":"IDLE");
  const visible=!minimized && mode!=="off";
  const invite=mood==="MUSIC_REQUEST" && !!pose?.message;
  const speech=pose?.message||thinking||(playing?"Nghe gì tiếp nè?":"Mình nghe nhạc nhé?");
  return <section className="ray" data-mood={mood} data-mode={visible?mode:"off"} data-roam={roam}>
    {visible && <>
      <canvas className="ray-fx" aria-hidden="true"/>
      <div className="ray-shadow"/>
      <RayModel key={mode} {...{mood,song,playing,roam,reset,say}} reduced={reduced} act={pose?.act} speaking={!!pose?.message && !invite && mood!=="THINKING" && mood!=="CELEBRATING"} lite={mode==="lite"}/>
    </>}
    <div className="ray-bubble">
      <div className="ray-heading">
        <strong title={ai?"RAY Local":"Bot cục bộ"}><Radio size={15} aria-hidden="true"/> RAY</strong>
        <button aria-label="Thu gọn RAY" title="Thu gọn RAY" onClick={()=>onVisibility(false)}><Minus size={16}/></button>
      <details><summary aria-label="Tùy chỉnh RAY"><Settings2 size={16}/></summary>
        <div className="ray-preferences" data-lenis-prevent>
          <p>Thử vuốt đầu, kéo anten hoặc xoay núm của RAY.</p>
          {[["full","3D"],["lite","Nhẹ"],["off","Ẩn RAY"]].map(([v,label])=>
          <button key={v} aria-pressed={(visible?mode:"off")===v} onClick={()=>{if(v!=="off") choose(v);onVisibility(v!=="off");
            try{localStorage.setItem("lh-ray-mode",v);}catch{ /* Session only */ }
          }}>{label}</button>)}
          <label><input type="checkbox" checked={roam} onChange={e=>setRoam(e.target.checked)}/> Lơ lửng nhẹ tại chỗ</label>
          <label><input type="checkbox" checked={auto} onChange={e=>toggle(e.target.checked)}/> Gợi ý tự động</label>
          <fieldset className="ray-style">
            <legend>Lời thoại trên thiết bị</legend>
            <label><input type="checkbox" checked={style.slangEnabled} onChange={e=>updateStyle({slangEnabled:e.target.checked})}/> Tiếng lóng Gen Z</label>
            <label><input type="checkbox" disabled={!style.slangEnabled} checked={style.profanityEnabled} onChange={e=>updateStyle({profanityEnabled:e.target.checked})}/> Chửi thề nhẹ</label>
            <label>Mức độ · {Math.round(style.profanityLevel*100)}%
              <input type="range" min="0" max="1" step="0.05" value={style.profanityLevel}
                disabled={!style.slangEnabled || !style.profanityEnabled}
                onChange={e=>updateStyle({profanityLevel:e.target.valueAsNumber})}/>
            </label>
          </fieldset>
          <button onClick={e=>{home(n=>n+1);e.currentTarget.closest("details").open=false;}}>Về vị trí ban đầu</button>
        </div>
      </details>
      </div>
      <RaySpeech text={speech} invite={invite} openRay={openRay}/>
      <div className="ray-links">
        <button onClick={()=>openRay(true)}><Music2 size={14}/>Gợi ý nhạc</button>
        <button aria-label="Chat với RAY" onClick={()=>openRay(false)}><MessageCircle size={14}/>Trò chuyện</button>
      </div>
    </div>
  </section>;
}
