import { useId } from "react";
import { RotateCcw, Pipette, X } from "lucide-react";
import { limits } from "./visualSettings";
import "./visual-studio.css";

const labels = { intensity:"Cường độ", speed:"Tốc độ chuyển động", glow:"Độ sáng", sensitivity:"Độ nhạy âm thanh" };
const colors = [["","Theo ảnh bìa"],["#84cdb7","Ngọc bích"],["#91b6ef","Xanh lam"],["#bc9beb","Tím"],["#e890a4","Hồng"],["#e2bc80","Champagne"]];
const names = { orbit:"Orbit", fluid:"Fluid", liquid:"Aurora", halo:"Spectrum", pure:"Minimal" };

export function OrbitRings({ ref }) {
  return <div ref={ref} className="celestial" aria-hidden="true">
    <div className="celestial-ring outer"><i className="celestial-trail"/></div>
    <div className="celestial-ring middle"><i/><i/><i/></div>
    <div className="celestial-ring inner"><i className="celestial-trail"/></div>
  </div>;
}

export default function VisualStudio({ mode, values, quality, change, setQuality, reset, preview, cover, status, reduced, saved, children, closeRef, close }) {
  const id = useId();
  return <>
    <header><div><small>LET'S HEAR / LISTENING STUDIO</small><h2>Visual Studio</h2></div>
      <button ref={closeRef} type="button" className="studio-icon" onClick={close} aria-label="Đóng bảng"><X size={20}/></button>
    </header>
    <div className="vs-scroll">
      <div ref={preview} className="vs-preview" data-mode={mode} aria-hidden="true">
        {mode === "orbit" ? <OrbitRings/> : mode !== "pure" && <canvas key={mode} width="640" height="320"/>}
        {cover ? <img src={cover} alt=""/> : <span>♫</span>}
        <b>{names[mode]}</b>
      </div>
      {children}
      <p className="vs-status" role="status">{reduced ? "Thiết bị đang bật Giảm chuyển động." : status}</p>
      {mode !== "pure" && <section>
        <h3>Chuyển động & ánh sáng</h3>
        {Object.entries(labels).map(([key,label]) => {
          const [min,max] = limits[key];
          const value = values[key];
          const text = key === "speed" ? (value/100).toFixed(2)+"×" : value+"%";
          return <label key={key} className="vs-slider">
            <span>{key === "speed" && mode === "halo" ? "Tốc độ phản hồi" : label}</span><output htmlFor={id+key}>{text}</output>
            <input id={id+key} type="range" min={min} max={max} step="5" value={value} aria-valuetext={text}
              onChange={e => change({ [key]:e.target.valueAsNumber })}/>
          </label>;
        })}
      </section>}
      <section>
        <h3>Bảng màu</h3>
        <div className="vs-colors">
          {colors.map(([color,name]) => <button key={name} aria-label={name} title={name} style={{"--swatch":color || "var(--studio-ink)"}}
            aria-pressed={values.color === color} onClick={() => change({color})}>{!color && "Tự động"}</button>)}
          <label title="Màu tùy chỉnh" style={{"--swatch":values.color || "var(--studio-ink)"}}><Pipette size={16}/>
            <input type="color" aria-label="Màu tùy chỉnh" value={values.color || "#c5a678"} onChange={e => change({color:e.target.value})}/></label>
        </div>
      </section>
      <section>
        <h3>Hiệu năng · mọi chế độ</h3>
        <div className="vs-quality">
          {[["eco","Tiết kiệm"],["auto","Tự động"],["high","Chất lượng cao"]].map(([key,name]) =>
            <button key={key} aria-pressed={quality===key} onClick={() => setQuality(key)}>{name}</button>)}
        </div>
        <p>{quality==="eco" ? "Giới hạn vẽ canvas ở khoảng 30 FPS để giảm tải." : quality==="auto" ? "Tự cân chỉnh theo màn hình và tốc độ vẽ." : "Ưu tiên độ nét và chuyển động mượt. Có thể tốn pin hơn."}</p>
      </section>
      <footer><button onClick={reset}><RotateCcw size={15}/>Đặt lại {names[mode]}</button>
        <small>{saved ? "Tự lưu trên thiết bị" : "Không lưu được trên thiết bị"}</small></footer>
    </div>
  </>;
}
