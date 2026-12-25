// Read-only adapter over the shared Studio meter (capture or decoded PCM).
const bands=["sub","bassBand","lowMid","middle","highMid","presence","high"];
const names=["subBass","bass","lowMid","mid","highMid","presence","treble"];
export function createRoomAnalysis(){
  const ceiling=new Float32Array(7).fill(.45);
  let baseline=0,previous=0,refractory=0;
  const frame={energy:0,rms:0,peak:0,transient:0};
  return (raw,playing,dt)=>{
    frame.isPlaying=playing;
    frame.analysisAvailable=!!(playing && raw?.available && raw.spectrum && raw.waveform);
    frame.frequencyData=frame.analysisAvailable?raw.spectrum:null;
    frame.waveform=frame.analysisAvailable?raw.waveform:null;
    frame.hz=raw?.hzPerBin||1;
    let peak=0;
    if(frame.waveform) for(const sample of frame.waveform) peak=Math.max(peak,Math.abs(sample-128)/128);
    frame.peak=peak;
    frame.rms=frame.analysisAvailable?raw.rms:0;
    const low=frame.analysisAvailable?raw.bassBand||0:0;
    baseline+=(low-baseline)*(1-Math.exp(-dt*3));
    refractory-=dt;
    const attack=refractory<=0 && low>baseline+.08 && low-previous>.025;
    if(attack) refractory=.19;
    previous=low;
    frame.transient=frame.analysisAvailable?Math.max(raw.transient||0,attack?low-baseline:0,frame.transient*Math.exp(-dt*9)):0;
    for(let i=0;i<7;i++){
      const amp=frame.analysisAvailable?raw[bands[i]]||0:0;
      ceiling[i]+=(Math.max(.12,amp)-ceiling[i])*(1-Math.exp(-dt*(amp>ceiling[i]?7:.5)));
      const before=frame[names[i]]||0;
      const target=Math.min(1,amp/(.08+ceiling[i]*1.12));
      frame[names[i]]=before+(target-before)*(1-Math.exp(-dt*(target>before?44:7)));
    }
    frame.energy=Math.min(1,.15*frame.subBass+.24*frame.bass+.2*frame.lowMid+.18*frame.mid+
      .09*frame.highMid+.07*frame.presence+.07*frame.treble+frame.rms*.45);
    return frame;
  };
}

