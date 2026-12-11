import { UserRound } from "lucide-react";
import ArtistAvatar from "../../components/ArtistAvatar";
import artistApi from "../../services/artistApi";
import CollectionAdminPage from "./CollectionAdminPage";

const config = {
  api: artistApi,
  label: "nghệ sĩ",
  description: "Thêm và cập nhật hồ sơ nghệ sĩ trong thư viện.",
  route: "/artists",
  Icon: UserRound,
  Cover: ArtistAvatar,
  imageField: "avatar",
  imageLabel: "Ảnh đại diện",
  payload(id, changes, file) {
    if (id && !file) return changes;
    const form = new FormData();
    if (changes.name !== undefined) form.set("name", changes.name);
    if (file) form.set("avatar", file);
    return form;
  },
};

export default function ArtistAdminPage() {
  return <CollectionAdminPage config={config} />;
}
