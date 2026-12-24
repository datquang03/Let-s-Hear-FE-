import {Link} from "react-router-dom";

export default function RayCards({cards}){
  if(!Array.isArray(cards)) return null;
  const valid=cards.slice(0,5).filter(c=>typeof c?.songId==="string" && /^[a-f0-9]{24}$/.test(c.songId)
    && [c.title,c.artist,c.reason].every(v=>typeof v==="string" && v.length<=160));
  if(!valid.length) return null;
  return <div aria-label="Bài hát RAY gợi ý" style={{display:"grid",gap:6,marginBlock:8}}>
    {valid.map(c=><Link key={c.songId} to={"/songs/"+c.songId}
      style={{display:"grid",padding:"9px 12px",borderRadius:12,background:"rgba(128,150,175,.15)",color:"inherit",overflowWrap:"anywhere"}}>
      <strong>♫ {c.title}</strong>
      <small>{[c.artist,c.reason].filter(Boolean).join(" · ")}</small>
      {!!c.missing?.length && Array.isArray(c.missing) && c.missing.every(x=>typeof x==="string") &&
        <small>Chưa khớp {c.missing.join(", ")}</small>}
    </Link>)}
  </div>;
}
