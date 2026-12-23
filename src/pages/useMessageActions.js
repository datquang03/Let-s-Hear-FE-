import {useEffect,useRef,useState} from "react";
export function useMessageActions(panel) {
  const [active,setActive]=useState(null);
  const hold=useRef(null);
  const hide=useRef(null);
  const start=useRef(null);
  function cancel() { clearTimeout(hold.current); }
  function stay() { clearTimeout(hide.current); }
  function dismiss() {
    cancel();
    stay();
    setActive(null);
  }
  function leave() {
    stay();
    hide.current=setTimeout(()=>setActive(null),240);
  }
  function show(node,keyboard=false) {
    if(!node) return;
    stay();
    setActive({node,id:node.closest("article").dataset.id,keyboard});
  }
  useEffect(()=>{
    function outside(e) {
      if(!panel.current?.querySelector(".rc-tools")?.contains(e.target)) {cancel();stay();setActive(null);}
    }
    document.addEventListener("pointerdown",outside,true);
    return ()=>{
      document.removeEventListener("pointerdown",outside,true);
      cancel();
      stay();
    };
  },[panel]);
  const bubble=e=>e.target.closest(".rc-message");
  return {active,dismiss,stay,leave,handlers:{
    onPointerOver:e=>{
      if(e.pointerType==="mouse" && !bubble(e)?.contains(e.relatedTarget)) show(bubble(e));
    },
    onPointerOut:e=>{
      if(e.pointerType==="mouse" && bubble(e) && !bubble(e).contains(e.relatedTarget)) leave();
    },
    onFocus:e=>{if(e.target.matches(".rc-message:focus-visible")) show(e.target,true);},
    onPointerDown:e=>{
      const node=bubble(e);
      if(!node || e.pointerType==="mouse") return;
      start.current={x:e.clientX,y:e.clientY};
      hold.current=setTimeout(()=>show(node),460);
    },
    onPointerMove:e=>{
      const p=start.current;
      if(p && Math.hypot(e.clientX-p.x,e.clientY-p.y)>9) cancel();
    },
    onPointerUp:cancel,onPointerCancel:cancel,
    onContextMenu:e=>{if(bubble(e)) {e.preventDefault();show(bubble(e));}}
  }};
}
