export const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
export const follow=(a,b,dt,tau=.1)=>a+(b-a)*(1-Math.exp(-dt/tau));
export const timing={attack:.1,release:.34,refractory:.25,fade:.45};
export function rhythm(){
  const r={energy:0,bass:0,mid:0,treble:0,rms:0,confidence:0,bpm:0,beat:false};
  let since=10,previous=0;
  return (s,dt)=>{
    const active=s?.available;
    for(const band of bands){
      const value=active?clamp(s[band]||0,0,1):0;
      r[band]=follow(r[band],value,dt,value>r[band]?timing.attack:timing.release);
    }
    r.energy=clamp(r.rms*2+r.bass*.45+r.mid*.2+r.treble*.15,0,1);
    since+=dt;
    const edge=active?s.transient||0:0;
    r.beat=since>=timing.refractory && edge>.09 && edge>previous+.025;
    previous=edge;
    if(r.beat){
      if(since<1){
        const bpm=60/since;
        r.confidence=clamp(r.confidence+(Math.abs(bpm-r.bpm)<10?.26:-.12),0,1);
        r.bpm=r.confidence>.4?r.bpm*.8+bpm*.2:bpm;
      }
      since=0;
    }
    if(since>1) r.confidence=0;
    return r;
  };
}
const bands=["bass","mid","treble","rms"];
// eye height, brow slope, smile, lean, arm lift, knee lift, antenna, LED colour, motif
export const faces={
 HURT:[.08,-.62,-1.1,.14,1.7,.15,-.65,0xffafa4,"!"],
 CRYING:[.74,-.46,-1.2,-.09,.12,.03,-.72,0x98deff,"💧"],
 IDLE:[1,0,.15,0,0,0,0,0xabf5de,"·"],
 CURIOUS:[1.13,.22,.2,.12,.4,.06,.3,0xa1ecee,"?"],
 HAPPY:[.72,.18,1,.06,.7,.15,.1,0xffdea2,"✦"],
 EXCITED:[1.22,.1,.85,-.08,1.9,.26,-.1,0xffb981,"★"],
 LAUGHING:[.13,.18,1,.14,1,.22,-.25,0xffc797,"✧"],
 SMILING:[.1,.06,.92,-.1,.26,.02,.13,0xffb8c4,"♥"],
 VIBING:[.6,.15,.53,.04,.45,.13,.12,0x90eee7,"♪"],
 SINGING:[.43,.22,.88,-.04,1.35,.12,-.14,0xffdfa6,"♫"],
 DANCING:[.83,.25,.9,-.06,.8,.2,-.2,0xbfe5ff,"♫"],
 CHILL:[.38,.02,.42,.09,.12,.04,.2,0x92ded9,"♩"],
 SLEEPY:[.23,-.05,-.1,-.13,.05,.03,-.25,0xc1baf4,"z"],
 SLEEPING:[.06,0,.04,-.31,0,.04,-.34,0x9faad9,"Z"],
 SURPRISED:[1.38,.26,0,.05,1.45,.26,.35,0xffe7be,"!"],
 CONFUSED:[.8,-.32,-.23,.19,.62,.06,.4,0xd5c6fa,"?"],
 THINKING:[.7,.31,-.04,-.11,.58,.08,.33,0xb3dfff,"·"],
 ANNOYED:[.58,-.4,-.6,.06,.9,.1,-.23,0xffb695,"!"],
 GRUMPY:[.41,-.54,-.9,-.07,1.2,.02,-.3,0xff9b89,"✶"],
 DIZZY:[.85,.56,-.25,.16,1.1,.19,-.2,0xffdc8b,"★"],
 EMBARRASSED:[.34,.23,.54,.16,.33,.07,-.15,0xffadc0,"♡"],
 CELEBRATING:[.83,.23,1,0,2.3,.21,.3,0xffda83,"✦"],
 BORED:[.42,-.09,-.38,.1,.14,.01,-.2,0xaecbd6,"…"],
 PROUD:[.7,-.17,.65,-.08,.68,.11,.25,0xf6dc95,"☆"],
 PLAYFUL:[.88,.36,.78,.13,1,.18,.04,0xffbfaa,"✧"],
 FOCUSED:[.76,-.23,.05,.02,.23,.08,.16,0x94e9ff,"♬"],
 AMAZED:[1.31,.18,.28,-.14,1.56,.2,.38,0xffdfad,"✦"],
 MUSIC_REQUEST:[1.02,.29,.68,.09,1.25,.13,.18,0xf9cd99,"♫"],
 TALKING:[.9,.13,.36,.04,.41,.08,.07,0xbafbef,"♪"]
};
// Presets mix lateral travel, lift, roll, arm swing, stepping and antenna flex.
export const dances={
 sing:[.12,.14,.105,.78,.15,.17],
 sway:[.13,.03,.12,.15,.04,.08],bob:[0,.13,.02,.15,.06,.12],
 sideStep:[.25,.1,.07,.44,.26,.12],bounce:[0,.22,.09,.65,.18,.16],
 groove:[.08,.08,.06,.3,.07,.42],disco:[.13,.1,.17,1.3,.16,.2],
 spin:[.05,.13,.05,.72,.12,.16],guitar:[.05,.06,.19,1,.08,.1],
 robot:[.1,.06,.09,.86,.11,.06],shuffle:[.18,.09,.11,.43,.3,.16],
 moonwalk:[.23,.035,.14,.2,.23,.14],piano:[.095,.03,.08,.31,.025,.07],
 chill:[.08,.06,.07,.18,.04,.08],bass:[0,.24,.08,.36,.25,.24],
 wave:[.07,.09,.08,1.4,.12,.14],clap:[.03,.07,.04,1,.08,.05],
 jump:[.02,.29,.05,1.5,.24,.25],float:[.12,.14,.06,.42,.02,.13],
 christmas:[.18,.16,.13,.89,.2,.24],cinema:[.14,.055,.1,.34,.05,.11]
};
export function showMicrophone(performance,singing){
  return performance ? performance.mic===true : singing;
}

