import {useEffect,useReducer,useRef,useState} from "react";
import {ChartNoAxesColumn,ChevronDown,X} from "lucide-react";
import {token} from "../contexts/playbackContract";
import {mergePoll,validPoll} from "../contexts/livePoll";
import {chatEvents} from "../services/roomChatApi";
import {partyRequest,partyError} from "../services/partyApi";

function CreatePoll({busy,submit,close}){
  const [question,setQuestion]=useState("");
  const [options,setOptions]=useState(["",""]);
  const [seconds,duration]=useState(30);
  const valid=validPoll(question,options,seconds);
  return <form className="rc-menu pv-create" onSubmit={e=>{
    e.preventDefault();
    if(valid) submit({question:question.trim(),options:options.map(s=>s.trim()),durationSeconds:seconds});
  }}>
    <strong>Bình chọn trực tiếp</strong>
    <input autoFocus required placeholder="Câu hỏi" maxLength={200} value={question} onChange={e=>setQuestion(e.target.value)}/>
    {options.map((label,i)=><label key={i}>{i+1}<input required placeholder={"Lựa chọn "+(i+1)} maxLength={80}
      value={label} onChange={e=>setOptions(options.map((v,j)=>i===j?e.target.value:v))}/></label>)}
    <div>
      {options.length<4 && <button type="button" onClick={()=>setOptions([...options,""])}>+ Thêm</button>}
      {options.length>2 && <button type="button" onClick={()=>setOptions(options.slice(0,-1))}>Bớt</button>}
    </div>
    <label>Thời gian · {seconds}s<input type="range" min="15" max="60" value={seconds} onChange={e=>duration(+e.target.value)}/></label>
    <div><button type="button" onClick={close}>Hủy</button>
      <button disabled={!valid||busy}>{busy?"Đang mở…":"Mở bình chọn"}</button></div>
  </form>;
}

export default function LivePoll({roomId,account,host,creating,close,report}){
  const [poll,merge]=useReducer(mergePoll,null);
  const [error,fail]=useState("");
  const [busy,lock]=useState(false);
  const [hidden,hide]=useState(null);
  const [remaining,tick]=useState(null);
  const scope=useRef(null);
  const retry=useRef(null);
  useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    let order=0,reading=false,queued=false;
    async function request(path,method,body){
      const serial=++order;
      const data=await partyRequest(roomId,path,signal,method,body);
      if(!signal.aborted && data?.roomId===roomId) merge({data,order:serial,now:performance.now()});
    }
    async function refresh(){
      if(signal.aborted) return;
      if(reading){queued=true;return;}
      reading=true;
      try {
        await request("/polls/current");
        if(!signal.aborted) fail("");
      } catch(e){
        if(!signal.aborted) fail(partyError(e));
      } finally {
        reading=false;
        if(queued){queued=false;void refresh();}
      }
    }
    scope.current={request,refresh,signal};
    chatEvents.addEventListener("poll",({detail})=>{
      if(detail.account===account && detail.payload?.roomId===roomId)
        merge({data:detail.payload,now:performance.now()});
    },{signal});
    window.addEventListener("listening-room",e=>{if(e.detail?.connection) void refresh();},{signal});
    document.addEventListener("visibilitychange",()=>{if(!document.hidden) void refresh();},{signal});
    queueMicrotask(refresh);
    return ()=>controller.abort();
  },[roomId,account]);

  const id=poll?.pollId, deadline=poll?.deadline, active=poll?.status==="OPEN";
  useEffect(()=>{
    report(active);
    return ()=>report(false);
  },[active,report]);
  const checked=useRef(null);
  useEffect(()=>{
    if(!active) return;
    let timer;
    function update(){
      const left=Math.max(0,deadline-performance.now());
      tick({id,seconds:Math.ceil(left/1000)});
      if(left>0) timer=setTimeout(update,Math.min(left+1,1000));
      else if(checked.current!==id){
        checked.current=id;
        void scope.current.refresh();
      }
    }
    timer=setTimeout(update,0);
    return ()=>clearTimeout(timer);
  },[id,deadline,active]);

  async function write(path,method,body){
    const s=scope.current;
    if(s.writing) return;
    s.writing=true;
    lock(true);fail("");
    try {
      await s.request(path,method,body);
      if(s.signal.aborted) return;
      if(method==="post"){retry.current=null;close();}
    } catch(e){
      if(s.signal.aborted) return;
      const code=e.response?.data?.code;
      if(code==="POLL_ENDED") {checked.current=id;tick({id,seconds:0});}
      if(code==="POLL_ID_CONFLICT") retry.current=null;
      if(["POLL_OPEN","POLL_BUSY","POLL_ENDED","POLL_NOT_FOUND"].includes(code)) await s.refresh();
      if(!s.signal.aborted) fail(partyError(e));
    } finally {
      s.writing=false;
      if(!s.signal.aborted) lock(false);
    }
  }
  function create(body){
    const key=JSON.stringify(body);
    if(retry.current?.key!==key) retry.current={key,clientId:token()};
    void write("/polls","post",{...body,clientId:retry.current.clientId});
  }
  const seconds=remaining && remaining.id===id?remaining.seconds:null;
  const ended=!active||seconds===0;
  const total=poll?.options.reduce((n,o)=>n+o.count,0);
  const expanded=hidden!==id;
  return <>
    {creating && host && !active && <CreatePoll {...{busy,close}} submit={create}/>}
    {creating && host && active && !busy && <div className="rc-menu pv-existing">Đã có bình chọn đang diễn ra.<button onClick={close}>Đóng</button></div>}
    {error && <button className={creating?"rc-menu pv-error pv-front":"pv-error"} role="alert" onClick={()=>scope.current.refresh()}>{error} · Tải lại</button>}
    {poll && <section className="pv-live">
      <button className="pv-toggle" aria-expanded={expanded} onClick={()=>hide(expanded?id:null)}>
        <ChartNoAxesColumn size={17}/><b>{poll.question}</b>
        <span>{ended?"Kết quả":seconds===null?"…":seconds+"s"}</span>
        {expanded?<X size={14}/>:<ChevronDown size={15}/>}
      </button>
      {expanded && <>
        {poll.options.map(option=>{
          const own=poll.myOptionId===option.id;
          const percent=total?Math.round(option.count*100/total):0;
          return <button className="pv-choice" key={option.id} disabled={busy||ended} aria-pressed={own}
            onClick={()=>{
              if(performance.now()>=deadline) return;
              void write("/polls/"+encodeURIComponent(id)+"/vote",own?"delete":"put",own?undefined:{optionId:option.id});
            }}>
            <i style={{width:percent+"%"}}/><span>{own?"✓ ":""}{option.label}</span><b>{option.count} · {percent}%</b>
          </button>;
        })}
        <small>{total} phiếu{!ended && poll.myOptionId?" · Nhấn lại để rút phiếu":""}</small>
      </>}
    </section>}
  </>;
}
