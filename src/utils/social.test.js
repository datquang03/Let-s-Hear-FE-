import { test } from "node:test";
import assert from "node:assert/strict";
import { mentionCount, queryAt, insertMention, resolvedTags, tag } from "./mentions.js";
import { chime, claim, level, readSettings } from "./notificationSound.js";

test("settings migrate disabled legacy accounts and clamp invalid levels", () => {
  const settings = readSettings(null,"off");
  assert.equal(settings.enabled,false);
  assert.equal(level(settings,false),0);
  assert.equal(readSettings("{").volume,.25);
  assert.equal(readSettings('{"volume":2}').volume,1);
  assert.equal(readSettings('{"volume":0}').volume,0);
});
test("only reduce notification gain while playing; mute takes precedence", () => {
  const settings = readSettings(null);
  assert.equal(level(settings,false),.25);
  assert.equal(level(settings,true),.125);
  assert.equal(level({...settings,reduceWhilePlaying:false},true),.25);
  assert.equal(level({...settings,muteWhilePlaying:true},true),0);
});
test("burst ids are consumed even when silent and storage is bounded", () => {
  let state = claim(null,"first",0);
  assert.ok(state.ring);
  assert.equal(claim(state,"first",1500),null);
  state = claim(state,"second",1199);
  assert.equal(state.ring,false);
  assert.equal(claim(state,"second",9999),null);
  assert.ok(claim(state,"third",1200).ring);
  for (let i=0;i<300;i++) state = claim(state,String(i),2000+i);
  assert.equal(state.ids.length,128);
  assert.equal(claim(state,undefined,5000),null);
});
test("two notes have separate envelopes, stop within 700ms and disconnect", () => {
  const nodes = [];
  let disconnected = 0;
  const ctx = { currentTime:0, createOscillator() {
    const node = { frequency:{}, connect:g=>g, start(){}, stop(t){ assert.ok(t<.7); }, disconnect(){ disconnected++; } };
    nodes.push(node);
    return node;
  }, createGain:()=>({ connect(){},disconnect(){disconnected++;},gain:{
    setValueAtTime(){},linearRampToValueAtTime(v){assert.ok(v>0 && v<=.04);},exponentialRampToValueAtTime(){}
  }}) };
  chime(ctx,.25);
  assert.equal(nodes.length,2);
  nodes.forEach(node => node.onended());
  assert.equal(disconnected,4);
});
test("no autocomplete on emails, URLs, empty, oversized or double at-sign", () => {
  for (const value of ["a@minh","@","@@foo","https://test.vn/@an","www.test.vn/?q=@an","@"+"a".repeat(31)])
    assert.equal(queryAt(value,value.length),null);
  assert.equal(mentionCount("a@foo https://test.vn/@an"),0);
});
test("Unicode caret, spaces and punctuation preserve surrounding text", () => {
  const value = "🎧 @Nguyễn M, nghe nhé!";
  const range = queryAt(value,value.indexOf(","));
  assert.equal(range.q,"Nguyễn M");
  const result = insertMention(value,range,"Nguyễn Minh");
  assert.equal(result.text,"🎧 @{Nguyễn Minh}, nghe nhé!");
  assert.equal(result.caret,result.text.indexOf(","));
  assert.equal(tag("an.tran_01"),"@an.tran_01");
  assert.equal(tag("Mai Anh"),"@{Mai Anh}");
});
test("five distinct names and 2000 UTF-16 code units", () => {
  const value = "@a @b @c @d @e @a @x";
  assert.equal(mentionCount(value),6);
  const range = queryAt(value,value.length);
  assert.ok(insertMention(value,range,"f").error);
  assert.ok(insertMention(value,range,"a").text);
  assert.ok(insertMention("@a"+"b".repeat(1998),{start:0,end:2},"abc").error);
});
test("only use valid server spans and preserve emoji, old comments, repeats", () => {
  const text = "🎵 @An @An";
  const a = { user:"id", username:"An", start:3,end:6 };
  const b = {...a,start:7,end:10};
  assert.deepEqual(resolvedTags(text),[]);
  assert.deepEqual(resolvedTags(text,[b,null,{...a,start:-1},{...a,end:100},{...a,username:"Foo"},a,a]),[a,b]);
});

test("completing a braced name consumes its closing brace once", () => {
  const text = "@{Minh}!";
  const result = insertMention(text,queryAt(text,6),"Minh An");
  assert.equal(result.text,"@{Minh An}!");
});
