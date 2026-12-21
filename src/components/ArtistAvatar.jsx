import { UserRound } from "lucide-react";
import { getMediaUrl } from "../utils/mediaUrl";
import "./artist-avatar.css";

export default function ArtistAvatar({ name, avatar, loading, className = "" }) {
  const url = getMediaUrl(avatar);
  const initials = name?.trim().split(/\s+/).slice(0, 2)
    .map((word) => Array.from(word)[0]).join("").toLocaleUpperCase("vi");

  return (
    <span className={`artist-avatar ${className}`} aria-hidden="true">
      {initials || <UserRound size="55%" />}
      {url && <img loading={loading} key={url} src={url} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
    </span>
  );
}
