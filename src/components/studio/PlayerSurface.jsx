export default function PlayerSurface({ art }) {
  return <div className="player-surface" data-flip-id="studio-surface" data-studio-flip-id="surface" aria-hidden="true">
    {art.layers.map(src => <div key={src || "empty"} className="player-surface__layer">
      {src && <img src={src} alt=""/>}
    </div>)}
  </div>;
}
