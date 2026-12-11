import { Disc3 } from "lucide-react";
import { getMediaUrl } from "../utils/mediaUrl";
import "./album-cover.css";

export default function AlbumCover({ coverImage }) {
  const url = getMediaUrl(coverImage);
  return (
    <span className="album-cover" aria-hidden="true">
      <Disc3 size="48%" />
      {url && <img key={url} src={url} alt="" loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} />}
    </span>
  );
}
