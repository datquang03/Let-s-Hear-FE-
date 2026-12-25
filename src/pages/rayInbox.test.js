import test from "node:test";
import assert from "node:assert/strict";
import {askSavedRay,isRayQuestion,rayInbox,opinion,rayFailure,rayController,validRay} from "./rayEngine.js";

const reply={roomId:"room",eventId:"123",message:"Hello",emotion:"VIBING",
  animation:"nod",reaction:"🎵",displayDurationMs:1500};

const sing={...reply,eventId:"sing",emotion:"HAPPY",animation:"celebrate",reaction:undefined,
  startedAt:new Date(0).toISOString(),serverTime:new Date(500).toISOString(),displayDurationMs:4500,
  performance:{type:"sing",emotion:"SINGING",prop:"microphone",durationMs:10000,syncToBeat:true}};

test("V4 merges socket and HTTP across reconnects and preserves independent deadlines",t=>{
  t.mock.timers.enable({apis:["setTimeout","Date"],now:1000});
  const life=new AbortController(),states=[];
  const engine=rayController(state=>states.push(state));
  const show=p=>engine.respond(p.emotion,p.message,5,p.displayDurationMs,p.act);
  const receive=rayInbox("room",show,life.signal);
  receive({...sing,roomId:"elsewhere"});
  receive(sing);
  receive({...sing});
  life.abort();
  const next=new AbortController();
  rayInbox("room",show,next.signal)(sing);
  assert.equal(states.length,1);
  assert.equal(states[0].act.elapsed,1000);
  assert.equal(states[0].act.mic,true);
  t.mock.timers.tick(3500);
  assert.equal(states.at(-1).message,"");
  assert.equal(states.at(-1).emotion,"SINGING");
  t.mock.timers.tick(5500);
  assert.equal(states.at(-1),null);
  next.abort();
  engine.dispose();
});

test("V4 skips stale cards and actions, including time spent in the queue",t=>{
  t.mock.timers.enable({apis:["setTimeout","Date"],now:5000});
  const life=new AbortController(),shown=[];
  const receive=rayInbox("room",p=>shown.push(p),life.signal);
  receive({...sing,eventId:"late"});
  assert.equal(shown[0].displayDurationMs,0);
  assert.equal(shown[0].act.elapsed,5000);
  receive({...reply,eventId:"blocking",displayDurationMs:5000});
  receive({...sing,eventId:"waiting"});
  t.mock.timers.tick(5000);
  receive({...sing,eventId:"expired"});
  assert.deepEqual(shown.map(p=>p.eventId),["late","blocking"]);
  life.abort();
});

test("V4 allows only known performances, animations and props",()=>{
  const life=new AbortController(),shown=[];
  for(const [index,performance] of [{type:"play"},{type:"rap",animation:"kick"},{type:"sing",prop:"other"}].entries()){
    rayInbox("room",p=>shown.push(p),life.signal)({...reply,eventId:"bad"+index,performance});
  }
  assert.deepEqual(shown.map(p=>p.act),[null,null,null]);
  life.abort();
});

test("V4 keeps the V2 root whitelist and requires an explicit microphone",()=>{
  for(const animation of ["talk","wave","nod","celebrate"]) assert.ok(validRay({...reply,animation}));
  const types=["sing","dance","rap","jump","spin","laugh","wave","blush","dizzy","heart","sleep","celebrate"];
  for(const type of types){
    if(!["wave","celebrate"].includes(type)) assert.equal(validRay({...reply,animation:type}),false);
    for(const prop of [undefined,null,"microphone"]){
      const life=new AbortController();
      let shown;
      const performance={type,prop,intensity:.85,syncToBeat:true};
      rayInbox("room",p=>{shown=p;},life.signal)({...reply,eventId:type+"-"+prop,performance});
      life.abort();
      assert.equal(shown.act.type,type);
      assert.equal(shown.act.mic,prop==="microphone" && ["sing","rap"].includes(type));
      assert.equal(shown.act.intensity,.85);
      assert.equal(shown.act.syncToBeat,true);
    }
  }
});

test("reconnecting with clock skew never restarts an expired performance",t=>{
  t.mock.timers.enable({apis:["Date","setTimeout"],now:1000});
  const shown=[];
  const payload={...sing,eventId:"skew",performance:{type:"jump",durationMs:1800}};
  for(const offset of [900,1000]){
    const life=new AbortController();
    const receive=rayInbox("room",p=>shown.push(p),life.signal,"me",()=>offset);
    receive(payload);
    life.abort();
  }
  assert.equal(shown.length,1);
  assert.equal(shown[0].act,null);
  assert.equal(shown[0].displayDurationMs,2600);
  t.mock.timers.tick(301000);
  const life=new AbortController();
  rayInbox("room",p=>shown.push(p),life.signal,"me")(payload);
  assert.equal(shown.length,1);
  life.abort();
});

test("queue results are private, never retried and cannot dispatch playback or queue commands",async()=>{
  for(const [reason,expected] of [["host-only",/chủ phòng/],["no-card",/phù hợp/],
    ["full-or-duplicate",/đầy/],[null,null]]){
    const queueAction={added:!reason,reason};
    const event={...reply,messageId:"saved",eventId:"queue-"+reason,queueAction,
      cards:[{songId:"s"}],suggestedActions:["PLAY","PAUSE","NEXT","ADD"]};
    const calls=[],shown=[];
    const result=await askSavedRay(async id=>{calls.push(id);return event;},"room","saved");
    assert.deepEqual(calls,["saved"]);
    if(expected) assert.match(result.notice,expected);
    else assert.equal(result.notice,null);
    const life=new AbortController();
    const receive=rayInbox("room",p=>shown.push(p),life.signal);
    receive(event);
    receive(result.payload);
    life.abort();
    assert.equal(shown.length,1);
    assert.equal(shown[0].queueAction,undefined);
    assert.equal(shown[0].suggestedActions,undefined);
    assert.deepEqual(shown[0].cards,event.cards);
    assert.equal(shown[0].message,reply.message);
  }
});

test("queue notices use the matched ask response only",async()=>{
  const ask=async()=>({...reply,messageId:"saved",queueAction:{added:false,reason:"no-card",message:"Không có bài."}});
  assert.equal((await askSavedRay(ask,"room","saved")).notice,"Không có bài.");
  assert.equal(await askSavedRay(ask,"other","saved"),null);
  assert.equal(await askSavedRay(ask,"room","other"),null);
});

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

test("local RAY answers greetings and mood requests even with an empty queue",()=>{
  for(const greeting of ["ê mày","hi bro","chào bạn"])
    assert.match(opinion(null,"@RAY "+greeting),/Chào bạn/);
  assert.match(opinion(null,"@RAY giờ buồn quá nghe gì giờ"),/piano/);
  assert.match(opinion({title:"Reality",artist:"Lost Frequencies"},"@ray ai hát bài này?"),/Reality — Lost Frequencies/);
});

test("Local 2.0 distinguishes service failures and ignores unknown server text",()=>{
  const codes=["NOT_CONFIGURED","INVALID_RESPONSE","TIMEOUT","TRACK_CHANGED","INTERNAL"];
  const notices=codes.map(code=>rayFailure(503,"RAY_"+code));
  assert.equal(new Set(notices).size,5);
  assert.match(notices[3],/Bài hát đã thay đổi/);
  assert.match(rayFailure(503,"unknown"),/HTTP 503/);
  assert.match(rayFailure(409),/409/);
  assert.equal(rayFailure(403,"RAY_TIMEOUT"),rayFailure(403));
});
