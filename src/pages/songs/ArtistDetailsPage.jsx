import { useParams } from "react-router-dom";
import ArtistAvatar from "../../components/ArtistAvatar";
import artistApi from "../../services/artistApi";
import songApi from "../../services/songApi";
import CollectionDetailsPage from "./CollectionDetailsPage";

const config = {
  label: "Nghệ sĩ",
  backHref: "/songs",
  backLabel: "Thư viện bài hát",
  get: artistApi.get,
  getSongs: songApi.getSongsByArtist,
  Cover: ArtistAvatar,
};

export default function ArtistDetailsPage() {
  const { artistId } = useParams();
  return <CollectionDetailsPage id={artistId} config={config} />;
}
