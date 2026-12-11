import * as T from "three";

const samples = 88;
const profiles = [
  (x, t) => Math.sin(x * 7.5 - t * 1.4) * .72 + Math.sin(x * 4 + t * .6) * .24,
  (x, t) => Math.asin(Math.sin(x * 11 - t * 2.3)) * .57 + Math.sin(x * 19 - t) * .16,
  (x, t) => Math.sin(x * 6 - t * .73) * .66 + Math.cos(x * 2.8 - t * .5) * .3,
  (x, t) => (Math.abs(Math.sin(x * 15 - t * 1.9)) * 1.4 - .67) * Math.cos(x * 5 - t),
  (x, t) => Math.sin(x * 5 - t * 1.1) * .52 + Math.sin(x * 10 + t * .9) * .29,
];

export function makeStudioSignal(rig) {
  const group = new T.Group();
  group.position.z = -.64;
  rig.add(group);
  const lines = Array.from({ length: 4 }, () => {
    const positions = new T.BufferAttribute(new Float32Array(samples * 3), 3).setUsage(T.DynamicDrawUsage);
    const geometry = new T.BufferGeometry().setAttribute("position", positions);
    const material = new T.LineBasicMaterial({ transparent: true, depthWrite: false });
    const line = new T.Line(geometry, material);
    line.frustumCulled = false;
    group.add(line);
    return line;
  });
  return (from, to, blend, time, strength, color, compact) => {
    group.visible = strength > .02;
    if (!group.visible) return;
    for (const [layer, line] of lines.entries()) {
      line.visible = !compact || layer < 2;
      if (!line.visible) continue;
      const positions = line.geometry.attributes.position;
      for (let i = 0; i < samples; i++) {
        const x = i / (samples - 1) * 2 - 1;
        const phase = time - layer * .47;
        const wave = T.MathUtils.lerp(profiles[from](x, phase), profiles[to](x, phase), blend);
        const envelope = Math.sin((x + 1) * Math.PI / 2) ** .61;
        positions.setXYZ(i, x * (2.85 + layer * .18),
          wave * envelope * (.56 + layer * .15) + layer * .17 - .2,
          Math.sin(x * 3.4 - phase) * .22 - layer * .075);
      }
      positions.needsUpdate = true;
      line.material.color.copy(color);
      line.material.opacity = strength * (.5 - layer * .085);
    }
  };
}
