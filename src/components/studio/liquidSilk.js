const TAU = Math.PI * 2;

// One envelope for the whole fabric. Individual frequencies never move vertices.
function energyOf(signal) {
  const bins = signal.spectrum;
  const hz = signal.hzPerBin;
  if (!signal.available || !bins || !(hz > 0)) return 0;
  const start = Math.ceil(60 / hz);
  const end = Math.min(bins.length, Math.ceil(1200 / hz));
  if (end <= start) return 0;
  let sum = 0;
  for (let i = start; i < end; i++) sum += bins[i] * bins[i];
  return Math.min(1, Math.sqrt(sum / (end - start)) / 255);
}

function tint(ctx, width, color) {
  const gradient = ctx.createLinearGradient(0, 0, width, 0);
  const light = 'color-mix(in srgb, ' + color + ' 68%, white)';
  gradient.addColorStop(0, 'transparent');
  gradient.addColorStop(.16, light);
  gradient.addColorStop(.5, color);
  gradient.addColorStop(.84, light);
  gradient.addColorStop(1, 'transparent');
  return gradient;
}

export function createLiquidSilk(ctx) {
  let phase = 0, speed = 0, energy = 0, touch = 0;
  let ink, previous, color, cachedWidth, fade = 1;

  function draw(current, width, height, dt, signal) {
    const profile = current.settings;
    const target = current.playing ? Math.min(1, energyOf(signal) * profile.sensitivity / 100) * profile.intensity / 100 : 0;
    energy += (target - energy) * (1 - Math.exp(-dt / (target > energy ? .22 : .65)));
    speed += ((current.playing ? 1 : .14) - speed) * (1 - Math.exp(-dt / .65));
    phase += dt * speed * TAU / 16 * profile.speed / 100;
    touch *= Math.exp(-dt / .55);

    if (width !== cachedWidth || color !== current.color) {
      previous = width === cachedWidth ? (fade < .5 ? previous : ink) : null;
      cachedWidth = width;
      color = current.color;
      ink = tint(ctx, width, color);
      fade = previous ? 0 : 1;
    }
    fade = Math.min(1, fade + dt / .75);
    if (fade === 1) previous = null;

    const small = width < 520;
    const light = small || current.quality === "eco";
    const count = light ? 5 : 6;
    const steps = light ? 24 : 40;
    const scale = Math.min(1, width / 620, height / 300);
    const center = height * (small ? .68 : .55);
    const step = width / steps;
    ctx.save();
    ctx.clearRect(0, 0, width, height);
    ctx.lineWidth = small ? 1.1 : 1.25;
    for (let i = 0; i < count; i++) {
      const offset = i - (count - 1) / 2;
      const base = center + offset * 7 * scale;
      const amplitude = scale * Math.min(21.6, 17 + offset + 2 * energy);
      const alpha = .29 - Math.abs(offset) * .05 + .035 * energy + touch;
      let py = 0;
      ctx.beginPath();
      for (let j = 0; j <= steps; j++) {
        const angle = TAU * j / steps;
        const y = base + amplitude * (Math.sin(angle - phase + offset * .31)
          + .11 * Math.sin(2 * angle + phase * .6 + offset * .19));
        if (!j) ctx.moveTo(0, y);
        else ctx.quadraticCurveTo((j - 1) * step, py, (j - .5) * step, (py + y) / 2);
        py = y;
      }
      ctx.lineTo(width, py);
      if (previous) {
        ctx.strokeStyle = previous;
        ctx.globalAlpha = alpha * (1 - fade);
        ctx.stroke();
      }
      ctx.strokeStyle = ink;
      ctx.globalAlpha = alpha * fade;
      ctx.stroke();
    }
    ctx.restore();
  }

  return { draw, tap() { touch = .02; } };
}
