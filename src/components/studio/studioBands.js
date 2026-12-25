/** @type {Array<[string, number, number]>} */
const bands = [
  ["sub", 20, 60], ["bassBand", 60, 250], ["lowMid", 250, 500],
  ["middle", 500, 2000], ["highMid", 2000, 4000], ["presence", 4000, 6000], ["high", 6000, Infinity],
];

export function smoothStudioBands(signal, dt) {
  const bins = signal.spectrum;
  const hz = signal.hzPerBin;
  for (const [name, low, high] of bands) {
    let sum = 0;
    let count = 0;
    if (bins && hz) {
      const from = Math.ceil(low / hz);
      const to = Math.min(bins.length, Math.ceil(high / hz));
      for (let i = from; i < to; i++) {
        sum += (bins[i] / 255) ** 2;
        count++;
      }
    }
    const energy = count ? Math.sqrt(sum / count) : 0;
    const before = signal[name] ?? 0;
    signal[name] = before + (energy - before) * (1 - Math.exp(-dt * (energy > before ? 17 : 7)));
  }
}
