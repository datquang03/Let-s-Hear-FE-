export const modes = ["orbit", "fluid", "liquid", "halo", "pure"];
export const defaults = { intensity: 100, speed: 100, glow: 100, sensitivity: 100, color: "" };
export const limits = { intensity: [0,150], speed: [25,200], glow: [0,150], sensitivity: [0,200] };

export function normalizeVisuals(input) {
  const settings = {
    mode: modes.includes(input?.mode) ? input.mode : "orbit",
    quality: ["auto","eco","high"].includes(input?.quality) ? input.quality : "auto",
    profiles: {}
  };
  for (const mode of modes) {
    const profile = input?.profiles?.[mode];
    const values = { ...defaults };
    for (const [key,[min,max]] of Object.entries(limits)) {
      if (Number.isFinite(profile?.[key])) values[key] = Math.max(min, Math.min(max, profile[key]));
    }
    if (/^#[0-9a-f]{6}$/i.test(profile?.color)) values.color = profile.color;
    settings.profiles[mode] = values;
  }
  return settings;
}

export function readVisuals(key) {
  try { return normalizeVisuals(JSON.parse(localStorage.getItem(key))); }
  catch { return normalizeVisuals(); }
}

export function response(value, sensitivity) {
  return Math.min(1, Math.max(0, value * sensitivity / 100));
}
