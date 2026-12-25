import {studioSignal} from "../components/studio/studioMeter";
import {buildRig} from "./rayRig";
import {installGestures} from "./rayGestures";
import {clamp,follow,faces,rhythm,playlist,dance,timing,singingAt,showMicrophone} from "./rayMotion";
import {flightController} from "./rayFlight";

const channels=["x","y","z","arm","knee","flex","turn","lift","front"];
const performanceStyles={
  sing:"sing",rap:"bass",dance:"disco",wave:"wave",jump:"jump",spin:"spin",
  laugh:"bob",blush:"chill",heart:"clap",dizzy:"sway",sleep:"float",celebrate:"bounce"
};
const idle=[
  ["CURIOUS",5],["BORED",1],["SLEEPING",1],["PLAYFUL",2],["CHILL",3],
  ["FOCUSED",2],["EMBARRASSED",1],["CONFUSED",2],["AMAZED",1],["PROUD",1]
];
function wander(last){
  let n=Math.random()*(19-(idle.find(i=>i[0]===last)?.[1]||0));
  for(const [name,weight] of idle) if(name!==last && (n-=weight)<0) return name;
  return "IDLE";
}

function particles(canvas,lite){
  const ctx=canvas.getContext("2d");
  const pool=Array.from({length:48},()=>({life:0}));
  let width,height,accent,wait=0,index=0,alive=false;
  function resize(){
    width=canvas.clientWidth;height=canvas.clientHeight;
    const ratio=Math.min(devicePixelRatio,lite?1:1.5);
    const w=Math.round(width*ratio),h=Math.round(height*ratio);
    if(canvas.width!==w || canvas.height!==h){
      canvas.width=w;canvas.height=h;ctx.scale(ratio,ratio);
    }
    accent=getComputedStyle(canvas).color;
    ctx.textAlign="center";
  }
  resize();
  return {resize,clear(){
    ctx.clearRect(0,0,width,height);
    for(const p of pool) p.life=0;
    alive=false;
  },draw(v,dt,r,active,low){
    if(!alive && !active && !v.burst) return;
    alive=false;
    ctx.clearRect(0,0,width,height);
    wait-=dt;
    const limit=low?12:24;
    if((active || v.burst>0) && wait<=0){
      wait=low?.34:.22;
      const count=v.burst>0?4:r.beat?3:1;
      v.burst=Math.max(0,v.burst-count);
      for(let j=0;j<count;j++){
        const p=pool[index++%limit];
        p.life=1;p.path=index%5;p.sign=index%2?1:-1;p.seed=Math.random();
        p.x=v.size*.5;p.y=height-v.size*.47;
        p.glyph=v.face==="DIZZY"?"★":v.pet?"♥":index%3===0?faces[v.face][8]:v.festive?"❄":index%2?"♫":"♪";
        p.ring=r.beat && !j;
      }
    }
    for(const p of pool){
      if(p.life<=0) continue;
      alive=true;
      p.life-=dt/(1.15+p.seed);
      const a=1-p.life,orbit=p.path===4;
      const x=p.x+v.size*(orbit?.43*Math.cos(a*6):p.sign*(.23+a*.38+.12*Math.sin(a*(p.path+1)*2)));
      const y=p.y-v.size*(orbit?.23+.23*Math.sin(a*6):a*(.28+p.seed*.45)+.14*Math.sin(a*3));
      ctx.save();ctx.translate(x,y);ctx.rotate(.35*Math.sin(a*6));
      ctx.globalAlpha=clamp(Math.sin(a*Math.PI)*.78,0,1);
      if(p.ring){
        ctx.strokeStyle=accent;ctx.beginPath();ctx.arc(0,0,3+a*13,0,Math.PI*2);ctx.stroke();
      }else{
        ctx.fillStyle=p.sign===1?accent:"#fff0ca";
        ctx.font=p.seed>.5?"16px sans-serif":"12px sans-serif";ctx.fillText(p.glyph,0,0);
      }
      ctx.restore();
    }
  }};
}

