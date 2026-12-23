import api from "../services/api";
import {RoomSocial} from "../contexts/roomSocial";
import {useContext,useEffect,useRef,useState} from "react";
import {Radio,Settings2} from "lucide-react";
import {opinion,rayController,validRay} from "./rayEngine";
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

export default function RadioMascot({room,song,account,events,playing}){
  const {features}=useContext(RoomSocial);
  const ai=features?.mascotAI===true;
  const [pose,set]=useState(null);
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
    let lastEvent;
    const controllerAbort=new AbortController();
    const {signal}=controllerAbort;
    let lastAsk=-Infinity;
    function answer(text,bot="Bot cục bộ",duration=6000){
      events.dispatchEvent(new CustomEvent("ray-answer",{detail:{id,text,bot,duration}}));
    }
    function broadcast(data){
      if(signal.aborted || data?.roomId!==id || !validRay(data) || seen.has(data.eventId)) return;
      seen.add(data.eventId);
      if(seen.size>200) seen.delete(seen.values().next().value);
      lastEvent=data.eventId;
      const text=(data.reaction||"")+" "+data.message;
      engine.respond(data.animation==="talk"?"TALKING":data.emotion,text,4,data.displayDurationMs);
      answer(text,"AI",data.displayDurationMs);
    }
    function chat({type,detail:{account:user,payload}}){
      if(account!==user || payload?.roomId!==id || payload.action!=="SEND") return;
      if(ai && type!=="ray-sent") return;
      const m=payload.message;
      if(!/^@ray(?:\s|$)/i.test(m.text)||seen.has(m._id)) return;
      seen.add(m._id);
      if(seen.size>200) seen.delete(seen.values().next().value);
      const fallback=()=>{
        if(signal.aborted) return;
        const text=opinion(songRef.current,m.text);
        engine.ask(text);
        answer(text);
      };
      if(!ai || !payload.consent || performance.now()-lastAsk<10000 || m.sender?._id!==account) return fallback();
      const previous=lastEvent;
      lastAsk=performance.now();
      engine.respond("THINKING","Để tui nghĩ…",4,8000);
      api.post("/rooms/"+id+"/mascot/ask",{messageId:m._id,consent:true},{signal,timeout:8000})
        .then(({data:{data}})=>{if(validRay(data)&&data.roomId===id) broadcast(data);else fallback();})
        .catch(()=>{if(lastEvent===previous) fallback();});
    }
    events.addEventListener("activity",react);
    events.addEventListener("confirmed",react);
    chatEvents.addEventListener("chat",chat,{signal});
    chatEvents.addEventListener("ray-sent",chat,{signal});
    if(ai) chatEvents.addEventListener("mascot",({detail})=>{
      if(detail.account===account) broadcast(detail.payload);
    },{signal});
    return ()=>{
      clearTimeout(timer);engine.dispose();
      events.removeEventListener("activity",react);
      events.removeEventListener("confirmed",react);
      controllerAbort.abort();
    };
  },[account,id,events,ai]);
  useEffect(()=>{
    if(peak>=3 && peak>lastPeak.current) controller.current.respond("CELEBRATING",peak+" phiếu cho một bài rồi!",3);
    lastPeak.current=peak;
  },[peak]);
  useEffect(()=>{
    if(auto && song) controller.current.comment(opinion(song));
  },[auto,song]);
  const mood=pose?.emotion||(playing?"VIBING":sleep?"SLEEPY":"IDLE");
  return <section className="ray" data-mood={mood} data-mode={mode}>
    {mode!=="off" && <RayModel key={mode} mood={mood} touch={part=>controller.current.touch(part)} lite={mode==="lite"}/>}
    <div className="ray-talk">
      <strong><Radio size={14}/> RAY · {ai?"AI":"Bot cục bộ"}</strong>
      {mode!=="off" && <div aria-live="polite">{pose?.message||"Gọi @RAY trong chat hoặc hỏi về bài này."}</div>}
      <div className="ray-actions">
        {mode!=="off" && <button onClick={()=>controller.current.ask(opinion(song))}>Hỏi RAY</button>}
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
