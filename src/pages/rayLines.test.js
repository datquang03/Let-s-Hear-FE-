import test from "node:test";
import assert from "node:assert/strict";
import {filterProfanity,lineBank,lines} from "./rayLines.js";

test("39 groups with Vietnamese word boundaries and case-insensitive filtering",()=>{
  assert.equal(Object.keys(lines).length,39);
  assert.equal(filterProfanity("Má MÉ đù, VÃI vl quãi"),"trời trời trời, quá trời quá trời quá trời");
  assert.equal(filterProfanity("máy mái mát đùa méo"),"máy mái mát đùa méo");
  for(const line of Object.values(lines).flat()) assert.ok(line.trim() && !line.includes("|"));
});
test("cooldown, force and history are local to one mascot",()=>{
  let time=0;
  const pick=lineBank(()=>0,()=>time);
  const config={reactionChance:0,suffixChance:0,profanityEnabled:false};
  const first=pick("grab",config);
  assert.equal(first,"Ơ trời, bay rồi!");
  assert.equal(lineBank(()=>0,()=>0)("grab",config),first);
  time=1799;
  assert.equal(pick("drag"),null);
  time=1800;
  assert.notEqual(pick("grab",config),first);
  assert.ok(pick("grab",{force:true}));
  assert.equal(pick("grab",{force:true,slangEnabled:false}),"Cất cánh nào!");
});
test("zero profanity and no doubled emoticons even with forced decorations",()=>{
  const pick=lineBank(()=>0);
  const text=pick("grab",{profanityLevel:0,reactionChance:1,suffixChance:1});
  assert.equal(text,filterProfanity(text));
  assert.equal(text.match(/[:=][v)]+/g)?.length,1);
});
