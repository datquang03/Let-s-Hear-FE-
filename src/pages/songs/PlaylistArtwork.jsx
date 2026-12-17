import { AudioLines } from "lucide-react";
import { useState } from "react";
import { getMediaUrl } from "../../utils/mediaUrl";

export function Vinyl() {
  return <span aria-hidden="true" className="ps-vinyl"><AudioLines size={24}/></span>;
}

export default function PlaylistArtwork({ item, styleId, className = "" }) {
  const [failed, setFailed] = useState(null);
  const src = getMediaUrl(item?.coverImage);
  return <span className={"ps-art " + className} data-style={styleId ?? 0} aria-hidden="true">
    {src && src !== failed ? <img src={src} alt="" onError={() => setFailed(src)}/> : <>
      <span className="ps-waves">{Array.from({length:12}, (_,i) => <i key={i} style={{"--ring":i}}/>)}</span>
      <AudioLines size={24}/><b>Let’s Hear</b>
    </>}
  </span>;
}
