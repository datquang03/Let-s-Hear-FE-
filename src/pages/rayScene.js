import {studioEnergy} from "../components/studio/studioMeter";
import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";

export function mountRay(canvas,pose,pointer,lite,onFailure){
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:!lite});
  if(!gl) return null;
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:!lite});
  renderer.setPixelRatio(Math.min(devicePixelRatio,lite?1:1.5));
  renderer.setSize(180,150,false);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-2.4,2.4,2.28,-1.72,.1,30);
  camera.position.set(0,0,9);
  const ray=new T.Group();
  scene.add(ray,new T.HemisphereLight(0xfff4dd,0x7a6a8d,2.3));
  const sun=new T.DirectionalLight(0xffefc7,3.1);
  sun.position.set(-3,4,4);
  scene.add(sun);
  const mat=(color,metalness=.25)=>new T.MeshStandardMaterial({color,metalness,roughness:.35});
  const gold=mat(0xe0ac64,.5),ink=mat(0x201f29),rim=mat(0xffe5ac),glass=mat(0x101e24);
  const led=new T.MeshBasicMaterial({color:0xaffff1});
  function mesh(geometry,material,x,y,z,parent=ray){
    const obj=new T.Mesh(geometry,material);
    obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  const box=(w,h,d,r,m,x,y,z)=>mesh(new RoundedBoxGeometry(w,h,d,lite?1:3,r),m,x,y,z);
  const disk=(r,m,x,y,z)=>mesh(new T.CylinderGeometry(r,r,.11,32),m,x,y,z);
  box(3.42,2.04,1.12,.35,gold,0,0,0);
  box(2.19,1.44,.25,.25,rim,-.43,0,.5);
  box(2.07,1.32,.28,.23,glass,-.43,0,.55);
  for(const x of [-1,1]) box(.48,.35,.68,.15,ink,x,-1.02,0);
  const eyes=[-.85,-.04].map(x=>box(.17,.36,.08,.04,led,x,.1,.7));
  const mouth=box(.45,.09,.07,.03,led,-.43,-.28,.7);
  const dial=disk(.32,ink,1.05,.37,.58);
  dial.rotation.x=Math.PI/2;
  disk(.24,rim,1.05,.37,.66).rotation.x=Math.PI/2;
  box(.045,.16,.04,.015,ink,1.09,.5,.735).rotation.z=-.28;
  for(let i=0;i<5;i++) box(.68,.063,.06,.026,ink,1.05,-.14-i*.12,.56);
  const antenna=new T.Group();
  ray.add(antenna);antenna.position.set(.74,.93,0);
  mesh(new T.CylinderGeometry(.032,.05,1,10),rim,0,.5,0,antenna);
  mesh(new T.SphereGeometry(.135,16,12),gold,0,1,0,antenna);
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let frame,last=0,visible=false;
  function draw(now){
    frame=requestAnimationFrame(draw);
    if(now-last<(reduced.matches?160:lite?48:31)) return;
    const dt=Math.min(.1,(now-last)/1000);last=now;
    const t=reduced.matches?0:now/1000;
    const damp=(a,b)=>T.MathUtils.damp(a,b,12,dt);
    const mood=pose.current;
    const excited=mood==="LAUGHING" || mood==="EXCITED" || mood==="CELEBRATING";
    const bounce=excited?.17:mood==="VIBING"?.06+studioEnergy()*.15:.025;
    ray.position.y=damp(ray.position.y,Math.sin(t*(excited?10:mood==="VIBING"?4:1.7))*bounce);
    ray.rotation.y=damp(ray.rotation.y,-.17+pointer.x*.28);
    ray.rotation.x=damp(ray.rotation.x,.1+pointer.y*.18);
    ray.rotation.z=damp(ray.rotation.z,mood==="THINKING"?.17:mood==="SLEEPY"?-.12:Math.sin(t*4)*bounce*.6);
    antenna.rotation.z=damp(antenna.rotation.z,-.53+Math.sin(t*13)*(mood==="ANNOYED"?.55:mood==="THINKING"?.14:mood==="SURPRISED"?.46:bounce));
    for(let i=0;i<eyes.length;i++){
      const eye=eyes[i];
      const blink=t>0 && t%4.4<.13;
      eye.scale.y=damp(eye.scale.y,mood==="THINKING"?.45+.35*Math.sin(t*6+i*3):blink||mood==="SLEEPY"?.09:mood==="ANNOYED"?.38:mood==="SURPRISED"?1.4:1);
      eye.rotation.z=damp(eye.rotation.z,(i?1:-1)*(mood==="ANNOYED"?.55:mood==="HAPPY"?-.35:0));
    }
    mouth.scale.y=damp(mouth.scale.y,mood==="TALKING"?1.9+Math.sin(t*18)*1.4:excited||mood==="SURPRISED"?3:1);
    mouth.scale.x=damp(mouth.scale.x,mood==="HAPPY"?1.5:mood==="SURPRISED"?.48:1);
    renderer.render(scene,camera);
  }
  function sync(){
    cancelAnimationFrame(frame);
    if(visible&&!document.hidden) frame=requestAnimationFrame(draw);
  }
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});
  observer.observe(canvas);
  document.addEventListener("visibilitychange",sync);
  canvas.addEventListener("webglcontextlost",onFailure);
  return ()=>{
    observer.disconnect();cancelAnimationFrame(frame);
    document.removeEventListener("visibilitychange",sync);
    canvas.removeEventListener("webglcontextlost",onFailure);
    scene.traverse(obj=>obj.geometry?.dispose());
    for(const material of [gold,rim,ink,glass,led]) material.dispose();
    renderer.dispose();
  };
}
