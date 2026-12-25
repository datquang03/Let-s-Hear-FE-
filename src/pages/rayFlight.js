const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));

// Sweep the solid casing, leaving the flexible antenna and arms free. Project
// remaining travel onto the wall, then check that slide against the next wall.
export function dragAgainstWalls(v,to,boxes){
  let dx=to.x-v.x,dy=to.y-v.y;
  let hit=false;
  for(let pass=0;pass<2 && (dx || dy);pass++){
    let time=1,wall=null,stopX=false;
    for(const rect of boxes){
      const left=rect.left-v.size*.78,right=rect.right-v.size*.22;
      const top=rect.top-v.size*.64,bottom=rect.bottom-v.size*.30;
      // Allow leaving an existing overlap (e.g. grabbed during autonomous flight).
      if(!dx && (v.x<=left || v.x>=right)) continue;
      if(!dy && (v.y<=top || v.y>=bottom)) continue;
      const nearX=dx?((dx>0?left:right)-v.x)/dx:-Infinity;
      const farX=dx?((dx>0?right:left)-v.x)/dx:Infinity;
      const nearY=dy?((dy>0?top:bottom)-v.y)/dy:-Infinity;
      const farY=dy?((dy>0?bottom:top)-v.y)/dy:Infinity;
      const enter=Math.max(nearX,nearY);
      if(enter<0 || enter>time || enter>=Math.min(farX,farY)) continue;
      time=enter;
      stopX=nearX>nearY;
      wall=stopX?(dx>0?left:right):(dy>0?top:bottom);
    }
    if(wall===null){v.x+=dx;v.y+=dy;break;}
    if(stopX){
      v.x=wall;v.y+=dy*time;
      dx=0;dy*=1-time;v.vx=0;
    }else{
      v.y=wall;v.x+=dx*time;
      dy=0;dx*=1-time;v.vy=0;
    }
    hit=true;
  }
  return hit;
}

export function fly(v,dt,target,bounds){
  const speed=target.fast?7:2.2;
  while(dt>0){
    const step=Math.min(.008,dt);
    dt-=step;
    // Only autonomous flight and the return home need a spring.
    for(const axis of ["x","y"]){
      const velocity="v"+axis;
      v[velocity]+=((target[axis]-v[axis])*speed*speed-2*speed*v[velocity])*step;
      v[axis]=clamp(v[axis]+v[velocity]*step,0,bounds[axis]);
      if(v[axis]===0 || v[axis]===bounds[axis]) v[velocity]=0;
    }
    v.squash*=Math.exp(-12*step);
  }
}

const obstacles=".site-nav,.music-mini,.lr-header,.lr-members,.ls-interactions,.rc-panel[open],.lr-cover,.lr-dock,.studio-timeline,.lr-stage";
export function flightController(el,anchor,v,signal){
  const stage=anchor.parentElement;
  const shadow=stage.querySelector(".ray-shadow");
  const fx=stage.querySelector(".ray-fx");
  const caption=el.querySelector(".ray-ouch");
  const home={x:0,y:0,fast:true},bounds={x:0,y:0},pointer={},before={};
  const hover={x:0,y:0,fast:true};
  let resting=home,phase=0,first=true,returning=false,dirty=true,boxes=[],hurt=0,dragging=false,contact=false;
  function invalidate(){dirty=true;dragging=false;}
  signal.addEventListener("abort",()=>{
    stage.removeAttribute("data-dragging");
    shadow.style.opacity="";
    fx.style.visibility="";
  },{once:true});
  window.addEventListener("scroll",invalidate,{capture:true,passive:true,signal});
  window.addEventListener("resize",invalidate,{signal});
  function measure(){
    const rect=anchor.getBoundingClientRect();
    if(!rect.width || !rect.height) return false;
    v.size=rect.width;
    el.style.width=rect.width+"px";
    bounds.x=Math.max(0,document.documentElement.clientWidth-rect.width);
    bounds.y=Math.max(0,innerHeight-rect.height);
    home.x=clamp(rect.left,0,bounds.x);
    home.y=clamp(rect.top,0,bounds.y);
    if(resting!==home){
      resting.x=clamp(resting.x,0,bounds.x);
      resting.y=clamp(resting.y,0,bounds.y);
    }
    if(first || (resting===home && !v.held && !returning)){
      v.x=home.x;v.y=home.y;first=false;
    }
    dirty=false;
    return true;
  }
  function reset(){
    resting=home;phase=0;returning=true;
    v.vx=v.vy=0;
    v.hover=false;
  }
  function update(dt,roam,minimal){
    const resized=dirty;
    if(dirty && !measure()) return;
    const manual=v.drag || v.released;
    if(resized || (manual && !dragging)){
      boxes=Array.from(document.querySelectorAll(obstacles),node=>node.getBoundingClientRect())
        .filter(rect=>rect.width && rect.height);
    }
    dragging=v.drag;
    before.x=v.x;before.y=v.y;
    pointer.x=clamp(v.tx??v.x,0,bounds.x);
    pointer.y=clamp(v.ty??v.y,0,bounds.y);
    let blocked=false;
    if(manual){
      // Also sweep the last pointer sample when release precedes the next frame.
      blocked=dragAgainstWalls(v,pointer,boxes);
      v.tx=v.x;v.ty=v.y;
      v.squash*=Math.exp(-12*dt);
      v.vx=v.vy=0;
      returning=false;
      if(v.released){
        resting={x:v.x,y:v.y};
        phase=0;
      }
    }else if(!v.held){
      const floating=roam && !minimal && !returning;
      if(floating && !v.hover) phase+=dt;
      hover.x=resting.x+(floating?3*Math.sin(phase*.88):0);
      hover.y=resting.y+(floating?6*Math.sin(phase*1.35):0);
      fly(v,dt,hover,bounds);
      if(!returning){
        pointer.x=v.x;pointer.y=v.y;
        v.x=before.x;v.y=before.y;
        dragAgainstWalls(v,pointer,boxes);
      }
    }
    else v.vx=v.vy=0;
    const edge=(before.y>1 && v.y<=1) || (before.x>1 && v.x<=1) ||
      (before.x<bounds.x-1 && v.x>=bounds.x-1) || (before.y<bounds.y-1 && v.y>=bounds.y-1);
    if(manual && !hurt && !contact && (edge || blocked)){
      hurt=4.4;
      if(!minimal){v.squash=.15;v.bendVelocity=-6;}
      caption.textContent="đau quó";
    }
    if(!v.drag || blocked || edge || before.x!==v.x || before.y!==v.y) contact=!!v.drag && (blocked || edge);
    hurt=Math.max(0,hurt-dt);
    if(!hurt && caption.textContent) caption.textContent="";
    if(hurt) caption.classList.toggle("below",v.y<42);
    v.released=false;
    const distance=Math.hypot(v.x-home.x,v.y-home.y);
    if(returning && distance<.5){
      returning=false;
      v.x=home.x;v.y=home.y;v.vx=v.vy=0;
      v.recover=.32;
      if(!minimal) v.squash=.09;
    }
    // Hovering is a resting pose, so it doesn't interrupt dancing or singing.
    v.air=v.held || returning;
    if(!v.air) v.recover=Math.max(0,v.recover-dt);
    shadow.style.opacity=String(Math.max(0,1-distance/60));
    fx.style.visibility=distance>30 || hurt?"hidden":"";
    stage.toggleAttribute("data-dragging",!!v.drag);
    return hurt>4.02?"HURT":hurt?"CRYING":null;
  }
  return {update,reset,invalidate,measure};
}
