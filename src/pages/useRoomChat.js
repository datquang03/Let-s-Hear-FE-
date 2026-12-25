import {useDispatch} from "react-redux";
import {clearCurrentUser} from "../features/auth/authSlice";
import {askSavedRay,isRayQuestion,rayFailure} from "./rayEngine";
import {useCallback,useEffect,useReducer,useRef,useState} from "react";
import {chatEvents,forwardChat,roomChatApi} from "../services/roomChatApi";
import {roomConnected} from "../services/roomsApi";
import {token} from "../contexts/playbackContract";
import {chatReducer,initialChat,matchesSend,shouldNotifyRoomMessage} from "../contexts/chatMessages";

const explain = err => err.response?.data?.message || "Không thể kết nối. Vui lòng thử lại.";

export function useRoomChat(roomId,account,disconnect,dialog,rayOpen) {
  const [chat,dispatch] = useReducer(chatReducer,initialChat);
  const [writers,setWriters] = useState({});
  const [emojis,setEmojis] = useState([]);
  const [history,setHistory] = useState({loading:true});
  const [error,setError] = useState("");
  const [roomDraft,setRoomDraft]=useState("");
  const [rayDraft,setRayDraft]=useState("");
  const draft=rayOpen?rayDraft:roomDraft;
  const setDraft=rayOpen?setRayDraft:setRoomDraft;
  const [moment,setMoment]=useState(null);
  const [reply,setReply] = useState(null);
  const [blocked,setBlocked] = useState(false);
  const [sending,setSending] = useState(false);
  const dispatchAuth=useDispatch();
  const [asking,setAsking]=useState(0);
  const [rayError,setRayError]=useState(null);
  const saving=useRef(false);
  const scope = useRef(null);
  const pending = useRef(null);
  const lastTyping = useRef(0);

  const receive = useCallback((messages,live=false,oldestSequence)=>{
    if(messages.some(m=>matchesSend(m,account,pending.current?.body))) {
      if(pending.current.rayOpen) setRayDraft("");
      else {
        setRoomDraft("");
        setReply(null);
        setMoment(null);
      }
      pending.current=null;
      setBlocked(false);
      setError("");
    }
    dispatch({messages,live,oldestSequence,now:Date.now(),account,open:dialog.current?.open});
  },[account,dialog]);

  const expiry = chat.bubbles[0]?.expires;
  useEffect(()=>{
    if(!expiry) return;
    const timer=setTimeout(()=>dispatch({type:"expire",now:Date.now()}),Math.max(0,expiry-Date.now()+1));
    return ()=>clearTimeout(timer);
  },[expiry]);

  useEffect(()=>{
    const controller = new AbortController();
    const {signal}=controller;
    const api=roomChatApi(roomId,signal);
    let oldestLoaded, cursor, busy=false, refresh=false;
    const timers=new Map();
    function clearWriter(id) {
      clearTimeout(timers.get(id));
      if(!timers.delete(id)) return;
      setWriters(current=>{
        const next={...current};
        delete next[id];
        return next;
      });
    }
    function onEvent({type,detail}) {
      const {payload}=detail;
      if(detail.account!==account || payload?.roomId!==roomId) return;
      if(type==="chat") {
        const {message,action}=payload;
        if(action==="SEND") clearWriter(message.sender._id);
        receive([message],action==="SEND");
        if(action==="SEND" && shouldNotifyRoomMessage(message,account,dialog.current?.open))
          forwardChat("message-notification",account,{roomId,messageId:message._id});
      } else {
        const {userId,until}=payload;
        const remaining=until-Date.now();
        if(userId===account || !(remaining>0)) return;
        clearTimeout(timers.get(userId));
        timers.set(userId,setTimeout(()=>clearWriter(userId),remaining));
        setWriters(current=>({...current,[userId]:true}));
      }
    }
    async function load(older=false) {
      if(signal.aborted) return;
      if(busy) { if(!older) refresh=true; return; }
      busy=true;
      setHistory(prev=>({...prev,loading:true,error:""}));
      try {
        let before=older?cursor:undefined;
        let first, count=0;
        do {
          const {data,pagination,meta}=await api.history(before);
          if(signal.aborted) return;
          receive(data,false,meta.oldestSequence);
          setEmojis(meta.emojis);
          before=pagination.hasMore ? pagination.nextCursor : null;
          first=data[0]?.sequence;
          count++;
        } while(!older && before && first>oldestLoaded && count<7);
        oldestLoaded=first;
        cursor=before;
        setHistory({loading:false,more:!!cursor});
        return cursor;
      } catch(err) {
        if(signal.aborted) return;
        if(err.response?.status===404) {
          controller.abort();
          disconnect();
          return;
        }
        setHistory(prev=>({...prev,loading:false,error:explain(err),older}));
      } finally {
        busy=false;
        if(refresh) { refresh=false; void load(); }
      }
    }
    scope.current={api,load,signal};
    chatEvents.addEventListener("chat",onEvent,{signal});
    chatEvents.addEventListener("typing",onEvent,{signal});
    window.addEventListener("listening-room",({detail})=>{
      if(detail?.connection===false) timers.forEach((_,id)=>clearWriter(id));
      if(typeof detail?.connection==="boolean" && !document.hidden) void load();
    },{signal});
    document.addEventListener("visibilitychange",()=>{if(!document.hidden) void load();},{signal});
    const poll=setInterval(()=>{if(!roomConnected()&&!document.hidden) void load();},20000);
    queueMicrotask(()=>load());
    return ()=>{
      controller.abort();
      clearInterval(poll);
      timers.forEach(clearTimeout);
    };
  },[roomId,account,disconnect,receive,dialog]);

  function edit(text) {
    pending.current=null;
    setBlocked(false);
    setError("");
    setRayError(null);
    setDraft(text);
    if(text.trim() && Date.now()-lastTyping.current>=3000) {
      lastTyping.current=Date.now();
      scope.current.api.typing().catch(()=>{});
    }
  }
  function quote(id) {
    pending.current=null;
    setBlocked(false);
    setReply(id);
    setError("");
  }
  const [resetStatus,setResetStatus]=useState("");
  async function clearRayContext(){
    const {api,signal}=scope.current;
    if(signal.aborted || asking || saving.current || resetStatus==="pending") return;
    setResetStatus("pending");
    try {
      await api.clearRayContext();
      if(!signal.aborted) setResetStatus("done");
    } catch(err) {
      if(signal.aborted) return;
      if(err.response?.status===401) dispatchAuth(clearCurrentUser());
      setResetStatus("failed");
    }
  }
  async function askRay({api,signal},messageId,options) {
    setResetStatus("");
    setAsking(n=>n+1);
    setRayError(null);
    try {
      const result=await askSavedRay(api.askRay,roomId,messageId,options);
      if(signal.aborted) return;
      if(!result) {
        setRayError({messageId,notice:rayFailure(503,"RAY_UNEXPECTED_PAYLOAD"),local:true});
        return;
      }
      if(result.notice) setRayError({messageId,notice:result.notice,queueRejected:true});
      forwardChat("mascot",account,result.payload);
    } catch(err) {
      if(signal.aborted) return;
      const status=err.response?.status;
      if(status===401) return dispatchAuth(clearCurrentUser());
      if(status===404) window.dispatchEvent(new CustomEvent("listening-room"));
      const timeout=!err.response && ["ECONNABORTED","ETIMEDOUT"].includes(err.code);
      const code=err.response?.data?.code;
      const notice=timeout?rayFailure(503,"RAY_TIMEOUT"):rayFailure(status,code);
      setRayError({messageId,notice,local:(!status || status>=500) && code!=="RAY_TRACK_CHANGED"});
    } finally {
      if(!signal.aborted) setAsking(n=>n-1);
    }
  }

  async function send(poll,approvedDraft,outgoing=draft,options,mentions) {
    if(saving.current || scope.current?.signal.aborted) return;
    const text=poll||outgoing.trim();
    if(poll && text!==draft) {pending.current=null;setDraft(text);setReply(null);setMoment(null);}
    if(!text || sending || pending.current?.attempts>=3) return;
    const request=pending.current?.rayOpen===rayOpen && pending.current.body.text===text ? pending.current : {rayOpen,body:{text,clientId:token(),...(mentions?.length?{mentions}:{}),...(!rayOpen&&!poll&&moment?{moment}:{}),...(!rayOpen&&!poll&&reply?{replyTo:reply}:{})},attempts:0};
    pending.current=request;
    request.attempts++;
    saving.current=true;
    setSending(true);
    setError("");
    const {api,signal}=scope.current;
    try {
      const {data}=await api.send(request.body);
      if(!signal.aborted) {
        receive([data],true);
        if(!poll && isRayQuestion(text) && typeof data?.text==="string" && isRayQuestion(data.text)) {
          if(approvedDraft===outgoing && request.body.text===text && data?._id) {
            void askRay(scope.current,data._id,options);
          } else if(approvedDraft===undefined) {
            forwardChat("ray-sent",account,{roomId,message:data,action:"SEND"});
          }
        }
      }
    } catch(err) {
      if(signal.aborted || pending.current!==request) return;

      if(err.response?.data?.code?.startsWith("MOMENT_")){
        setError(explain(err)+" · Bỏ mốc để gửi văn bản hoặc chọn lại mốc.");
        setBlocked(true);
        return;
      }
      setBlocked(request.attempts>=3);
      setError(request.attempts>=3 ? "Đã thử 3 lần. Kiểm tra lịch sử trước khi sửa và gửi lại." : explain(err));
    } finally {
      saving.current=false;
      if(!signal.aborted) setSending(false);
    }
  }
  async function change(id,emoji) {
    const {api,signal}=scope.current;
    setError("");
    try {
      const {data}=await (emoji===undefined?api.remove(id):api.react(id,emoji));
      if(!signal.aborted) receive([data]);
    } catch(err) {
      if(!signal.aborted) setError(explain(err));
    }
  }
  const load=useCallback(older=>scope.current.load(older),[]);
  return {...chat,clearRayContext,resetStatus,asking,rayError,writers:Object.keys(writers),history,emojis,error,draft,reply:rayOpen?null:reply,sending,blocked,
    moment:rayOpen?null:moment,attach:value=>{pending.current=null;setBlocked(false);setError("");setMoment(value);},
    edit,quote,send,change,read:()=>dispatch({type:"open"}),load};
}
