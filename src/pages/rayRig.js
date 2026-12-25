import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {follow,faces} from "./rayMotion";

export function buildRig(canvas,lite){
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:!lite});
  if(!gl) return;
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:!lite});
  function quality(low){
    renderer.setPixelRatio(Math.min(devicePixelRatio,low?1:1.5));
    renderer.setSize(low?156:248,low?127:202,false);
  }
  quality(lite);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-3.1,3.1,2.9,-2.15,.1,30);
  camera.position.z=9;
  const body=new T.Group(),sun=new T.DirectionalLight(0xffedce,3.2);
  sun.position.set(-3,5,4);
  scene.add(body,new T.HemisphereLight(0xfff4dd,0x8a729a,2.2),sun);
  const mat=(color,metalness=.25)=>new T.MeshPhongMaterial({color,shininess:28+metalness*64,specular:0x595144});
  const gold=mat(0xe3b372,.52),ink=mat(0x211f29),rim=mat(0xffe4ab),glass=mat(0x10222c);
  const led=new T.MeshBasicMaterial({color:0xaffff1}),tint=new T.Color();
  function place(obj,x,y,z,parent=body,name="body"){
    obj.position.set(x,y,z);obj.name=name;parent.add(obj);return obj;
  }
  const pivot=(x,y,z,name)=>place(new T.Group(),x,y,z,body,name);
  const box=(w,h,d,r,m,...args)=>place(new T.Mesh(new RoundedBoxGeometry(w,h,d,lite?1:2,r),m),...args);
  const ball=(r,m,...args)=>place(new T.Mesh(new T.SphereGeometry(r,14,10),m),...args);
  const disk=(r,m,...args)=>place(new T.Mesh(new T.CylinderGeometry(r,r,.11,28),m),...args).rotateX(Math.PI/2);
  box(3.42,2.04,1.12,.35,gold,0,0,0);
  const screen=pivot(-.43,0,.5);
  box(2.19,1.44,.25,.25,rim,0,0,0,screen);
  box(2.07,1.32,.28,.23,glass,0,0,.05,screen);
  const lips=[-2,-1,0,1,2].map(i=>box(.134,.074,.05,.03,led,i*.12,-.34,.21,screen));
  const sides=[-1,1].map(sign=>{
    const eye=box(.18,.35,.08,.075,led,sign*.42,.07,.21,screen);
    const brow=box(.34,.055,.06,.025,led,sign*.42,.41,.21,screen);
    const arm=pivot(sign*1.68,.14,0),leg=pivot(sign*.94,-.92,0);
    ball(.174,rim,0,0,0,arm);
    box(.17,.66,.2,.08,ink,0,-.35,0,arm);
    ball(.204,gold,0,-.72,0,arm);
    box(.23,.42,.3,.09,ink,0,-.16,0,leg);
    box(.56,.31,.63,.14,gold,sign*.04,-.39,.06,leg);
    box(.54,.11,.62,.05,ink,sign*.04,-.53,.06,leg);
    return {eye,brow,arm,leg,sign};
  });
  const knob=pivot(1.05,.37,.58,"knob");
  const dialHit=ball(.445,ink,0,0,.06,knob,"knob");
  dialHit.visible=false;
  disk(.34,ink,0,0,0,knob,"knob");
  disk(.26,rim,0,0,.09,knob,"knob");
  box(.05,.17,.04,.015,ink,0,.14,.16,knob,"knob");
  const speaker=pivot(1.05,-.38,.56,"speaker");
  for(let i=-2;i<=2;i++) box(.72-.04*i*i,.069,.06,.026,ink,0,i*.12,0,speaker,"speaker");
  const antenna=pivot(.74,.93,0,"antenna");
  ball(.155,ink,0,0,0,antenna,"antenna");
  place(new T.Mesh(new T.CylinderGeometry(.035,.052,1.12,10),rim),0,.56,0,antenna,"antenna");
  ball(.15,gold,0,1.12,0,antenna,"antenna");
  const hit=ball(.215,ink,0,.64,0,antenna,"antenna");
  hit.scale.y=3.45;hit.visible=false;
  const cast=new T.Raycaster(),point=new T.Vector2();
  function pick(x,y){
    cast.setFromCamera(point.set(2*x-1,1-2*y),camera);
    const first=cast.intersectObject(body,true)[0];
    if(!first) return null;
    if(first.object.name==="body" && body.worldToLocal(first.point).y>.59) return "head";
    return first.object.name;
  }
  let dt=0;
  const ease=(a,b)=>follow(a,b,dt,.088);
  function draw(v,m,t,delta){
    dt=delta;
    const [height,angle,smile,lean,lift,knee,flex,color]=faces[v.face];
    const blink=t>0 && (t%4.7<.12 || (t%14.1>.24 && t%14.1<.34));
    const hang=v.air?Math.sin(t*9):0;
    const tilt=v.tilt;
    body.rotation.x=ease(body.rotation.x,.08+v.lookY*.17);
    body.rotation.y=ease(body.rotation.y,-.13+v.lookX*.38+m.turn);
    body.rotation.z=ease(body.rotation.z,lean+tilt+m.z+(v.face==="DIZZY"?.14*Math.sin(t*10):0));
    body.position.x=ease(body.position.x,m.x);
    body.position.y=ease(body.position.y,m.y+.03*Math.sin(t*2)-v.squash*1.5+(v.face==="SLEEPING"?-.21:0));
    body.scale.set(1+v.squash,1-v.squash,1);
    antenna.rotation.z=ease(antenna.rotation.z,-.41+flex+m.flex+v.bend-tilt+.05*Math.sin(t*5));
    knob.rotation.z=ease(knob.rotation.z,v.dial);
    speaker.scale.y=ease(speaker.scale.y,1+v.energy*.09);
    led.color.lerp(tint.setHex(color),1-Math.exp(-dt*6));
    for(const {eye,brow,arm,leg,sign:s} of sides){
      eye.position.x=ease(eye.position.x,s*.42+v.lookX*.22+lean*.26);
      eye.position.y=ease(eye.position.y,.07-v.lookY*.14+angle*.07);
      eye.scale.y=ease(eye.scale.y,blink || (s<0 && v.face==="PLAYFUL")?.06:height);
      eye.rotation.z=ease(eye.rotation.z,s*angle+(v.face==="DIZZY"?Math.sin(t*10):0));
      brow.rotation.z=ease(brow.rotation.z,s*angle);
      brow.position.y=ease(brow.position.y,.36+height*.06+(v.face==="CONFUSED"?s*.09:0));
      arm.rotation.z=ease(arm.rotation.z,s*(.3+lift+(s>0?m.lift:0))+m.arm*.64+hang*.45);
      arm.position.x=ease(arm.position.x,s*(1.68-m.front*.28));
      arm.rotation.x=ease(arm.rotation.x,-.18-m.front-.3*hang);
      leg.rotation.z=ease(leg.rotation.z,s*(.06+knee)+hang*.48-m.knee);
      leg.rotation.x=ease(leg.rotation.x,s*m.knee*2.6);
      leg.position.y=ease(leg.position.y,-.92+Math.max(0,s*m.knee)+(v.face==="SLEEPING"?.27:0));
    }
    for(let i=0;i<5;i++){
      const x=(i-2)*.5,l=lips[i];
      l.position.y=ease(l.position.y,-.34+x*x*smile*.12);
      l.rotation.z=ease(l.rotation.z,x*smile*.64);
      l.scale.y=ease(l.scale.y,1+(1-x*x)*(v.speaking?2+Math.sin(t*19)*1.6:v.face==="SURPRISED"?2.6:0));
    }
    renderer.render(scene,camera);
  }
  return {draw,pick,quality,dispose(){
    scene.traverse(o=>o.geometry?.dispose());
    for(const material of [gold,rim,ink,glass,led]) material.dispose();
    renderer.dispose();
  }};
}
