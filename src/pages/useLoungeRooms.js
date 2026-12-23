import {useCallback,useEffect,useRef,useState} from "react";
import {toast} from "sonner";
import {roomConnected,roomsApi} from "../services/roomsApi";

// The membership index omits the queue, version and members. Hydrate only visible cards.
export function useLoungeRooms(account) {
  const [rooms,setRooms]=useState(null);
  const [error,setError]=useState(false);
  const [limit,setLimit]=useState(4);
  const [pending,setPending]=useState("");
  const session=useRef(null);
  useEffect(()=>{
    if(!account) return;
    const controller=new AbortController();
    const {signal}=controller;
    const cards=new Map();
    const queue=new Set();
    const fetching=new Set();
    const dirty=new Set();
    const timers=new Map();
    let visible=4,loading=false,again=false,expiry,refreshTimer,writing=false;

    function publish(){
      if(signal.aborted) return;
      setRooms([...cards.values()]);
      clearTimeout(expiry);
      const now=Date.now();
      const due=[...cards.values()].map(r=>Date.parse(r.expires)-(r.offset||0)).filter(Number.isFinite);
      if(due.length) expiry=setTimeout(()=>{
        for(const room of cards.values()) {
          if(Date.parse(room.expires)-(room.offset||0)<=Date.now()) remove(room._id,"Phòng đã hết hạn");
        }
      },Math.max(0,Math.min(...due)-now+50));
    }
    function remove(id,text) {
      if(signal.aborted || !cards.delete(id)) return;
      queue.delete(id);
      clearTimeout(timers.get(id));
      if(text) toast.info(text+" · "+id.slice(-6));
      publish();
      hydrate();
    }
    async function fetchCard(id) {
      fetching.add(id);
      const before=cards.get(id);
      try {
        const {data}=await roomsApi(id,"",null,signal);
        if(signal.aborted || cards.get(id)!==before) return;
        cards.set(id,{...data,offset:data.serverTime-Date.now()});
        publish();
      } catch(err) {
        if(signal.aborted || !cards.has(id)) return;
        if([403,404].includes(err.response?.status)) remove(id,"Phòng không còn khả dụng");
        else {
          cards.set(id,{...before,failed:true});
          publish();
        }
      } finally {
        fetching.delete(id);
        if(dirty.delete(id) && cards.has(id)) queue.add(id);
        drain();
      }
    }
    function drain(){
      if(signal.aborted) return;
      for(const id of queue) {
        if(fetching.size>=3) break;
        queue.delete(id);
        if(cards.has(id) && !fetching.has(id)) void fetchCard(id);
      }
    }
    function hydrate(force=false) {
      for(const item of [...cards.values()].slice(0,visible)) {
        if((force || !item.members && !item.failed) && !fetching.has(item._id)) queue.add(item._id);
      }
      drain();
    }
    async function refresh(){
      if(signal.aborted) return;
      if(loading) {again=true;return;}
      loading=true;
      try {
        const {data}=await roomsApi("","",null,signal);
        if(signal.aborted) return;
        const previous=new Map(cards);
        cards.clear();
        for(const item of data) {
          const old=previous.get(item._id);
          cards.set(item._id,old?.members?old:item);
        }
        setError(false);
        publish();
        hydrate(true);
      } catch {
        if(!signal.aborted) setError(true);
      } finally {
        loading=false;
        if(again) {again=false;void refresh();}
      }
    }
    function schedule(){
      clearTimeout(refreshTimer);
      refreshTimer=setTimeout(refresh,350);
    }
    function changed({detail}) {
      const {roomId:id,action,version,connection}=detail;
      if(action==="REACTION") return;
      if(connection===true) return schedule();
      if(!id) return;
      if(action==="CLOSE") {
        if(loading) again=true;
        return remove(id,"Phòng đã đóng");
      }
      if(!cards.has(id)) {
        if(action==="JOIN" || loading) schedule();
        return;
      }
      if(![...cards.keys()].slice(0,visible).includes(id)) {
        if(["LEAVE","KICK"].includes(action)) schedule();
        return;
      }
      if(version<=cards.get(id).version) return;
      clearTimeout(timers.get(id));
      timers.set(id,setTimeout(()=>{
        if(fetching.has(id)) dirty.add(id);
        else {queue.add(id);drain();}
      },260));
    }
    async function command(room,action){
      if(writing || !["LEAVE","CLOSE"].includes(action)) return false;
      writing=true;
      setPending(room._id);
      try {
        await roomsApi(room._id,"/commands",{action,version:room.version},signal);
        remove(room._id);
        return true;
      } catch(err) {
        if(signal.aborted) return false;
        if(err.response?.status===404) remove(room._id,"Phòng không còn khả dụng");
        else {
          toast.error(err.response?.data?.message||"Chưa thể cập nhật phòng. Vui lòng thử lại.");
          queue.add(room._id);
          drain();
        }
        return false;
      } finally {
        writing=false;
        if(!signal.aborted) setPending("");
      }
    }
    session.current={refresh,command,more(){
      visible+=4;
      setLimit(visible);
      hydrate();
    },retry(id){queue.add(id);drain();}};
    window.addEventListener("listening-room",changed,{signal});
    document.addEventListener("visibilitychange",()=>{if(!document.hidden) schedule();},{signal});
    const poll=setInterval(()=>{if(!document.hidden && !roomConnected()) schedule();},60000);
    queueMicrotask(refresh);
    return ()=>{
      controller.abort();
      clearInterval(poll);
      clearTimeout(refreshTimer);
      clearTimeout(expiry);
      timers.forEach(clearTimeout);
    };
  },[account]);
  const retry=useCallback(id=>session.current.retry(id),[]);
  return {rooms,error,pending,limit,more:()=>session.current.more(),refresh:()=>session.current.refresh(),
    retry,command:(room,action)=>session.current.command(room,action)};
}
