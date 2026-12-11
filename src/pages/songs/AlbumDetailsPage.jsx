import { useParams } from "react-router-dom";
import AlbumCover from "../../components/AlbumCover";
import albumApi from "../../services/albumApi";
import songApi from "../../services/songApi";
import CollectionDetailsPage from "./CollectionDetailsPage";
import "./album-catalog.css";

const config = {
  label: "Album",
  className: "album-detail",
  backHref: "/albums",
  backLabel: "Tất cả album",
  get: albumApi.get,
  getSongs: songApi.getSongsByAlbum,
  Cover: AlbumCover,
};

export default function AlbumDetailsPage() {
  const { albumId } = useParams();
  return <CollectionDetailsPage id={albumId} config={config} />;
}
