import test from "node:test";
import assert from "node:assert/strict";
import {fly,dragAgainstWalls,flightController} from "./rayFlight.js";
import {installGestures} from "./rayGestures.js";

const chat={left:610,top:100,right:900,bottom:700};
const stage={left:200,top:80,right:585,bottom:400};
test("fast drags stop against the nearest panel from all directions",()=>{
  for(const [x,y,tx,ty,box,expected] of [
    [180,460,920,460,chat,[532,460]],
    [280,470,280,340,stage,[280,370]],
    [740,300,500,300,stage,[563,300]],
    [280,0,280,340,stage,[280,16]]
  ]){
    const v={x,y,size:100};
    assert.ok(dragAgainstWalls(v,{x:tx,y:ty},[box]));
    assert.deepEqual([v.x,v.y],expected);
  }
});

test("drag slides along a wall and reverses without sticking",()=>{
  const v={x:410,y:500,size:100};
  assert.ok(dragAgainstWalls(v,{x:800,y:410},[chat]));
  assert.deepEqual([v.x,v.y],[532,410]);
  assert.ok(dragAgainstWalls(v,{x:550,y:390},[chat]));
  assert.deepEqual([v.x,v.y],[532,390]);
  assert.equal(dragAgainstWalls(v,{x:531,y:390},[chat]),false);
  assert.equal(v.x,531);
});

test("two walls stop a diagonal drag at the corner regardless of order",()=>{
  for(const walls of [[stage,chat],[chat,stage]]){
    const v={x:250,y:450,size:100};
    dragAgainstWalls(v,{x:800,y:200},walls);
    assert.deepEqual([v.x,v.y],[532,370]);
  }
});

test("existing overlap can be exited and free movement tracks the pointer immediately",()=>{
  const v={x:270,y:300,size:100};
  assert.equal(dragAgainstWalls(v,{x:230,y:480},[stage]),false);
  assert.equal(dragAgainstWalls(v,{x:700,y:480},[stage]),false);
  assert.deepEqual([v.x,v.y],[700,480]);
});

test("drag from a part, slide, reverse and release before redraw never crosses chat",t=>{
  const life=new AbortController();
  const old={document:globalThis.document,window:globalThis.window,innerHeight:globalThis.innerHeight};
  t.after(()=>{life.abort();Object.assign(globalThis,old);});
  globalThis.window=new EventTarget();
  globalThis.document=Object.assign(new EventTarget(),{
    documentElement:{clientWidth:1200},
    querySelectorAll:()=>[{getBoundingClientRect:()=>({...chat,width:290,height:600})}]
  });
  globalThis.innerHeight=800;
  const caption={textContent:"",classList:{toggle(){}}};
  const rect={left:200,top:280,width:100,height:82};
  const anchor={getBoundingClientRect:()=>rect,parentElement:{
    querySelector:()=>({style:{}}),toggleAttribute(){},removeAttribute(){}
  }};
  for(const part of ["body","head","antenna","knob"]){
    const el=Object.assign(new EventTarget(),{
      style:{},querySelector:()=>caption,getBoundingClientRect:()=>rect,
      setPointerCapture(){},hasPointerCapture:()=>false
    });
    const v={x:0,y:0,vx:0,vy:0,squash:0,dial:0,recover:0};
    const flight=flightController(el,anchor,v,life.signal);
    flight.measure();
    installGestures(el,v,{pick:()=>part},()=>{},life.signal);
    const send=(type,x,y)=>el.dispatchEvent(Object.assign(new Event(type),{
      clientX:x,clientY:y,button:0,isPrimary:true,pointerId:1
    }));
    const frame=()=>flight.update(1/120,false,false);
    send("pointerdown",250,320);
    send("pointermove",265,320);
    frame();
    assert.equal(Boolean(v.drag),part==="body");
    send("pointermove",800,320);
    assert.equal(frame(),"HURT");
    assert.equal(v.x,532);
    send("pointermove",840,360);
    frame();
    assert.deepEqual([v.x,v.y],[532,320]);
    send("pointermove",835,360);
    frame();
    assert.equal(v.x,527);
    send("pointermove",1050,360);
    send("pointerup",1060,360);
    frame();
    assert.equal(v.x,532);
    assert.equal(v.drag,false);
    frame();
    assert.equal(v.x,532);
    let minY=v.y,maxY=v.y;
    for(let i=0;i<1800;i++){
      flight.update(1/60,true,false);
      assert.ok(v.x<=532 && v.x>=529);
      assert.ok(Math.abs(v.y-320)<=6);
      assert.equal(v.air,false);
      minY=Math.min(minY,v.y);maxY=Math.max(maxY,v.y);
    }
    assert.ok(maxY-minY>10);
    for(let i=0;i<150;i++) flight.update(1/60,true,true);
    assert.ok(Math.hypot(v.x-532,v.y-320)<.01);
    flight.reset();
    for(let i=0;i<240;i++) frame();
    assert.ok(Math.hypot(v.x-200,v.y-280)<.01);
  }
});

test("flight reaches beyond the dock, stays on screen and returns smoothly",()=>{
  for(const fps of [15,30,60,120]){
    const v={x:128,y:385,vx:0,vy:0,squash:0};
    const bounds={x:1200,y:640};
    for(let i=0;i<fps;i++) fly(v,1/fps,{x:1440,y:-100,fast:true},bounds);
    assert.equal(v.x,1200);
    assert.equal(v.y,0);
    for(let i=0;i<fps*2;i++) fly(v,1/fps,{x:128,y:385,fast:true},bounds);
    assert.ok(Math.hypot(v.x-128,v.y-385)<.1);
  }
});
