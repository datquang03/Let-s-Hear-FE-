import { Disc3 } from "lucide-react";
import AlbumCover from "../../components/AlbumCover";
import albumApi from "../../services/albumApi";
import uploadSongBlob from "../../services/uploadSongBlob";
import CollectionAdminPage from "./CollectionAdminPage";

const config = {
  api: albumApi,
  label: "album",
  description: "Tạo album, cập nhật tên và ảnh bìa trong thư viện.",
  route: "/albums",
  Icon: Disc3,
  Cover: AlbumCover,
  imageField: "coverImage",
  imageLabel: "Ảnh bìa",
  validateFile: (file) => /\.(jpe?g|png|webp|gif)$/i.test(file.name),
  async payload(_id, changes, file) {
    if (!file) return changes;
    return { ...changes, blobCoverUrl: await uploadSongBlob(file, "cover") };
  },
};

export default function AlbumAdminPage() {
  return <CollectionAdminPage config={config} />;
}
