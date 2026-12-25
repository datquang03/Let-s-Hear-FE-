import {test} from "node:test";
import assert from "node:assert/strict";
import {faces,dances,dance,playlist,rhythm,physics} from "./rayMotion.js";
import {lines,lineBank} from "./rayLines.js";

test("RAY profiles have finite keyframes, complete gestures and distinct lines",()=>{
  assert.ok(Object.keys(faces).length>=25);
  assert.ok(Object.keys(dances).length>=20);
  assert.ok(new Set(Object.values(lines).flat()).size>=200);
  const pick=lineBank();
  for(const key in lines){
    const count=Math.min(9,new Set(lines[key]).size);
    const sample=Array.from({length:count},()=>pick(key,{force:true,reactionChance:0,suffixChance:0,profanityLevel:1}));
    assert.equal(new Set(sample).size,count);
  }
  for(const name in dances){
    const pose={};
    for(let p=0;p<16;p+=.1){
      dance(pose,name,p);
      assert.ok(Object.values(pose).every(Number.isFinite));
      assert.ok(Math.abs(pose.z)<=.21);
    }
  }
  assert.equal(playlist({genre:"piano"})[0],"piano");
  assert.equal(playlist({tags:["phonk"]})[0],"bass");
});
test("RAY settles inside bounds at different refresh rates",()=>{
  for(const fps of [15,30,60,120]){
    const v={x:0,y:0,vx:0,vy:0,tx:500,ty:-210,drag:true,squash:0};
    for(let i=0;i<fps*4;i++){
      if(i===fps){v.drag=false;v.vx=-700;v.vy=-300;}
      physics(v,1/fps,90,55);
      assert.ok(Math.abs(v.x)<=90 && v.y<=0 && v.y>=-55);
    }
    assert.equal(v.y,0);
    assert.equal(v.vy,0);
  }
});
test("RAY smooths transients, rejects close beats and decays without audio",()=>{
  const sample=rhythm(),loud={available:true,bass:1,transient:.5,rms:.3};
  const first=sample(loud,.02);
  assert.ok(first.beat && first.energy<.4);
  sample(null,.05);
  assert.equal(sample(loud,.05).beat,false);
  for(let i=0;i<160;i++) sample(null,.02);
  assert.ok(first.energy<.001 && first.confidence===0);
});
