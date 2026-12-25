import test from "node:test";
import assert from "node:assert/strict";
import {singingAt, dance, faces,showMicrophone} from "./rayMotion.js";

test("local vocal phrases use a mic without overriding server props",()=>{
  assert.equal(showMicrophone(null,singingAt(6,"sway")),true);
  assert.equal(showMicrophone(null,singingAt(14,"sway")),false);
  assert.equal(showMicrophone({mic:false},true),false);
  assert.equal(showMicrophone({},true),false);
  assert.equal(showMicrophone({mic:true},true),true);
});

test("RAY alternates dance and mic phrases without singing through spins",()=>{
  for(const start of [0,24,48]){
    assert.equal(singingAt(start+3.99,"sway"),false);
    assert.equal(singingAt(start+4,"sway"),true);
    assert.equal(singingAt(start+11.99,"sway"),true);
    assert.equal(singingAt(start+12,"sway"),false);
    assert.equal(singingAt(start+6,"spin"),false);
  }
  assert.ok(faces.SINGING);
  const pose={};
  dance(pose,"sing",Math.PI/2);
  assert.ok(pose.knee>0 && pose.arm>0 && pose.turn===0);
});
