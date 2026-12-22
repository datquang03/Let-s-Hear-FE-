import { useState } from "react";
import { DiscoveryTrackSlider } from "./DiscoveryMusic";
import useAuth from "../../contexts/useAuth";
import songApi from "../../services/songApi";
import useSongRequest from "../songs/useSongRequest";

const loadInsights = (signal) => songApi.getMyListeningInsights({ signal });

function PersonalizedShelf({ children }) {
  const { response } = useSongRequest(loadInsights);
  const tracks = response?.data?.recommendedSongs?.filter((song) => song?._id) ?? [];
  const [showRecommendations, setShowRecommendations] = useState(false);
  if (!tracks.length) return children;
  return <>
    <div className="lh-discovery-switch" role="group" aria-label="Chọn danh sách bài hát">
      <button type="button" aria-pressed={!showRecommendations} onClick={() => setShowRecommendations(false)}>Bài mới</button>
      <button type="button" aria-pressed={showRecommendations} onClick={() => setShowRecommendations(true)}>Gợi ý</button>
    </div>
    {showRecommendations ? <DiscoveryTrackSlider recommended songs={tracks} label="Nhạc gợi ý" /> : children}
  </>;
}

export default function HomeRecommendations({ children }) {
  const { currentUser } = useAuth();
  return currentUser ? <PersonalizedShelf key={currentUser._id ?? currentUser.id}>{children}</PersonalizedShelf> : children;
}
