import test from "node:test";
import assert from "node:assert/strict";
import {smoothStudioBands} from "../components/studio/studioBands.js";
import {createRoomAnalysis,createPainter} from "./roomSpectrum.js";

function signal(rate=48000){
  return {available:true,hzPerBin:rate/2048,spectrum:new Uint8Array(1024),
    waveform:new Uint8Array(2048).fill(128),rms:.12,transient:0};
}
test("Room meter separates seven bands at different sample rates",()=>{
  for(const rate of [44100,48000,96000]){
    for(const [band,hz] of Object.entries({subBass:44,bass:115,lowMid:355,mid:1050,highMid:3100,presence:5100,treble:15600})){
      const raw=signal(rate);
      raw.spectrum[Math.round(hz/raw.hzPerBin)]=255;
      smoothStudioBands(raw,.1);
      const result=createRoomAnalysis()(raw,true,.1);
      assert.ok(result[band]>0,band);
      if(band!=="bass") assert.equal(result.bass,0);
      if(band!=="treble") assert.equal(result.treble,0);
    }
  }
});
test("Room analysis tracks peaks, transients, slow release and missing data",()=>{
  const read=createRoomAnalysis(),raw=signal();
  raw.waveform[101]=32;
  raw.bassBand=.7;
  const first=read(raw,true,.05);
  const initial=first.bass;
  assert.equal(first.peak,.75);
  assert.ok(first.transient>0 && first.energy>0);
  raw.bassBand=0;
  assert.ok(read(raw,true,.05).bass>initial*.5);
  const paused=read(raw,false,.05);
  assert.equal(paused.isPlaying,false);
  assert.equal(paused.analysisAvailable,false);
  assert.equal(paused.frequencyData,null);
  assert.equal(read(null,true,.05).waveform,null);
});
test("Every canvas mode draws finite coordinates at each quality tier",()=>{
  let marks=0;
  const gradient={addColorStop(){}};
  const check=(...args)=>{marks++;assert.ok(args.every(Number.isFinite));};
  const paint=createPainter({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
    save(){},restore(){},beginPath(){},stroke(){},fill(){},translate:check,scale:check,
    clearRect:check,fillRect:check,arc:check,moveTo:check,lineTo:check,quadraticCurveTo:check,ellipse:check});
  for(const rate of [32000,48000]){
    const raw=signal(rate);
    raw.spectrum.fill(90);
    smoothStudioBands(raw,.05);
    const frame=createRoomAnalysis()(raw,true,.05);
    for(const mode of [0,1,2,3,4]) for(const tier of [0,1,2]){
      marks=0;
      paint(frame,600,270,10,.02,{mode,power:.7,density:1,light:1},tier,"red","green");
      assert.ok(marks>30);
    }
  }
});
