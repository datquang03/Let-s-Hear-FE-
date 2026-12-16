import { useState } from "react";
import albumApi from "../../services/albumApi";
import useSongRequest from "./useSongRequest";
import AlbumWorlds from "./AlbumWorlds";
import "./song-pages.css";
import "./album-catalog.css";
import "./album-worlds.css";

const EMPTY_ALBUMS = [];

export default function AlbumCatalogPage() {
  const { status, response, message, retry } = useSongRequest(albumApi.list);
  const [query, setQuery] = useState("");
  const albums = response?.data ?? EMPTY_ALBUMS;

  return <main className="song-page album-catalog">
    <div className="album-shell">
      <AlbumWorlds albums={albums} query={query} onSearch={setQuery}
        catalogStatus={status} catalogMessage={message} retryCatalog={retry} />
    </div>
  </main>;
}
