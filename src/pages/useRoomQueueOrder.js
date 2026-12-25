import {useState,useEffect,useLayoutEffect,useRef} from "react";
import {toast} from "sonner";
import {moveQueueItem} from "./queueOrder";

const queueIds=queue=>queue.map(item=>String(item._id));

export default function useRoomQueueOrder(queue,busy,command){
  const [expanded,expand]=useState(null);
  const dragged=useRef(false);
  function toggle(id,keyboard){
    if(keyboard || !dragged.current) expand(prev=>prev===id?null:id);
    dragged.current=false;
  }
  const latest=useRef({queue,busy,command});
  useLayoutEffect(()=>{latest.current={queue,busy,command};},[queue,busy,command]);
  const cleanup=useRef(null);
  useEffect(()=>()=>cleanup.current?.(),[]);

  function submit(movingId,targetId,after){
    const current=latest.current;
    if(current.busy) return;
    const ordered=moveQueueItem(current.queue,movingId,targetId,after);
    if(ordered) void current.command("REORDER",{itemIds:ordered.slice(1).map(item=>item._id)});
  }

  function onKeyDown(event,index){
    if(event.key!=="ArrowUp" && event.key!=="ArrowDown") return;
    event.preventDefault();
    const current=latest.current;
    if(current.busy) return;
    const direction=event.key==="ArrowUp"?-1:1;
    const target=current.queue[index+direction];
    const moving=current.queue[index];
    if(target && moving) submit(moving._id,target._id,direction>0);
  }

  function onPointerDown(event,movingId){
    if(event.button!==0 || !event.isPrimary || latest.current.busy) return;
    cleanup.current?.();
    const handle=event.currentTarget;
    const row=handle.closest(".lr-row");
    const list=handle.closest(".lr-list");
    const initial=latest.current.queue;
    if(!row || !list || !initial.slice(1).some(item=>String(item._id)===String(movingId))) return;
    event.preventDefault();
    dragged.current=false;
    const startX=event.clientX,startY=event.clientY;
    const pointerId=event.pointerId;
    const startIds=queueIds(initial);
    let ordered=null;
    handle.setPointerCapture(pointerId);
    row.dataset.dragging="true";

    function clearMarker(){
      list.querySelectorAll("[data-drop]").forEach(node=>delete node.dataset.drop);
    }
    function clean(){
      handle.removeEventListener("pointermove",move);
      handle.removeEventListener("pointerup",finish);
      handle.removeEventListener("pointercancel",cancel);
      handle.removeEventListener("lostpointercapture",cancel);
      window.removeEventListener("blur",cancel);
      document.removeEventListener("keydown",escape);
      clearMarker();
      row.removeAttribute("data-dragging");
      if(handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
      if(cleanup.current===clean) cleanup.current=null;
    }
    function cancel(){
      clean();
      ordered=null;
    }
    function escape(event){
      if(event.key==="Escape"){event.preventDefault();cancel();}
    }
    function move(event){
      if(event.pointerId!==pointerId) return;
      if(!dragged.current && Math.hypot(event.clientX-startX,event.clientY-startY)<6) return;
      dragged.current=true;
      expand(null);
      const target=document.elementFromPoint(event.clientX,event.clientY)?.closest("[data-queue-item-id]");
      clearMarker();
      ordered=null;
      if(target && list.contains(target)){
        const targetId=target.dataset.queueItemId;
        const rect=target.getBoundingClientRect();
        const after=targetId!==String(latest.current.queue[0]?._id) && event.clientY>rect.top+rect.height/2;
        ordered=moveQueueItem(latest.current.queue,movingId,targetId,after);
        if(ordered) target.dataset.drop=targetId===String(latest.current.queue[0]?._id)?"after":after?"after":"before";
      }
      const bounds=list.getBoundingClientRect();
      if(event.clientY<bounds.top+36) list.scrollTop-=12;
      else if(event.clientY>bounds.bottom-36) list.scrollTop+=12;
    }
    function finish(event){
      if(event.pointerId!==pointerId) return;
      move(event);
      const result=ordered;
      const current=latest.current;
      const unchanged=queueIds(current.queue).every((id,index)=>id===startIds[index]) &&
        startIds.length===current.queue.length;
      clean();
      if(!result) return;
      if(!unchanged){toast.info("Hàng đợi vừa thay đổi. Hãy kéo bài lại.");return;}
      if(!current.busy) void current.command("REORDER",{itemIds:result.slice(1).map(item=>item._id)});
    }
    cleanup.current=clean;
    handle.addEventListener("pointermove",move);
    handle.addEventListener("pointerup",finish);
    handle.addEventListener("pointercancel",cancel);
    handle.addEventListener("lostpointercapture",cancel);
    window.addEventListener("blur",cancel);
    document.addEventListener("keydown",escape);
  }

  return {onKeyDown,onPointerDown,expanded,toggle,submit};
}
