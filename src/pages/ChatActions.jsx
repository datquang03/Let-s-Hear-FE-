import {useLayoutEffect,useRef,useState} from "react";
import {Copy,Ellipsis,Reply,Trash2} from "lucide-react";

export default function ChatActions({actions,message,account,host,c,choose,reply}) {
  const bar=useRef(null);
  const [more,expand]=useState(false);
  const [copyError,fail]=useState(false);
  const {active,stay,leave,dismiss}=actions;
  const quick=["❤️","😂","🔥","👍","😮","👏"].filter(e=>c.emojis.includes(e));
  const extra=c.emojis.filter(e=>!quick.includes(e));
  const mine=message.reactions.find(r=>r.user===account)?.emoji;
  useLayoutEffect(()=>{
    const el=bar.current;
    function place(){
      const parent=el.offsetParent;
      if(!parent) return;
      const rect=active.node.getBoundingClientRect();
      const y=rect.top-parent.getBoundingClientRect().top;
      const top=y>el.offsetHeight+10 ? y-el.offsetHeight-4 : y+rect.height+4;
      el.style.top=Math.max(6,Math.min(top,parent.clientHeight-el.offsetHeight-6))+"px";
    }
    place();
    const observer=new ResizeObserver(place);
    observer.observe(el);
    observer.observe(el.parentElement);
    if(active.keyboard) el.querySelector("button")?.focus({preventScroll:true});
    return ()=>observer.disconnect();
  },[active]);
  function icon(emoji) {
    return <button key={emoji} aria-pressed={mine===emoji} onClick={()=>choose(message._id,emoji)}>{emoji}</button>;
  }
  return <div ref={bar} className="rc-tools" data-self={message.sender._id===account}
    onPointerEnter={stay} onPointerLeave={e=>{if(e.pointerType==="mouse"&&!more) leave();}}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget) && e.relatedTarget) dismiss();}}>
    <div>{quick.map(icon)}
      <button disabled={c.sending} aria-label="Trả lời" onClick={()=>reply(message._id)}><Reply size={18}/></button>
      <button aria-label="Thêm thao tác" aria-expanded={more} onClick={()=>expand(!more)}><Ellipsis size={18}/></button>
    </div>
    {more && <>
      <div>{extra.map(icon)}</div>
      <button onClick={async()=>{
        try {await navigator.clipboard.writeText(message.text);dismiss();} catch {fail(true);}
      }}><Copy size={16}/>{copyError?"Không thể sao chép":"Sao chép"}</button>
      {(host||message.sender._id===account) && <button onClick={()=>{
        if(window.confirm("Xóa tin này khỏi phòng?")) c.change(message._id);
        dismiss();
      }}><Trash2 size={16}/>Xóa tin</button>}
    </>}
  </div>;
}
