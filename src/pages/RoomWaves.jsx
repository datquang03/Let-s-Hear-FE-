import {memo,useEffect,useRef} from "react";

export default memo(function RoomWaves({playing,studioRef,accent}){
  const ref=useRef(null);
  const phase=useRef(0);
  const levels=useRef({bass:0,mid:0,high:0,speed:playing?1:0});
  useEffect(()=>{
    const canvas=ref.current, ctx=canvas.getContext("2d");
    if(!ctx) return;
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const studio=studioRef.current, dialog=studio?.dialog;
    let meter,frame,last=0,visible=false,w=0,h=0,gradient;
    const bands=levels.current;
    let {bass,mid,high,speed}=bands;
    function draw(now){
      const dt=last?Math.min(.08,(now-last)/1000):0;
      last=now;
      const data=playing?meter?.read(dt):null;
      const smooth=(value,target,tau)=>value+(Math.min(1,Math.max(0,target||0))-value)*(1-Math.exp(-dt/tau));
      bass=smooth(bass,data?.available?data.bass:0,.42);
      mid=smooth(mid,data?.available?data.mid:0,.34);
      high=smooth(high,data?.available?data.treble:0,.55);
      speed=smooth(speed,playing?1:0,.48);
      bands.speed=speed;bands.bass=bass;bands.mid=mid;bands.high=high;
      phase.current+=dt*speed;
      const t=phase.current;
      ctx.clearRect(0,0,w,h);
      ctx.strokeStyle=gradient;
      ctx.lineWidth=1.2;
      for(let i=0;i<4;i++){
        ctx.globalAlpha=.13+.044*i+mid*.1;
        ctx.beginPath();
        const amplitude=Math.min(32,h*.12)*(.48+.12*i+.22*bass)*(.32+.68*speed);
        for(let x=0;x<=w+6;x+=5){
          const u=x/w;
          const y=h*.5+(i-1.5)*6+amplitude*(Math.sin(u*8+t*.65+i*.53)+(.15+high*.06)*Math.sin(u*13-t*.48+i));
          ctx.lineTo(x,y);
        }
        ctx.stroke();
      }
      if(visible&&!document.hidden&&!reduced.matches&&!dialog?.open&&(playing||speed>.01)) frame=requestAnimationFrame(draw);
    }
    function sync(){
      cancelAnimationFrame(frame);
      last=0;
      const awake=visible&&!document.hidden&&!dialog?.open;
      if(awake && playing && !reduced.matches && studio){
        meter=studio.getMeter();
        meter.activate();
      }else if(!dialog?.open) meter?.deactivate();
      if(awake && w) draw(performance.now());
    }
    const resize=new ResizeObserver(()=>{
      w=canvas.clientWidth;h=canvas.clientHeight;
      const ratio=Math.min(devicePixelRatio,1.5);
      canvas.width=w*ratio;canvas.height=h*ratio;
      ctx.setTransform(ratio,0,0,ratio,0,0);
      gradient=ctx.createLinearGradient(0,0,w,0);
      gradient.addColorStop(0,"transparent");
      gradient.addColorStop(.15,accent||"#e9c68d");
      gradient.addColorStop(.85,accent||"#e9c68d");
      gradient.addColorStop(1,"transparent");
      sync();
    });
    resize.observe(canvas);
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});
    observer.observe(canvas);
    const modal=new MutationObserver(sync);
    if(dialog) modal.observe(dialog,{attributes:true,attributeFilter:["open"]});
    document.addEventListener("visibilitychange",sync);
    reduced.addEventListener("change",sync);
    return ()=>{
      visible=false;sync();observer.disconnect();resize.disconnect();modal.disconnect();
      document.removeEventListener("visibilitychange",sync);
      reduced.removeEventListener("change",sync);
    };
  },[playing,studioRef,accent]);
  return <canvas className="ls-waves" aria-hidden="true" ref={ref}/>;
});
