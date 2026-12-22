export function createSoundRibbon(context) {
  const layers = 9;
  const points = 112;
  const paths = new Float32Array(layers * points * 2);
  let width = 0, height = 0, color = "", gradient;
  let time = 0, pulse = 2, previous = 0, baseline = 0, cooldown = 0;
  let touch = 2, touchX = 0, touchY = 0;

  function draw(audio, tint, w, h, x, y, dt, compact, saver, gain = 1) {
    context.clearRect(0, 0, w, h);
    if (width !== w || height !== h || color !== tint) {
      width = w; height = h; color = tint;
      gradient = context.createLinearGradient(0, h * .75, w, h * .29);
      gradient.addColorStop(0, "transparent");
      gradient.addColorStop(.16, tint);
      gradient.addColorStop(.53, "#f5d399");
      gradient.addColorStop(.83, tint);
      gradient.addColorStop(1, "transparent");
    }
    const samples = audio.waveform;
    const rms = audio.rms || 0;
    const bass = audio.bassBand ?? audio.bass ?? 0;
    const sub = audio.sub ?? 0;
    const lowMid = audio.lowMid ?? 0;
    const mid = audio.middle ?? audio.mid ?? 0;
    const highMid = audio.highMid ?? 0;
    const treble = audio.high ?? audio.treble ?? 0;
    const size = Math.min(w, h);
    const count = saver ? 3 : compact ? 5 : layers;
    time += dt * (rms * 2.3 + bass * .28);
    cooldown -= dt;
    baseline += (bass - baseline) * (1 - Math.exp(-dt * 3));
    if (samples && cooldown <= 0 && (audio.transient > .14 || (bass > baseline + .14 && bass - previous > .085))) {
      pulse = 0;
      cooldown = .38;
    }
    previous = bass;
    pulse += dt * 1.45;
    touch += dt * 1.9;
    const amplitude = size * Math.min(.21, rms * .32 + bass * .045);
    context.strokeStyle = gradient;
    context.lineCap = "round";
    for (let layer = 0; layer < count; layer++) {
      const depth = layer / (count - 1);
      const perspective = .76 + depth * .24;
      const offset = layer * points * 2;
      for (let i = 0; i < points; i++) {
        const u = i / (points - 1);
        const sampleIndex = samples ? Math.floor(u * (samples.length - 1) * (.69 + depth * .24)) : 0;
        const raw = samples ? gain * (samples[sampleIndex] - 128) / 128 : 0;
        const neighbor = samples ? gain * ((samples[Math.max(0, sampleIndex - 9)] + samples[Math.min(samples.length - 1, sampleIndex + 9)]) / 2 - 128) / 128 : 0;
        const wave = raw * .35 + neighbor * .65;
        const envelope = Math.sin(Math.PI * u);
        const propagation = pulse < 1.25 ? Math.exp(-((u - pulse + depth * .08) ** 2) * 108) * Math.max(0, 1 - pulse * .72) : 0;
        paths[offset + i * 2] = w / 2 + (u - .5) * w * (perspective + sub * .07) + x * 8 * depth;
        paths[offset + i * 2 + 1] = h * (compact ? .68 : .61) + (depth - .5) * size * .12 + y * depth * 9
          + envelope * (Math.sin(u * (5.7 + depth * 2) + depth * 2.8 + time) * size * (.034 + mid * .035)
          + wave * amplitude * (1 + highMid * depth * .3) - propagation * size * .038);
      }
      context.globalAlpha = .19 + depth * .38 + rms * .13;
      context.lineWidth = .65 + depth * 1.45 + lowMid * 1.4;
      context.beginPath();
      context.moveTo(paths[offset], paths[offset + 1]);
      for (let i = 2; i < points * 2 - 2; i += 2) {
        const a = offset + i;
        context.quadraticCurveTo(paths[a], paths[a + 1], (paths[a] + paths[a + 2]) / 2, (paths[a + 1] + paths[a + 3]) / 2);
      }
      context.lineTo(paths[offset + (points - 1) * 2], paths[offset + (points - 1) * 2 + 1]);
      context.stroke();
      if (!saver && depth > .35) {
        context.lineWidth += 4 + lowMid * 4;
        context.globalAlpha *= .23;
        context.stroke();
      }
    }
    if (!saver && samples) {
      const total = compact ? 12 : 30;
      context.fillStyle = "#ffe4b1";
      for (let i = 0; i < total; i++) {
        const u = (i / total + time * .12) % 1;
        const a = (i % count * points + Math.round(u * (points - 1))) * 2;
        context.globalAlpha = Math.sin(Math.PI * u) * (.13 + treble * .62 + rms * .2);
        context.beginPath();
        context.arc(paths[a], paths[a + 1] - (i % 4) * (2 + bass * 7), .65 + i % 3 * .26, 0, 2 * Math.PI);
        context.fill();
      }
    }
    if (touch < 1) {
      context.globalAlpha = (1 - touch) * .54;
      context.strokeStyle = "#ffe4b1";
      context.lineWidth = 1.2;
      context.beginPath();
      context.arc(touchX * w, touchY * h, 5 + touch * size * .14, 0, 2 * Math.PI);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  return { draw, tap(x, y) { touchX = x; touchY = y; touch = 0; } };
}
