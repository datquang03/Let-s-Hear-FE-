import {clamp} from "./rayMotion";

export function installGestures(el,v,rig,act,signal){
  let hold,tap,g,hover;
  const on=(name,fn)=>el.addEventListener(name,fn,{signal});
  const relative=e=>{
    const rect=el.getBoundingClientRect();
    return [(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height];
  };
  function cancel(){
    clearTimeout(hold);clearTimeout(hover);
    if(g && el.hasPointerCapture(g.id)) el.releasePointerCapture(g.id);
    g=null;v.hover=false;v.drag=false;v.held=false;v.pet=false;v.pull=false;v.adjust=false;
  }
  signal.addEventListener("abort",()=>{cancel();clearTimeout(tap);},{once:true});
  document.addEventListener("visibilitychange",()=>{if(document.hidden) cancel();},{signal});
  on("pointerdown",e=>{
    if(g || e.button!==0) return;
    const [x,y]=relative(e);
    const part=rig?rig.pick(x,y):y<.29?"antenna":y<.42?"head":x>.61?"knob":"body";
    if(!part) return;
    clearTimeout(hover);
    el.setPointerCapture(e.pointerId);
    g={id:e.pointerId,part,x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY,
      ox:v.x,oy:v.y,time:e.timeStamp,last:e.timeStamp,turns:0,sign:0,angle:v.dial};
    v.held=true;
    hold=setTimeout(()=>{
      if(!g || g.moved) return;
      g.long=true;act("longPress","AMAZED");
    },470);
  });
  on("pointermove",e=>{
    const [x,y]=relative(e);
    v.lookX=clamp(x-.5,-.5,.5);v.lookY=clamp(y-.5,-.5,.5);
    if(!g){
      const over=rig?!!rig.pick(x,y):true;
      if(over && !v.hover && e.pointerType==="mouse"){
        clearTimeout(hover);
        hover=setTimeout(()=>{if(v.hover && !g && !document.hidden) act("hover","CURIOUS");},1100);
      }
      v.hover=over;
      return;
    }
    if(g.id!==e.pointerId) return;
    const dx=e.clientX-g.x,dy=e.clientY-g.y;
    if(!g.moved && Math.hypot(dx,dy)<6) return;
    clearTimeout(hold);
    const elapsed=Math.max(8,e.timeStamp-g.last);
    const sx=e.clientX-g.px;
    if(Math.abs(sx)>3){
      if(g.sign && g.sign!==Math.sign(sx) && elapsed<140) g.turns++;
      g.sign=Math.sign(sx);
    }
    g.vx=1000*sx/elapsed;g.vy=1000*(e.clientY-g.py)/elapsed;
    g.last=e.timeStamp;g.px=e.clientX;g.py=e.clientY;
    if(!g.moved){
      clearTimeout(tap);tap=null;g.moved=true;
      if(g.part==="head" && Math.abs(dx)>Math.abs(dy)*1.4){
        v.pet=true;act("pet","SMILING");
      }else if(g.part==="antenna"){v.pull=true;act("antenna","SURPRISED");}
      else if(g.part==="knob"){v.adjust=true;act("knob","PLAYFUL");}
      else {v.drag=true;act("grab","SURPRISED");}
    }
    if(v.pull) v.bend=clamp(-dx*.023,-.86,1.2);
    else if(g.part==="knob") v.dial=g.angle+(dx-dy)*.042;
    else if(v.pet){v.stroke=clamp(dx*.004,-.18,.18);}
    else {
      v.tx=clamp(g.ox+dx,-v.w,v.w);v.ty=clamp(g.oy+dy,-v.h,0);
      if(!g.spoke && e.timeStamp-g.time>800){act("drag","AMAZED");g.spoke=true;}
    }
  });
  on("pointerup",e=>{
    if(!g || e.pointerId!==g.id) return;
    const {part,moved,long,turns,last,vx,vy}=g;
    const fast=e.timeStamp-last<100 && Math.hypot(vx,vy)>650;
    if(v.drag){
      v.vx=fast?clamp(vx,-740,740):v.vx*.6;
      v.vy=fast?Math.min(-100,clamp(vy,-570,0)):v.vy;
      v.recover=.48;
      act(turns>=3?"shake":fast?"swipe":"release",turns>=3?"DIZZY":"PROUD");
    }else if(!moved && !long){
      if(tap){
        clearTimeout(tap);tap=null;
        v.vy=-410;act("doubleClick","EXCITED");
      }else tap=setTimeout(()=>{
        tap=null;
        if(g) return;
        if(part==="knob") v.dial+=.8;
        if(part==="antenna") v.bendVelocity=8;
        act(part==="antenna"?"antenna":part==="knob"?"knob":part==="speaker"?"dance":"idle",
          part==="antenna"?"SURPRISED":part==="speaker"?"DANCING":"HAPPY");
      },235);
    }else if(turns>=3) act("shake","DIZZY");
    else if(fast && v.pet) act("pet","EMBARRASSED");
    cancel();
  });
  for(const type of ["pointercancel","lostpointercapture"]) on(type,e=>{if(g?.id===e.pointerId) cancel();});
  on("pointerleave",()=>{clearTimeout(hover);v.hover=false;v.lookX=v.lookY=0;});
  on("keydown",e=>{
    if(!e.repeat && (e.key==="Enter"||e.key===" ")){e.preventDefault();act("idle","HAPPY");}
  });
}
