import { useEffect, useState } from "react";
import songApi from "../../services/songApi";
const defaultPalette = { accent: "#f1cd82", shade: ".54" };

function sampleColors(context, image) {
  context.drawImage(image, 0, 0, 32, 32);
  const pixels = context.getImageData(0, 0, 32, 32).data;
  const buckets = new Map();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i+3] < 128) continue;
    const rgb = Array.from(pixels.slice(i, i+3));
    const key = rgb.map(n => n >> 5).join();
    const group = buckets.get(key) ?? { rgb, count: 0 };
    group.count++;
    buckets.set(key, group);
  }
  const colors = [...buckets.values()].sort((a,b) => b.count - a.count);
  const base = colors[0].rgb;
  const second = colors.find(({rgb}) => rgb.some((n,i) => Math.abs(n-base[i]) > 70));
  return [base, second?.rgb ?? base];
}

function trackAlbumId(track) {
  return track.albumDetails?._id ?? track.albumId;
}

export async function loadAlbumTracks(signal) {
  const tracks = [];
  const first = await songApi.getAllSongs({ page: 1, limit: 100 }, { signal });
  tracks.push(...first.data);
  for (let page = 2; page <= (first.pagination?.pages ?? 1); page += 1) {
    const response = await songApi.getAllSongs({ page, limit: 100 }, { signal });
    tracks.push(...response.data);
  }
  tracks.sort((a,b) => (a.discNumber ?? 0)-(b.discNumber ?? 0) || (a.trackNumber ?? 0)-(b.trackNumber ?? 0) || a._id.localeCompare(b._id));
  return { data: tracks };
}

export function buildAlbumIndex(tracks) {
  const index = new Map();
  for (const track of tracks) {
    const id = trackAlbumId(track);
    if (!id) continue;
    const entry = index.get(id) ?? { tracks: [], genres: new Set(), artists: new Set() };
    entry.tracks.push(track);
    const genres = Array.isArray(track.genres) ? track.genres : [track.genre];
    for (const genre of genres) if (typeof genre === "string" && genre.trim()) entry.genres.add(genre.trim());
    const artist = track.artistDetails?.name ?? track.artist;
    if (typeof artist === "string" && artist.trim()) entry.artists.add(artist.trim());
    index.set(id, entry);
  }
  return index;
}

export function useArtworkPalette(src) {
  const [sample, setSample] = useState(null);
  useEffect(() => {
    if (!src) return undefined;
    let cancelled = false;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 32;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return;
        const [[red, green, blue], secondary] = sampleColors(context, image);
        const brightness = (red * 299 + green * 587 + blue * 114) / 1000;
        const lift = channel => Math.round(channel + (255 - channel) * .56);
        setSample({ src, palette: {
          ambient: "rgb(" + [red,green,blue].join(" ") + ")",
          secondary: "rgb(" + secondary.join(" ") + ")",
          accent: `rgb(${lift(red)} ${lift(green)} ${lift(blue)})`,
          shade: String(.4 + brightness / 255 * .3),
        } });
      } catch {
        if (!cancelled) setSample({ src, palette: defaultPalette });
      }
    };
    image.onerror = () => {
      if (!cancelled) setSample({ src, palette: defaultPalette });
    };
    image.src = src;
    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
    };
  }, [src]);
  return src ? sample?.palette ?? defaultPalette : defaultPalette;
}