// Four beats of footwork, eight on the mic, then twelve to dance.
export function singingAt(beat, style){
  const bar=beat%24;
  return style!=="spin" && bar>=4 && bar<12;
}
export function playlist(song){
  const text=[song?.title,song?.genre,song?.tags,song?.moods,song?.energy].join(" ");
  if(/christmas|noel|giáng sinh/i.test(text)) return ["christmas","wave","jump","clap"];
  if(/piano|classical|acoustic/i.test(text)) return ["piano","sway","cinema"];
  if(/chill|lofi|ambient|cinematic/i.test(text)||song?.bpm<80) return ["chill","float","cinema"];
  if(/rock|metal|guitar/i.test(text)) return ["guitar","bob","spin"];
  if(/phonk|edm|high|bass/i.test(text)||song?.bpm>128) return ["bass","robot","shuffle","jump","spin"];
  return ["sideStep","groove","disco","bounce","moonwalk","wave","clap","sway"];
}
export function dance(out,name,p){
  const [travel,rise,roll,swing,step,flex]=dances[name];
  const w=Math.sin(p),b=Math.cos(p*2),s=name==="robot"?Math.tanh(5*w):w;
  out.x=travel*s;
  out.y=rise*(name==="float"?1+Math.sin(p*.5):1-b)*.5;
  out.z=roll*s;
  out.arm=swing*(name==="guitar"?Math.sin(4*p):name==="clap"?b:s);
  out.knee=step*(name==="shuffle"?Math.sin(2*p):name==="moonwalk"?-Math.cos(p):w);
  out.flex=flex*Math.sin(p*2+.5);
  out.turn=name==="spin"?Math.PI*(1-Math.cos(p*.5)):0;
  out.lift=name==="wave"||name==="disco"?1.4:name==="jump"?1:0;
  out.front=name==="clap"||name==="guitar"?1:0;
}
export function physics(v,dt,w,h){
  // Substeps keep springs stable on low refresh displays.
  while(dt>0){
    const d=Math.min(.008,dt);dt-=d;
    if(v.drag){
      v.vx+=((v.tx-v.x)*540-v.vx*42)*d;
      v.vy+=((v.ty-v.y)*540-v.vy*42)*d;
    }else{
      v.vx*=Math.exp(-5*d);
      v.vy+=1250*d;
    }
    v.x=clamp(v.x+clamp(v.vx,-850,850)*d,-w,w);
    v.y=clamp(v.y+clamp(v.vy,-700,700)*d,-h,0);
    if(!v.drag && v.y===0){
      if(v.vy>95){v.squash=.12;v.vy*=-.22;}
      else v.vy=0;
    }
    v.squash*=Math.exp(-12*d);
  }
}
