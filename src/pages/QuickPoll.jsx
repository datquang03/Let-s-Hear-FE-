import {useState} from "react";
import {pollPrefix} from "../contexts/roomSocial";

export default function QuickPoll({emojis,close,send}){
  const [title,setTitle]=useState("");
  const [choices,setChoices]=useState(["",""]);
  const valid=title.trim() && choices.every(t=>t.trim()) && new Set(choices.map(t=>t.trim())).size===choices.length;
  return <form className="rc-menu pv-create" onSubmit={e=>{
    e.preventDefault();
    if(!valid) return;
    send(pollPrefix+title.trim()+"\n"+choices.map((t,i)=>emojis[i]+" "+t.trim()).join("\n"));
    close();
  }}>
    <strong>Bình chọn bằng cảm xúc</strong>
    <small>Mỗi người một cảm xúc. Không giới hạn thời gian. Xóa tin để gỡ bình chọn.</small>
    <input placeholder="Câu hỏi" maxLength={100} value={title} onChange={e=>setTitle(e.target.value)}/>
    {choices.map((text,i)=><label key={i}>{emojis[i]}<input value={text} maxLength={70} placeholder={"Lựa chọn "+(i+1)}
      onChange={e=>setChoices(choices.map((c,j)=>i===j?e.target.value:c))}/></label>)}
    <div>{choices.length<Math.min(4,emojis.length) && <button type="button" onClick={()=>setChoices([...choices,""])}>Thêm</button>}
      {choices.length>2 && <button type="button" onClick={()=>setChoices(choices.slice(0,-1))}>Bớt</button>}
      <button type="button" onClick={close}>Hủy</button><button disabled={!valid}>Đăng</button></div>
  </form>;
}
