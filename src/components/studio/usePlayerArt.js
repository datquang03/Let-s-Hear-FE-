import { useEffect, useState } from "react";
import { getMediaUrl } from "../../utils/mediaUrl";
import { usePalette } from "../../pages/songs/useSongAtmosphere";

// Keep the outgoing artwork until its replacement is ready, including across mode changes.
export default function usePlayerArt(song, queue) {
  const url = getMediaUrl(song.coverImage);
  const [art, setArt] = useState({ layers: [], id: song._id, direction: 1 });
  useEffect(() => {
    const image = new Image();
    function commit(src) {
      setArt(old => {
        if (old.id === song._id && old.layers.length && old.layers.at(-1) === src) return old;
        const from = queue.findIndex(track => track._id === old.id);
        const to = queue.findIndex(track => track._id === song._id);
        const layers = old.layers.at(-1) === src ? old.layers : [...old.layers.slice(-1), src];
        return { layers, id:song._id, direction:from >= 0 && to >= 0 && from > to ? -1 : 1 };
      });
    }
    image.onload = () => commit(url);
    image.onerror = () => commit(null);
    if (url) image.src = url;
    else queueMicrotask(() => image.onerror?.());
    return () => { image.onload = image.onerror = null; };
  }, [url, song._id, queue]);
  const colors = usePalette(art.layers.at(-1));
  return { ...art, colors };
}

