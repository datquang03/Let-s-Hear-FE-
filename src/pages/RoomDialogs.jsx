import { useEffect, useRef, useState } from "react";
import Picker from "./RoomPicker";
import {Copy,RefreshCw,X} from "lucide-react";
import {toast} from "sonner";

const prompts = {
  CLOSE:["Đóng phòng","Tất cả thành viên sẽ ngừng nghe và lời mời sẽ hết hiệu lực."],
  LEAVE:["Rời phòng","Bạn sẽ cần lời mời mới để tham gia lại. Nếu bạn là người cuối cùng, phòng sẽ đóng."],
  ROTATE_INVITE:["Đổi mã mời","Mọi lời mời trước đây sẽ hết hiệu lực."],
  KICK:["Mời ra khỏi phòng","Thành viên sẽ mất quyền truy cập và mã mời sẽ thay đổi."],
  TRANSFER:["Trao quyền chủ phòng","Bạn sẽ trở thành thành viên và mã mời sẽ thay đổi."],
  settings:["Cài đặt phòng"],invite:["Mời bạn bè"],picker:["Thêm vào hàng đợi"]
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
  return <dialog ref={ref} className="lr-dialog" data-picker={type==="picker"} data-lenis-prevent aria-label={title}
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
