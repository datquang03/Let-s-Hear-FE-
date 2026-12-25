import {remember} from "../services/recapHistory";
import {useEffect,useMemo,useRef,useState} from "react";
import {toast} from "sonner";
import api from "../services/api";
import {apiBaseUrl} from "../config/apiBaseUrl";
import {chatEvents} from "../services/roomChatApi";
import {token} from "./playbackContract";
import {latestPresence,RoomSocial} from "./roomSocial";

function usePresence(room,state){
  const [features,setFeatures]=useState(null);
  const [members,setMembers]=useState({});
  const pulse=useRef(null);
  const id=room?._id, account=room?.account;

  useEffect(()=>{
    if(!id) return;
    queueMicrotask(()=>{if(!signal.aborted){setMembers({});setFeatures(null);}});
    const base="/rooms/"+id;
    const controller=new AbortController();
    const {signal}=controller;
    const tabId=token();
    let suspended=false;
    let active=false, busy=false, pending=false, latest, expiry, interval, retry, blocked=0;
    function stop(){
      active=false;
      clearTimeout(expiry);
      clearTimeout(retry);
      clearInterval(interval);
    }
    function accept(data){
      if(!active || data?.roomId!==id || !latestPresence(latest,data)) return;
      latest=data;
      const offset=data.serverTime-Date.now();
      clearTimeout(expiry);
      function render(){
        const now=Date.now()+offset;
        const statuses={};
        let due=Infinity;
        for(const member of data.members){
          const end=Date.parse(member.expiresAt);
          if(end>now) {statuses[member.userId]=member.state;due=Math.min(due,end);}
        }
        setMembers({id,account,statuses});
        if(Number.isFinite(due)) expiry=setTimeout(()=>{
          render();
          void sync("get");
        },due-now+1);
      }
      render();
    }
    let current;
    async function sync(method="put"){
      if(!active || suspended || Date.now()<blocked) return;
      if(busy) {if(method==="put") pending=true;return;}
      busy=true;
      try {
        const res=await api.request({url:base+"/presence",method,signal,timeout:8000,
          data:method==="put"?{tabId,state:current}:undefined});
        accept(res.data.data);
      } catch(err) {
        if(!active) return;
        const code=err.response?.data?.code;
        if(code==="PRESENCE_DISABLED" || [401,403,404].includes(err.response?.status)) {
          stop();setMembers({});
        } else if(code==="PRESENCE_BUSY") {
          clearTimeout(retry);
          retry=setTimeout(()=>sync(),500+Math.random()*900);
        } else if(err.response?.status===429) blocked=Date.now()+60000;
      } finally {
        busy=false;
        if(pending) {pending=false;void sync();}
      }
    }
    pulse.current=value=>{current=value;void sync();};
    function leave(){
      if(active) fetch(apiBaseUrl+base+"/presence",{method:"DELETE",credentials:"include",keepalive:true,
        headers:{"Content-Type":"application/json"},body:JSON.stringify({tabId})}).catch(()=>{});
    }
    chatEvents.addEventListener("presence",({detail})=>{
      if(detail.account===account) accept(detail.payload);
    },{signal});
    window.addEventListener("listening-room",e=>{if(e.detail?.connection) void sync();},{signal});
    window.addEventListener("pagehide",()=>{suspended=true;leave();},{signal});
    window.addEventListener("pageshow",()=>{suspended=false;void sync();},{signal});
    api.get(base+"/features",{signal,timeout:8000}).then(({data:{data}})=>{
      if(signal.aborted) return;
      const mascotAI=data?.mascotAI===true && ["ray-local-v2","ray-local-v4"].includes(data?.mascotEngine);
      if(data?.version!==4) {
        // RAY is negotiated independently of the presence protocol.
        setFeatures({id,account,data:{mascotAI,mascotEngine:data?.mascotEngine}});
        return;
      }
      setFeatures({id,account,data:{...data,mascotAI}});
      if(!data.presence) return;
      active=true;
      void sync();
      interval=setInterval(()=>sync(),data.heartbeatMs||20000);
    }).catch(()=>{ /* Older servers continue with V3. */ });
    return ()=>{controller.abort();leave();stop();pulse.current=null;};
  },[id,account]);
  useEffect(()=>{pulse.current?.(state);},[id,account,state]);
  return {features:features?.id===id && features?.account===account?features?.data:null,members:members.id===id && members.account===account?members.statuses||{}:{}};
}

function createStats(id,account){
  let start=0,reactions=0,server=false;
  return {id,account,markServer(){server=true;},get server(){return server;},tracks:new Set(),people:new Set(),
    begin(){start=Date.now();},count(){reactions++;},
    get start(){return start;},get reactions(){return reactions;}
  };
}

export default function RoomSocialProvider({room,state,events,children}){
  const social=usePresence(room,state);
  const id=room?._id, account=room?.account;
  const stats=useMemo(()=>createStats(id,account),[id,account]);
  useEffect(()=>{
    if(social.features?.recap) {
      stats.markServer();
      remember(account,id,(Date.parse(room?.expires)||Date.now())+86400000);
    }
  },[social.features,id,stats,account,room?.expires]);
  useEffect(()=>{
    if(!room) return;
    room.members.forEach(id=>stats.people.add(id));
    if(state==="playing" && room.queue[0]) stats.tracks.add(room.queue[0]._id);
  },[room,state,stats]);
  useEffect(()=>{
    if(!id) return;
    stats.begin();
    function count({detail}){
      if(detail.roomId===id && detail.confirmed) stats.count();
    }
    events.addEventListener("confirmed",count);
    return ()=>{
      events.removeEventListener("confirmed",count);
      if(!stats.server && Date.now()-stats.start>3000) toast("Tổng kết phiên trên thiết bị này",{
        description:stats.tracks.size+" lượt bài · "+stats.people.size+" thành viên · "+stats.reactions+" cảm xúc trực tiếp",duration:7000});
    };
  },[stats,events,id]);
  return <RoomSocial.Provider value={{...social,stats}}>{children}</RoomSocial.Provider>;
}
