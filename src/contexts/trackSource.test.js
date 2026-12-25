import test from "node:test";
import assert from "node:assert/strict";
import { setTrackSource } from "./trackSource.js";
import { createMixer } from "./normalization.js";

const r2 = "https://pub-"+"a".repeat(32)+".r2.dev/songs/u/test.mp3";
function player() {
  return {readyState: 1, removeAttribute(){this.crossOrigin = null;},
    set src(value){this.request = [value,this.crossOrigin];}};
}

test("Blob to R2 on the same Web Audio slot sets anonymous before src without deployment env", t=>{
  let connected = 0;
  t.after(()=>{delete globalThis.window; delete globalThis.AudioContext;});
  globalThis.window={AudioContext:class {
    state="running";
    createGain(){return {connect(){},gain:{setTargetAtTime(){}}};}
    createMediaElementSource(){connected++;return {connect(){}};}
  }};
  globalThis.AudioContext=globalThis.window.AudioContext;
  const audio=player(), mixer=createMixer();
  mixer.unlock();
  assert.equal(mixer.isConnected(audio),false);
  for(const url of ["https://example.public.blob.vercel-storage.com/songs/u/test.mp3",r2]){
    setTrackSource(audio,url);
    assert.deepEqual(audio.request,[url,"anonymous"]);
    assert.equal(mixer.apply(audio,-4),true);
    assert.equal(mixer.isConnected(audio),true);
  }
  assert.equal(connected,1);
});

test("custom origin accepts trailing slash, rejects lookalikes and S3 endpoints",()=>{
  const audio=player(), source="https://media.example.org/songs/u/test.mp3";
  setTrackSource(audio,source,"https://media.example.org/");
  assert.deepEqual(audio.request,[source,"anonymous"]);
  for(const url of [r2.replace(".dev/",".dev.example.org/"),r2.replace(".r2.dev",".r2.cloudflarestorage.com"),r2.replace("https:","http:")]){
    setTrackSource(audio,url);
    assert.deepEqual(audio.request,[url,null]);
  }
});
