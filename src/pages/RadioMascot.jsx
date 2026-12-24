import {RoomSocial} from "../contexts/roomSocial";
import {useContext,useEffect,useRef,useState} from "react";
import {Radio,Settings2} from "lucide-react";
import {opinion,rayController,isRayQuestion,rayInbox} from "./rayEngine";
import {chatEvents} from "../services/roomChatApi";

function RayModel({mood,touch,lite}){
  const canvas=useRef(null);
  const pose=useRef(mood);
  const [ready,setReady]=useState(false);
  const [failed,fail]=useState(false);
  const pointer=useRef({x:0,y:0});
  useEffect(()=>{pose.current=mood;},[mood]);
  useEffect(()=>{
    if(failed) return;
    let cancelled=false,dispose;
    import("./rayScene").then(({mountRay})=>{
      if(cancelled) return;
      dispose=mountRay(canvas.current,pose,pointer.current,lite,()=>fail(true));
      if(dispose) setReady(true);
    }).catch(()=>{if(!cancelled) fail(true);});
    return ()=>{cancelled=true;dispose?.();};
  },[lite,failed]);
  return <div className="ray-model" onPointerMove={e=>{
    const rect=e.currentTarget.getBoundingClientRect();
    pointer.current.x=(e.clientX-rect.left)/rect.width-.5;
    pointer.current.y=(e.clientY-rect.top)/rect.height-.5;
  }} onPointerLeave={()=>{pointer.current.x=pointer.current.y=0;}}>
    {(!ready||failed) && <div className="ray-flat"><i>{({ANNOYED:">_ <",SLEEPY:"– · –",SURPRISED:"O o O",THINKING:"· · ·",HAPPY:"^ ‿ ^"})[mood]||"• ◡ •"}</i>◉</div>}
    <canvas hidden={failed} ref={canvas} aria-hidden="true"/>
    <button aria-label="Chào RAY" onClick={()=>touch("body")}/>
    <button aria-label="Chạm anten" onClick={()=>touch("antenna")}/>
    <button aria-label="Chạm loa" onClick={()=>touch("speaker")}/>
  </div>;
}

export default function RadioMascot({room,openRay,chatOpen,song,account,events,playing}){
  const {features}=useContext(RoomSocial);
  const ai=features?.mascotAI===true;
  const [pose,set]=useState(null);
  const [thinking,think]=useState(false);
  const [mode,choose]=useState(()=>{
    try {
      const saved=localStorage.getItem("lh-ray-mode");
      if(["full","lite","off"].includes(saved)) return saved;
    } catch { /* Storage can be disabled. */ }
    return navigator.hardwareConcurrency<=4?"lite":"full";
  });
  const [auto,toggle]=useState(false);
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
      if(d.combo) engine.respond("EXCITED",d.emoji+" Cả phòng cùng nhịp!",2);
      else if(d.action==="đã tham gia") engine.respond("SURPRISED","Có bạn mới kìa!",2);
      else if(d.emoji) engine.respond("HAPPY","",1,1400);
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
    events.addEventListener("ray-thinking",({detail})=>{if(detail.roomId===id) think(detail.active);},{signal});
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
  },[account,id,events]);
  useEffect(()=>{
    if(peak>=3 && peak>lastPeak.current) controller.current.respond("CELEBRATING",peak+" phiếu cho một bài rồi!",3);
    lastPeak.current=peak;
  },[peak]);
  useEffect(()=>{
    if(auto && song) controller.current.comment(opinion(song));
  },[auto,song]);
  const mood=thinking?"THINKING":pose?.emotion||(playing?"VIBING":sleep?"SLEEPY":"IDLE");
  return <section className="ray" data-mood={mood} data-mode={mode}>
    {mode!=="off" && <RayModel key={mode} mood={mood} touch={part=>controller.current.touch(part)} lite={mode==="lite"}/>}
    <div className="ray-talk">
      <strong><Radio size={14}/> RAY · {ai?"Local 2.0":"Bot cục bộ"}</strong>
      {mode!=="off" && <div aria-live="polite">{(!chatOpen && pose?.message)||"Gọi @RAY trong chat hoặc hỏi về bài này."}</div>}
      <div className="ray-actions">
        <button onClick={openRay}>Chat với RAY</button>
        <details><summary aria-label="Tùy chỉnh RAY"><Settings2 size={16}/></summary>
          <div>{[["full","3D"],["lite","3D nhẹ"],["off","Ẩn RAY"]].map(([v,label])=>
            <button key={v} aria-pressed={mode===v} onClick={e=>{choose(v);
              try {localStorage.setItem("lh-ray-mode",v);} catch { /* Session only. */ }
              e.currentTarget.closest("details").open=false;}}>{label}</button>)}
            <label><input type="checkbox" checked={auto} onChange={e=>toggle(e.target.checked)}/> Bình luận khi đổi bài</label>
          </div>
        </details>
      </div>
    </div>
  </section>;
}