const tau=Math.PI*2;
export function createPainter(ctx){
  const bins=new Float32Array(161),peaks=new Float32Array(161);
  let gradient,halo,lastColor;
  function spline(n,w,y){
    ctx.beginPath();
    let x=0,v=y(0);
    ctx.moveTo(x,v);
    for(let i=1;i<=n;i++){
      const next=w*i/n,b=y(i);
      ctx.quadraticCurveTo(x,v,(x+next)/2,(v+b)/2);
      x=next;v=b;
    }
    ctx.lineTo(x,v);ctx.stroke();
  }
  return (s,w,h,t,dt,settings,tier,color,side)=>{
    const mode=Number(settings.mode),n=mode===4?32+tier*16:96+32*tier;
    const power=settings.power,cy=h/2,cx=w/2;
    const key=color+side+" "+w+" "+h;
    if(lastColor!==key){
      lastColor=key;
      gradient=ctx.createLinearGradient(0,0,w,0);
      for(const [x,c] of [[0,"transparent"],[.12,side],[.36,color],[.58,"#fff6e1"],[.87,color],[1,"transparent"]]) gradient.addColorStop(x,c);
      halo=ctx.createRadialGradient(0,0,0,0,0,1);
      halo.addColorStop(0,color);halo.addColorStop(1,"transparent");
    }
    if(mode===0 && s.analysisAvailable && tier>0){
      ctx.globalCompositeOperation="destination-out";
      ctx.fillStyle="#000";
      ctx.globalAlpha=1-Math.exp(-dt*60);
      ctx.fillRect(0,0,w,h);
      ctx.globalCompositeOperation="source-over";
    }else ctx.clearRect(0,0,w,h);
    ctx.globalAlpha=settings.light*(.12+s.energy*.22+s.transient*.12);
    ctx.fillStyle=halo;
    ctx.save();
    ctx.translate(cx,cy);
    ctx.scale(cx*(.82+s.bass*.17),cy*(.8+s.mid*.19));
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
    ctx.strokeStyle=ctx.fillStyle=gradient;ctx.lineCap="round";
    if(!s.analysisAvailable){
      ctx.globalAlpha=settings.light*(.12+.035*Math.sin(t));ctx.lineWidth=1.2;
      ctx.beginPath();ctx.ellipse(cx,cy,w*.46,h*.26,.08*Math.sin(t*.35),0,tau);ctx.stroke();
      return;
    }
    const data=s.frequencyData;
    for(let i=0;i<=n;i++){
      const a=Math.max(1,Math.floor(30*650**(i/(n+1))/s.hz));
      const b=Math.min(data.length,Math.max(a+1,Math.ceil(30*650**((i+1)/(n+1))/s.hz)));
      let sum=0;
      for(let j=a;j<b;j++) sum+=data[j]*data[j];
      const value=Math.sqrt(sum/Math.max(1,b-a))/255;
      bins[i]+=(value-bins[i])*(1-Math.exp(-dt*(value>bins[i]?38:11)));
      peaks[i]=Math.max(bins[i],peaks[i]-dt*.42);
    }
    const scale=h*power;
    if(mode===1){
      const r=Math.min(w,h)*(.39+.018*s.bass*power);
      ctx.globalAlpha=.35;ctx.lineWidth=1+2*s.energy;
      for(const size of [r-5,r+8+s.transient*26*power]){
        ctx.beginPath();ctx.arc(cx,cy,size,0,tau);ctx.stroke();
      }
      for(let i=0;i<n;i++){
        const a=i*tau/n,b=bins[Math.abs(n-i*2)];
        const len=scale*.072*b*(.6+s.energy);
        ctx.lineWidth=1.2+b*2;ctx.globalAlpha=.24+b*.73;
        ctx.beginPath();ctx.moveTo(cx+r*Math.cos(a),cy+r*Math.sin(a));
        ctx.lineTo(cx+(r+len)*Math.cos(a),cy+(r+len)*Math.sin(a));ctx.stroke();
      }
    }else if(mode===4){
      const step=w/n;
      ctx.globalAlpha=.86;
      for(let i=0;i<n;i++){
        const size=scale*.5*bins[i];
        ctx.fillRect(i*step,cy-size/2,step*.66,size);
        ctx.fillRect(i*step,cy-scale*.25*peaks[i]-4,step*.66,2);
      }
    }else if(mode!==3){
      for(let layer=0;layer<3+tier;layer++){
        ctx.lineWidth=layer===0?5:1.35;
        ctx.globalAlpha=layer===0?.1:.28+.11*layer;
        spline(n,w,i=>{
          const u=i/n;
          if(mode===2){
            const sample=s.waveform[Math.floor(u*(s.waveform.length-1)*(.94-layer*.07))];
            return cy+(sample-128)/128*scale*(.4+layer*.23)/(1+s.peak)+(layer-2)*5;
          }
          const b=bins[Math.round((1-Math.abs(2*u-1))*n)];
          const flow=Math.sin(t*.74+u*8+layer*.62)*(.14*s.bass+.08*b);
          return cy+scale*(flow+(b-.4)*(.09+s.mid*.14)*Math.cos(u*13-t+layer)+
            .022*s.treble*Math.sin(u*63+t*3)+.024*(layer-2));
        });
      }
    }
    const count=settings.density*(mode===3?220+tier*180:mode===4?0:20+tier*14);
    for(let i=0;i<count;i++){
      const age=(i*.618+t*(.11+.03*(i%4)))%1;
      const angle=i*2.4+s.mid*Math.sin(t+i)*.46;
      const radius=.11+age*.42+power*(s.bass*.12+bins[i%n]*.07);
      ctx.globalAlpha=Math.sin(age*Math.PI)*(.2+.72*s.treble);
      ctx.beginPath();ctx.arc(cx+w*radius*Math.cos(angle),cy+h*radius*Math.sin(angle),.55+power*(s.treble+bins[i%n])*1.65,0,tau);ctx.fill();
    }
  };
}
