import { createContext, useContext } from "react";

export const MusicPlayerContext = createContext(null);
export const useMusicPlayer = () => useContext(MusicPlayerContext);
