import {memo,useEffect,useRef} from "react";
import {createPainter,createRoomAnalysis} from "./roomSpectrum";

export default memo(function RoomWaves({playing,studioRef,effects,trackId}){
  const ref=useRef(null);
  const options=useRef(effects);
  const repaint=useRef(null);
  useEffect(()=>{options.current=effects;repaint.current?.();},[effects]);
  useEffect(()=>{
    const canvas=ref.current,ctx=canvas.getContext("2d");
    if(!ctx) return;
    const stage=canvas.closest(".lr-stage"),style=getComputedStyle(stage);
    const artwork=stage.querySelector(".lr-cover");
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const studio=studioRef.current,dialog=studio?.dialog;
    const analyze=createRoomAnalysis(),paint=createPainter(ctx);
    const auto=effects.quality==="auto";
    let tier=auto?(navigator.hardwareConcurrency<=4?1:2):Number(effects.quality);
    let frame,meter,last=0,time=0,visible=false,w=0,h=0,slow=0,status="";
    function size(){
      w=canvas.clientWidth;h=canvas.clientHeight;
      const ratio=Math.min(devicePixelRatio,[1,1.4,2][tier]);
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      ctx.setTransform(ratio,0,0,ratio,0,0);
    }
    function draw(now){
      const minimal=reduced.matches||options.current.reduce;
      const delay=now-last;
      if(last && delay<(tier===0?31:15)){frame=requestAnimationFrame(draw);return;}
      if(auto && tier && last){
        slow=Math.max(0,slow+(delay>26?1:-.35));
        if(slow>35){tier--;slow=0;size();}
      }
      const dt=last?Math.min(.08,delay/1000):.016;
      last=now;
      const data=analyze(playing&&!minimal?meter?.read(dt,.3):null,playing,dt);
      const label=!playing?"Tạm dừng":minimal?"Giảm chuyển động":data.analysisAvailable?"Âm thanh trực tiếp":"Ánh sáng nền";
      if(status!==label){status=label;canvas.nextElementSibling.textContent=label;}
      if(playing&&!minimal) time+=dt;
      const opts=options.current;
      paint(data,w,h,time,dt,opts,tier,style.getPropertyValue("--cin-accent").trim(),style.getPropertyValue("--cin-side").trim());
      artwork.style.setProperty("--breath",String((data.bass*.012+data.transient*.017)*opts.power));
      if(playing&&!minimal) frame=requestAnimationFrame(draw);
    }
    function sync(){
      cancelAnimationFrame(frame);last=0;
      const awake=visible&&!document.hidden&&!dialog?.open;
      if(awake && playing && !reduced.matches && !options.current.reduce && studio){
        meter=studio.getMeter();meter.activate();
      }else if(!dialog?.open) meter?.deactivate();
      if(awake && w) draw(performance.now());
    }
    repaint.current=()=>{if(!playing || options.current.reduce || reduced.matches) sync();};
    const resize=new ResizeObserver(()=>{size();sync();});
    resize.observe(canvas);
    const observer=new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync();});
    observer.observe(canvas);
    const modal=new MutationObserver(sync);
    if(dialog) modal.observe(dialog,{attributes:true,attributeFilter:["open"]});
    function resume(){if(visible && playing && !dialog?.open && !options.current.reduce && !reduced.matches) meter?.activate();}
    document.addEventListener("pointerdown",resume);
    document.addEventListener("keydown",resume);
    document.addEventListener("visibilitychange",sync);
    reduced.addEventListener("change",sync);
    return ()=>{
      repaint.current=null;visible=false;sync();observer.disconnect();resize.disconnect();modal.disconnect();
      document.removeEventListener("pointerdown",resume);
      document.removeEventListener("keydown",resume);
      document.removeEventListener("visibilitychange",sync);
      reduced.removeEventListener("change",sync);
    };
  },[playing,studioRef,trackId,effects.quality,effects.reduce]);
  return <><canvas className="ls-waves" aria-hidden="true" ref={ref}/><small className="cin-signal"/></>;

});
