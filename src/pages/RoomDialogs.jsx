import { useEffect, useRef, useState } from "react";
import { Check, Copy, Plus, RefreshCw, Search, X } from "lucide-react";
import { toast } from "sonner";
import { searchApi, validTerm } from "../services/searchApi";
import { getMediaUrl } from "../utils/mediaUrl";

function Picker({ listening }) {
  const [text,set] = useState("");
  const [result,show] = useState(null);
  const [added,mark] = useState([]);
  const q = text.trim();
  useEffect(() => {
    if (!validTerm(q)) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { data } = await searchApi.find(q,false,controller.signal);
        if (!controller.signal.aborted) show({ q, songs:data.songs });
      } catch { if (!controller.signal.aborted) show({q,error:true}); }
    },300);
    return () => { controller.abort(); clearTimeout(timer); };
  },[q]);
  async function add(songId) {
    if (await listening.command("ADD",{songId})) {
      mark(ids=>[...ids,songId]);
      toast.success("Đã thêm bài vào phòng");
    }
  }
  return <>
    <label className="lr-search"><Search size={18}/><input type="search" autoFocus aria-label="Tìm bài" placeholder="Tìm bài hát, nghệ sĩ hoặc album…" value={text} maxLength={80} onChange={e=>set(e.target.value)}/></label>
    {!validTerm(q) ? <p>Chọn một bài để mọi người cùng nghe.</p> :
      result?.q!==q ? <div role="status" aria-label="Đang tìm bài" className="lr-skeleton"/> :
      result.error ? <p role="alert">Không thể tìm bài. Hãy thử lại.</p> :
      !result.songs.length ? <p>Không tìm thấy bài hát.</p> : result.songs.map(t=>{
        const done = added.includes(t._id);
        return <div className="lr-row" key={t._id}>
          {t.coverImage && <img alt="" loading="lazy" src={getMediaUrl(t.coverImage)}/>}
          <div><b>{t.title}</b><small>{t.artist}</small></div>
          <button disabled={done || listening.busy} onClick={()=>add(t._id)}>{done?<><Check size={15}/>Đã thêm</>:<><Plus size={15}/>Thêm</>}</button>
        </div>;
      })}
  </>;
}

const prompts = {
  CLOSE:["Đóng phòng","Tất cả thành viên sẽ ngừng nghe và lời mời sẽ hết hiệu lực."],
  LEAVE:["Rời phòng","Bạn sẽ cần lời mời mới để tham gia lại. Nếu bạn là người cuối cùng, phòng sẽ đóng."],
  ROTATE_INVITE:["Đổi mã mời","Mọi lời mời trước đây sẽ hết hiệu lực."],
  KICK:["Mời ra khỏi phòng","Thành viên sẽ mất quyền truy cập và mã mời sẽ thay đổi."],
  TRANSFER:["Trao quyền chủ phòng","Bạn sẽ trở thành thành viên và mã mời sẽ thay đổi."],
  settings:["Cài đặt phòng"],invite:["Mời bạn bè"],picker:["Thêm bài hát"]
};

export default function RoomDialogs({ modal,open,listening,names }) {
  const {room,host,command,busy,disconnect} = listening;
  const {type,userId} = modal;
  const [title,explain] = prompts[type];
  const [copied,setCopied] = useState("");
  const ref = useRef(null);
  const code = host && room.invite ? room._id+" "+room.invite : "";
  useEffect(()=>{
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector("input[type=search]")?.focus();
    return ()=>dialog.close();
  },[]);
  async function copy() {
    try { await navigator.clipboard.writeText(code); setCopied(code); }
    catch { toast.error("Trình duyệt chặn sao chép. Hãy chọn mã và sao chép thủ công."); }
  }
  async function confirm() {
    if (await command(type,userId ? { userId } : {})) open(type==="ROTATE_INVITE"?{type:"invite"}:null);
  }
  return <dialog ref={ref} className="lr-dialog" data-lenis-prevent aria-label={title}
    onCancel={e=>{e.preventDefault();open(null);}} onClick={e=>{if(e.target===ref.current)open(null);}}>
    <div><header><h2>{title}</h2><button onClick={()=>open(null)} aria-label="Đóng"><X size={19}/></button></header>
    {type==="picker" ? <Picker listening={listening}/> : type==="settings" ? <div className="lr-menu">
      {code && <><button onClick={()=>open({type:"invite"})}>Sao chép lời mời</button>
        <button onClick={()=>open({type:"ROTATE_INVITE"})}>Đổi mã mời</button></>}
      <button disabled={busy} onClick={disconnect}>Về nghe riêng</button>
      <small>Bạn vẫn là thành viên và có thể quay lại phòng.</small>
      <button className="lr-danger" onClick={()=>open({type:"LEAVE"})}>Rời phòng</button>
      {host && <button className="lr-danger" onClick={()=>open({type:"CLOSE"})}>Đóng phòng</button>}
    </div> : type==="invite" && code ? <>
      <p>Phòng · {room._id.slice(-6)} · {room.members.length}/20 người</p>
      <input className="lr-code" readOnly value={code} onFocus={e=>e.target.select()} aria-label="Lời mời riêng"/>
      <p>Chỉ gửi mã này cho những người bạn muốn mời.</p>
      <button className="lr-primary" onClick={copy}><Copy size={16}/>{copied===code?"Đã sao chép":"Sao chép lời mời"}</button>
      <button onClick={()=>open({type:"ROTATE_INVITE"})}><RefreshCw size={15}/>Đổi mã mời</button>
    </> : explain && (host || type==="LEAVE") ? <>
      {userId && <b>{names[userId]?.username || userId.slice(-6)}</b>}<p>{explain}</p>
      <button onClick={()=>open(null)}>Hủy</button>
      <button disabled={busy} className="lr-danger" onClick={confirm}>{title}</button>
    </> : <p>Chỉ chủ phòng có thể thực hiện thao tác này.</p>}
    </div>
  </dialog>;
}
