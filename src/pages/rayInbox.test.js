import test from "node:test";
import assert from "node:assert/strict";
import {isRayQuestion,rayInbox} from "./rayEngine.js";

const reply={roomId:"room",eventId:"123",message:"Hello",emotion:"VIBING",
  animation:"nod",reaction:"🎵",displayDurationMs:1500};

test("RAY requires a leading mention followed by a question",()=>{
  for(const text of ["@RAY","@ray  ","@RAY: hello","Hi @ray hi"]) assert.equal(isRayQuestion(text),false);
  for(const text of [" @ray tìm Pop","@RAY Who?","@Ray\nHi"]) assert.ok(isRayQuestion(text));
});

test("RAY validates, deduplicates for five minutes, queues and disposes",t=>{
  t.mock.timers.enable({apis:["setTimeout","Date"]});
  const life=new AbortController();
  const shown=[];
  const receive=rayInbox("room",p=>shown.push(p.eventId),life.signal);
  for(const invalid of [{eventId:" "},{message:" ".repeat(2)},{roomId:"other"},
    {message:"x".repeat(351)},{animation:"play"},{emotion:"other"},{reaction:"?"},{displayDurationMs:1499}]){
    assert.equal(receive({...reply,...invalid}),false);
  }
  assert.ok(receive(reply));
  assert.ok(receive({...reply}));
  receive({...reply,eventId:"second"});
  assert.deepEqual(shown,["123"]);
  t.mock.timers.tick(1500);
  assert.deepEqual(shown,["123","second"]);
  t.mock.timers.tick(298500);
  receive(reply);
  receive({...reply,eventId:"third"});
  life.abort();
  t.mock.timers.tick(5000);
  assert.equal(receive(reply),false);
  assert.deepEqual(shown,["123","second","123"]);
});
