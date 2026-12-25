import { memo, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { appendActivity, lifetime, maxEmoji, maxSparks, reactions } from "../contexts/partyEvents";

function LiveReactionLayer({ events, roomId }) {
  const layer = useRef(null);
  useEffect(() => {
    const root = layer.current;
    const timers = new Set();
    let sparks = 0;
    function launch({ detail }) {
      if (detail.roomId !== roomId || !detail.emoji || document.hidden || timers.size >= maxEmoji) return;
      const spec = reactions.find(([emoji]) => emoji === detail.emoji);
      if (!spec) return;
      const [emoji,name,color,spark] = spec;
      const node = document.createElement("span");
      node.dataset.event = detail.id;
      node.dataset.effect = name;
      node.textContent = emoji;
      const button=root.parentElement.querySelectorAll("button")[reactions.indexOf(spec)];
      node.style.left = detail.origin!=null ? detail.origin+"px" : (button.offsetLeft+button.offsetWidth/2)+"px";
      const drift = Math.random()*86-43;
      const height = name==="Fire" ? 186 : 125 + Math.random()*48;
      const vars = {
        "--rx-color":color, "--drift":drift+"px", "--lift":-height+"px",
        "--twist":(Math.random()*36-18)+"deg", "--size":.89+Math.random()*.35
      };
      for (const [key,value] of Object.entries(vars)) node.style.setProperty(key,value);
      const count = sparks+3 <= maxSparks && !root.closest("[data-reduce=true]") && !matchMedia("(prefers-reduced-motion: reduce)").matches ? 3 : 0;
      for (let i=0;i<count;i++) {
        const particle = document.createElement("i");
        particle.textContent = spark;
        particle.style.setProperty("--angle", (i*120+Math.random()*60)+"deg");
        node.appendChild(particle);
      }
      sparks += count;
      root.appendChild(node);
      const timer = setTimeout(()=>{
        node.remove();
        sparks -= count;
        timers.delete(timer);
      },lifetime);
      timers.add(timer);
    }
    events.addEventListener("activity",launch);
    return () => {
      events.removeEventListener("activity",launch);
      timers.forEach(clearTimeout);
      root.replaceChildren();
    };
  },[events,roomId]);
  return <div className="lr-bubbles" ref={layer} aria-hidden="true"/>;
}

export const MemberBubble = memo(function MemberBubble({events,roomId,user}) {
  const [latest,set] = useState(null);
  useEffect(()=>{
    let timer;
    function show({detail}) {
      if (detail.roomId!==roomId || detail.user!==user || !detail.emoji) return;
      clearTimeout(timer);
      set(detail);
      timer = setTimeout(()=>set(null),lifetime);
    }
    events.addEventListener("activity",show);
    return ()=>{ clearTimeout(timer); events.removeEventListener("activity",show); };
  },[events,roomId,user]);
  return latest && <i aria-hidden="true" className="lr-member-emoji" key={latest.id}>{latest.emoji}</i>;
});

export function Activity({events,roomId,names}) {
  const [list,set] = useState([]);
  useEffect(()=>{
    function update({detail}) {
      if (detail.roomId !== roomId) return;
      const event = { ...detail, name:names[detail.user]?.username };
      set(old=>appendActivity(old,event));
    }
    events.addEventListener("activity",update);
    return ()=>events.removeEventListener("activity",update);
  },[events,roomId,names]);
  return <details className="lr-activity" open>
    <summary>Hoạt động</summary>
    {!list.length && <p>Hoạt động mới trong phòng sẽ hiện ở đây.</p>}
    {list.map(item=><p key={item.id}>
      {item.user && <b>{item.name || names[item.user]?.username || item.user.slice(-6)} </b>}
      {item.action || <>đã gửi {item.emoji}{item.count && " ×"+item.count}</>}
    </p>)}
  </details>;
}

export default function ReactionDock({ listening }) {
  const reduced = useReducedMotion();
  return <div className="lr-dock" role="group" aria-label="Thả cảm xúc">
    <LiveReactionLayer events={listening.events} roomId={listening.room._id}/>
    {reactions.map(([emoji,name,color])=><motion.button key={name} aria-label={name} data-label={name}
      style={{"--rx-color":color}} whileHover={reduced ? undefined : {scale:1.1,y:-3}}
      whileTap={reduced ? undefined : {scale:.88,y:0}} transition={{type:"spring", stiffness:420, damping:22}}
      onClick={e=>{
        const rect=e.currentTarget.parentElement.getBoundingClientRect();
        listening.react(emoji,e.detail?e.clientX-rect.left:undefined);
      }}>{emoji}</motion.button>)}
  </div>;
}
