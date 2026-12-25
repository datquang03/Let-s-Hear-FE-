import {useId} from "react";
import {AudioLines} from "lucide-react";

export default function RoomEffects({effects,update,player}){
  const id=useId();
  return <>
    <button aria-label="Hiệu ứng sân khấu" title="Hiệu ứng sân khấu" popoverTarget={id}><AudioLines size={19}/></button>
    <section className="cin-settings" id={id} popover="auto" aria-label="Hiệu ứng sân khấu" data-lenis-prevent>
      <header>Hiệu ứng sân khấu<button popoverTarget={id} popoverTargetAction="hide" aria-label="Đóng">×</button></header>
      <label className="cin-volume">Âm lượng cá nhân<input type="range" min="0" max="1" step=".01" value={player.muted?0:player.volume} onChange={e=>player.changeVolume(e.target.valueAsNumber)}/></label>
      <label>Chế độ<select value={effects.mode} onChange={e=>update({mode:e.target.value})}>
        {["Aurora Spectrum","Orbital Pulse","Liquid Waveform","Particle Resonance","Minimal Studio"].map((name,i)=><option key={name} value={i}>{name}</option>)}
      </select></label>
      {Object.entries({power:"Cường độ",light:"Ánh sáng",density:"Mật độ hạt"}).map(([key,label])=>
        <label key={key}>{label}<input type="range" min="0" max="1" step=".05" value={effects[key]} onChange={e=>update({[key]:e.target.valueAsNumber})}/></label>)}
      <label>Chất lượng<select value={effects.quality} onChange={e=>update({quality:e.target.value})}>
        <option value="auto">Tự động</option><option value="2">Cao</option><option value="1">Cân bằng</option><option value="0">Thấp</option>
      </select></label>
      {Object.entries({album:"Màu theo bìa nhạc",ray:"Hiện RAY",reduce:"Giảm chuyển động"}).map(([key,label])=>
        <label key={key}>{label}<input type="checkbox" checked={effects[key]} onChange={e=>update({[key]:e.target.checked})}/></label>)}
    </section>
  </>;
}
