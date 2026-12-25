import {lineBank,rayPersonality} from "./rayLines";
import "./rayStage.css";
import {RoomSocial} from "../contexts/roomSocial";
import {useContext,useEffect,useRef,useState} from "react";
import {Radio,Settings2} from "lucide-react";
import {opinion,rayController,isRayQuestion,rayInbox} from "./rayEngine";
import {chatEvents} from "../services/roomChatApi";

function RayModel({lite,...state}){
  const root=useRef(null);
  const props=useRef(state);
  useEffect(()=>{props.current=state;});
  useEffect(()=>{
    let cancelled=false,dispose;
    import("./rayScene").then(({mountRay})=>{
      if(!cancelled) dispose=mountRay(root.current,props,lite);
    });
    return ()=>{cancelled=true;dispose?.();};
  },[lite]);
  return <div className="ray-model" tabIndex={0} role="button" ref={root}
    aria-label="Chào RAY" title="Kéo để di chuyển, vuốt đầu, chạm anten hoặc xoay núm">
    <div className="ray-flat"><i>{({ANNOYED:">_ <",GRUMPY:"¬_¬",DIZZY:"@_@",SLEEPY:"– · –",SURPRISED:"O o O",THINKING:"· · ·",HAPPY:"^ ‿ ^",SMILING:"^ ‿ ^"})[state.mood]||"• ◡ •"}</i>◉</div>
    <canvas aria-hidden="true"/>
  </div>;
}

export default function RadioMascot({room,openRay,song,account,events,playing}){
  const {features}=useContext(RoomSocial);
  const ai=features?.mascotAI===true;
  const [pose,set]=useState(null);
  const [thinking,think]=useState("");
  const [mode,choose]=useState(()=>{
    try {
      const saved=localStorage.getItem("lh-ray-mode");
      if(["full","lite","off"].includes(saved)) return saved;
    } catch { /* Storage can be disabled. */ }
    return navigator.hardwareConcurrency<=4?"lite":"full";
  });
  const [auto,toggle]=useState(true);
  const [roam,setRoam]=useState(false);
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
      const text=(data.reaction||"")+" "+data.message;
      engine.respond(data.pose?.emotion==="laughing"?"LAUGHING":data.emotion,text,5,data.displayDurationMs);
      answer(text,"Local",undefined,data);
    },signal);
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
    controller.current.respond(face,line(key),4,2400);
  }
  const mood=thinking?"THINKING":pose?.emotion||(playing?"VIBING":sleep?"SLEEPY":"IDLE");
  const visible=mode!=="off";
  const invite=mood==="MUSIC_REQUEST";
  return <section className="ray" data-mood={mood} data-mode={mode} data-roam={roam}>
    {visible && <>
      <canvas className="ray-fx" aria-hidden="true"/>
      <div className="ray-shadow"/>
      <RayModel key={mode} {...{mood,song,playing,roam,reset,say}} speaking={!!pose?.message && !invite && mood!=="THINKING" && mood!=="CELEBRATING"} lite={mode==="lite"}/>
      <div className="ray-talk">
        <strong><Radio size={14}/> RAY · {ai?"Local":"Bot cục bộ"}</strong>
        <div aria-live="polite">{invite?<button onClick={()=>openRay(true)}>{pose.message}</button>:
          thinking||pose?.message||"Thử vuốt đầu, kéo anten hoặc xoay núm nhé!"}</div>
      </div>
    </>}
    <div className="ray-actions">
      <button onClick={()=>openRay(true)}>Gợi ý nhạc</button>
      <button onClick={()=>openRay(false)}>Chat với RAY</button>
      <button aria-label={visible?"Thu gọn RAY":"Hiện RAY"} onClick={()=>choose(visible?"off":"full")}>{visible?"−":"＋"}</button>
      <details><summary aria-label="Tùy chỉnh RAY"><Settings2 size={16}/></summary>
        <div>{[["full","3D"],["lite","Nhẹ"],["off","Ẩn RAY"]].map(([v,label])=>
          <button key={v} aria-pressed={mode===v} onClick={()=>{choose(v);
            try{localStorage.setItem("lh-ray-mode",v);}catch{ /* Session only */ }
          }}>{label}</button>)}
          <label><input type="checkbox" checked={roam} onChange={e=>setRoam(e.target.checked)}/> Di chuyển tự do</label>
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
          <button onClick={e=>{setRoam(false);home(n=>n+1);e.currentTarget.closest("details").open=false;}}>Về vị trí ban đầu</button>
        </div>
      </details>
    </div>
  </section>;
}