export function mountRay(el,props,lite,anchor){
  const stage=anchor.parentElement,canvas=el.querySelector("canvas");
  const mobile=matchMedia("(max-width:760px)").matches;
  let rig;
  try{rig=buildRig(canvas,lite||mobile);}catch{ /* CSS radio on devices without WebGL. */ }
  el.dataset.rig=rig?"3d":"flat";
  const life=new AbortController(),signal=life.signal;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const fx=particles(stage.querySelector(".ray-fx"),lite||mobile);
  const v={x:0,y:0,vx:0,vy:0,squash:0,lookX:0,lookY:0,stroke:0,dial:0,bend:0,bendVelocity:0,burst:0,recover:0,tilt:0};
  const flight=flightController(el,anchor,v,signal);
  function resize(){
    flight.invalidate();
    fx.resize();
  }
  const ro=new ResizeObserver(resize);
  ro.observe(stage);ro.observe(anchor);ro.observe(stage.closest(".ls-center"));resize();
  let time=0,interaction=0,emotion="IDLE",heat=0,cool=0,quiet=0,pain=null;
  let beats=0;
  function act(key,face){
    if(pain) return;
    quiet=0;
    if(key!=="hover") heat=Math.min(10,heat+(key==="dizzy"||key==="shake"?4:key==="antenna"?1.7:key==="release"?.2:1));
    v.burst=7;
    if(cool>0) return;
    if(heat>=8){cool=3.5;heat=0;face="GRUMPY";key="annoyed";}
    else if(heat>=6){face="DIZZY";key="dizzy";}
    else if(heat>=4) face="SURPRISED";
    else if(heat>=2 && key==="idle") face="PLAYFUL";
    emotion=face;interaction=2.2;
    props.current.say(key,face);
  }
  installGestures(el,v,rig,act,signal);
  const measure=rhythm(),motion={},target={},old={};
  for(const k of channels) motion[k]=0;
  let low=lite||mobile,frame,last=0,next=0,visible=false,slow=0,phase=0,speed=1,cycle=0,list=["sway"],previous="sway",track,fade=1;
  let behavior="IDLE",remaining=0,reset=0,priorFace="";
  function draw(now){
    frame=requestAnimationFrame(draw);
    const minimal=reduced.matches || props.current.reduced;
    // Carry the fractional deadline across refreshes on 90/120/144 Hz displays.
    const interval=minimal&&!v.held?80:1000/60;
    if(now+1<next && !v.held && !v.released) return;
    next=v.held || v.released ? now : next+interval>now ? next+interval : now+interval;
    const dt=Math.min(.065,(now-last)/1000);last=now;
    const p=props.current;
    if(!lite && !mobile && !minimal){
      slow=clamp(slow+(dt>.026?1:dt<.020?-.12:0),0,30);
      if(!low && slow>22){low=true;slow=22;rig?.quality(true);}
      if(low && slow===0){low=false;rig?.quality(false);}
    }
    const r=measure(p.playing?studioSignal():null,dt);
    time+=dt;quiet+=dt;interaction-=dt;cool-=dt;heat=Math.max(0,heat-dt*.65);
    if(track?._id!==p.song?._id || (!track && p.song)){
      beats=0;track=p.song;list=playlist(track);cycle=0;fade=0;
      v.festive=list[0]==="christmas";fx.resize();
    }
    const roam=p.roam && !minimal;
    if(reset!==p.reset){reset=p.reset;flight.reset();quiet=0;remaining=0;}
    const previousPain=pain;
    pain=flight.update(dt,roam,minimal);
    if(pain && !previousPain){
      p.say("hurt","CRYING");
      interaction=0;heat=0;cool=0;
    }
    const elapsed=p.act ? Date.now()-p.act.start : 0;
    const act=p.act && elapsed<p.act.durationMs && !pain && !v.held && interaction<=0 && v.recover<=0 ? p.act : null;
    const talking=!!act || p.speaking || p.mood==="THINKING";
    if(v.held || talking || interaction>0){quiet=0;behavior="IDLE";remaining=0;}
    else if(!minimal && !v.air && !v.hover && quiet>4 && (remaining-=dt)<=0){
      remaining=4+Math.random()*6;
      behavior=wander(behavior);
      if(behavior==="PLAYFUL") v.dial+=2;
      if(!p.playing && behavior==="PROUD") v.bendVelocity=5;
    }
    if(!v.pull){
      v.bendVelocity+=(-v.bend*145-v.bendVelocity*14)*dt;
      v.bend+=v.bendVelocity*dt;
    }
    if(!v.pet) v.stroke=follow(v.stroke,0,dt);
    v.tilt=clamp(-v.vx*.00035+v.stroke,-.27,.27);
    const walking=roam && v.air && !v.held && !pain;
    const moving=pain || (v.drag?"DRAGGING":v.pet?"PETTED":v.pull?"ANTENNA":v.adjust?"TUNING":v.held?"GRABBED":v.air?"FLYING":
      interaction>0 && emotion==="DIZZY"?"DIZZY":cool>0?"ANNOYED":v.squash>.035?"LANDING":
      v.recover>0?"RECOVERING":interaction>0?"TOUCHED":talking?p.speaking?"SPEAKING":"THINKING":
      p.mood==="CELEBRATING"?"CELEBRATING":v.hover?"HOVERED":p.playing?"DANCING":
      behavior==="SLEEPING"?"SLEEPING":"IDLE");
    v.speaking=moving==="SPEAKING" && act?.type!=="sleep";v.energy=r.energy;
    if(!minimal && moving==="DANCING" && r.beat){
      v.bendVelocity+=1.2+r.bass*2.6;
      if(r.energy>.6) v.burst=Math.max(v.burst,3);
    }
    const dancing=moving==="DANCING"||moving==="CELEBRATING"||(!v.held&&interaction>0&&emotion==="DANCING");
    const bpm=Number(track?.bpm)||(r.confidence>.65?r.bpm:r.energy>.6?122:96);
    speed=follow(speed,clamp(bpm,60,174)*Math.PI/60,dt,1.2);
    if(!minimal && dancing){
      phase=(phase+dt*speed)%(4*Math.PI);
      if(moving==="DANCING") beats+=dt*speed/Math.PI;
    }
    const singing=!minimal && (act ? ["sing","rap"].includes(act.type) : moving==="DANCING" && singingAt(beats,list[0]));
    const beat=act ? elapsed*Math.PI*(act.syncToBeat?clamp(bpm,60,174):108)/60000 : phase;
    v.mic=showMicrophone(act,singing) ? follow(v.mic||0,1,dt,.105) : 0;
    v.vocal=singing ? (.45+.55*r.mid)*(.55+.45*Math.sin(beat*(act?.type==="rap"?8:4)+.6*Math.sin(beat*2))) : 0;
    const face=pain || (act?act.emotion:singing?"SINGING":v.pet?"SMILING":v.adjust?"PLAYFUL":v.held?"SURPRISED":interaction>0?emotion:
      talking||!["IDLE","VIBING","SLEEPY"].includes(p.mood)?p.mood:
      v.hover?"CURIOUS":p.playing?(r.energy>.48?"DANCING":"VIBING"):behavior==="IDLE"?p.mood:behavior);
    v.face=Object.hasOwn(faces,face)?face:"IDLE";
    if(v.face!==priorFace){
      priorFace=v.face;el.dataset.face=v.face;
      if(!minimal && v.face==="CELEBRATING") v.burst=18;
      else if(!minimal && v.face!=="IDLE" && !dancing) v.burst=Math.max(v.burst,2);
    }
    const state=act?act.type.toUpperCase():singing?"SINGING":moving;
    if(el.dataset.state!==state) el.dataset.state=state;
    if(dancing && !singing && !minimal){
      cycle+=dt;
      if(cycle>=16){cycle=0;fade=0;list.push(list.shift());}
    }
    fade=Math.min(1,fade+dt/timing.fade);
    if(act){
      const progress=elapsed/act.durationMs;
      const style=performanceStyles[act.type];
      const angle=act.type==="spin"?progress*4*Math.PI:act.type==="jump"?progress*Math.PI:
        act.type==="sleep"?progress*2*Math.PI:act.type==="laugh"?beat*2:beat;
      dance(target,style,angle);
      if(act.type==="heart"){target.arm=0;target.lift=.8;}
      if(act.type==="dizzy") target.z*=3;
    }else dance(target,singing?"sing":list[0],phase);
    if(fade<1) dance(old,previous,phase);else previous=list[0];
    const amount=minimal?0:act?act.intensity:moving==="DANCING"?.13+r.energy*.87:dancing?1:0;
    if(moving==="DANCING") target.y+=r.bass*.08+(r.beat?.12:0);
    for(const k of channels){
      const value=!act && fade<1?old[k]+(target[k]-old[k])*fade:target[k];
      motion[k]=follow(motion[k],amount*value,dt,.07);
    }
    if(!v.hover && !v.held && !minimal && !talking){
      v.lookX=.34*Math.sin(time*.93);v.lookY=.17*Math.cos(time*.74);
      if(walking && !dancing){motion.knee=.22*Math.sin(time*10);motion.y=Math.abs(motion.knee)*.4;}
    }
    if(minimal){v.burst=0;v.lookX=v.lookY=0;}
    if(minimal && !v.minimal) fx.clear();
    v.minimal=minimal;
    if(!minimal && !v.air && !pain) fx.draw(v,dt,r,dancing,low || v.size<160);
    if(pain && !minimal){
      motion.y=-.09+.045*Math.sin(time*16);
      motion.z=.035*Math.sin(time*20);
      v.lookX=0;v.lookY=.55;
    }
    if(v.x!==v.renderX || v.y!==v.renderY || !rig){
      v.renderX=v.x;v.renderY=v.y;
      el.style.transform="translate3d("+v.x+"px,"+v.y+"px,0)"+(rig?"":" rotate("+(motion.z+v.tilt)+"rad)");
    }
    rig?.draw(v,motion,minimal?0:time,dt);
  }
  function sync(){
    cancelAnimationFrame(frame);
    el.hidden=!visible || document.hidden || !flight.measure();
    if(!el.hidden){last=performance.now();next=0;frame=requestAnimationFrame(draw);}
  }
  const observer=new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync();});
  observer.observe(stage);
  document.addEventListener("visibilitychange",sync,{signal});
  canvas.addEventListener("webglcontextlost",()=>{rig?.dispose();rig=null;el.dataset.rig="flat";},{signal});
  return ()=>{
    life.abort();ro.disconnect();observer.disconnect();cancelAnimationFrame(frame);rig?.dispose();
  };
}
