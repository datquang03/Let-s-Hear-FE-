import { ACESFilmicToneMapping, WebGLRenderer } from "three";

let renderer;
let references = 0;
let foregroundStage;

export function retainMusicRenderer() {
  renderer ??= new WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.toneMapping = ACESFilmicToneMapping;
  references++;
  return renderer;
}

export function claimMusicStage(stage) {
  foregroundStage = stage;
}

export function canShowMusicStage(stage) {
  return !foregroundStage || foregroundStage === stage;
}

export function releaseMusicRenderer(stage) {
  if (foregroundStage === stage) foregroundStage = undefined;
  if (renderer.domElement.parentNode === stage) renderer.domElement.remove();
  if (--references > 0) return;
  renderer.dispose();
  renderer.forceContextLoss();
  renderer = undefined;
}
