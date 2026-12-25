import {useLayoutEffect,useRef,useState} from "react";
const key="lh-room-effects";
const defaults={mode:"0",quality:"auto",power:.8,light:.75,density:.65,ray:true,album:true,reduce:false};
export default function useRoomEffects(songId){
  const root=useRef(null);
  const [slot,place]=useState(null);
  const [effects,set]=useState(()=>{
    const values={...defaults};
    try{
      const saved=JSON.parse(localStorage.getItem(key));
      values.ray=localStorage.getItem("lh-ray-mode")!=="off";
      for(const k of Object.keys(values)){
        const v=saved?.[k];
        if(typeof v!==typeof values[k]) continue;
        if(typeof v==="number" && (v<0 || v>1)) continue;
        if(k==="mode" && !/^[0-4]$/.test(v)) continue;
        if(k==="quality" && !/^(auto|[012])$/.test(v)) continue;
        values[k]=v;
      }
    }catch{ /* private browsing */ }
    return values;
  });
  function update(change){
    const next={...effects,...change};
    set(next);
    try{localStorage.setItem(key,JSON.stringify(next));}catch{ /* session only */ }
  }
  useLayoutEffect(()=>{
    const el=root.current,nav=document.querySelector(".site-nav"),bar=document.querySelector(".music-mini");
    function measure(){
      const top=nav && getComputedStyle(nav).position==="fixed"?nav.offsetHeight:0;
      el.style.setProperty("--nav-space",top+"px");
      el.style.setProperty("--dock-space",bar?bar.offsetHeight+(parseFloat(getComputedStyle(bar).bottom)||0)+"px":"0px");
      place(bar?.querySelector(".mini-main")??null);
    }
    const resize=new ResizeObserver(measure);
    if(nav) resize.observe(nav);
    if(bar) resize.observe(bar);
    measure();
    window.addEventListener("resize",measure);
    return ()=>{resize.disconnect();window.removeEventListener("resize",measure);};
  },[songId]);
  return {effects,update,slot,root};
}
