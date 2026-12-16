import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { makeModels } from "./musicModels";
import { poseRadioAssembly } from "./radioAssembly";
import { makeStudioSignal } from "./studioSignal";
import { canShowMusicStage, releaseMusicRenderer, retainMusicRenderer } from "./musicRenderer";

gsap.registerPlugin(ScrollTrigger);

export function startMusicScene(stage, story, readMood, chooseStation, readBeyond, previewStation) {
  const renderer = retainMusicRenderer();
  const scene = new T.Scene();
  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, .04);
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = .63;
  const camera = new T.PerspectiveCamera(37, 1, .1, 80);
  scene.add(new T.HemisphereLight("#e9c7ff", "#271329", 2));
  const key = new T.DirectionalLight("#fff0d4", 2.8);
  key.position.set(3, 5, 6);
  scene.add(key);
  const rim = new T.PointLight("#b95dff", 38, 18);
  rim.position.set(-3, 2, -2);
  scene.add(rim);
  const models = makeModels(scene);
  const { rig, assembly, radio, parts, knobs, needle, bars, membranes, notes, noteSurface, waves, ornaments, record, headphones, speaker, particles, glow, accent } = models;
  const beyondAnchor = story.querySelector(".beyond-model-anchor");
  const beyondSection = beyondAnchor.closest("section");
  const studioAnchor = story.querySelector(".studio-model-anchor");
  const preview = story.querySelector(".studio-preview");
  const finale = story.querySelector(".lh-universe-visual");
  const drawSignal = makeStudioSignal(rig);
  const curve = new T.CatmullRomCurve3([
    new T.Vector3(.86, -.15, .8), new T.Vector3(2, .5, 1.4),
    new T.Vector3(1, 1.5, -.4), new T.Vector3(-1.3, 1.2, -.6),
    new T.Vector3(-1.95, -.4, .4), new T.Vector3(.2, -1.35, 1.3),
  ], true);
  const phase = { x: 2.6, y: -.15, z: -.8, ry: -.46, scale: .75, spread: .85, cam: 9.8, finish: 0, keyLight: 1.45, rimLight: 24 };
  const timeline = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: {
    trigger: story, start: "top top", end: () => "+=" + Math.max(1, story.offsetHeight - stage.offsetHeight), scrub: .65, invalidateOnRefresh: true,
  } });
  timeline
    .to(phase, { x: 1.75, y: -.05, z: .3, ry: .25, scale: 1.02, spread: 1.05, cam: 9.25, keyLight: 2.8, rimLight: 35, duration: .75 })
    .to(phase, { x: 1.5, y: .22, z: -.5, ry: -.32, scale: .84, spread: 1.4, cam: 9.65, keyLight: 2.0, rimLight: 42, duration: .95 })
    .to(phase, { x: 0, y: .35, z: .45, ry: .13, scale: 1.08, spread: .93, cam: 8.8, finish: 1, keyLight: 3.15, rimLight: 49, duration: 1 });

  const pointer = new T.Vector2();
  const aim = new T.Vector2();
  const hit = new T.Raycaster();
  const ndc = new T.Vector2();
  const location = new T.Vector3();
  const anchorWorld = new T.Vector3();
  const cameraRay = new T.Vector3();
  const pointerEvents = new AbortController();
  const signal = pointerEvents.signal;
  let compact = false;
  let active = false;
  let contextLost = false;
  let frame = 0;
  let hoveredKnob = false;
  let dialPosition = readMood().index;
  let lastMood = readMood();
  let previousProfile = lastMood.index;
  let profileMix = 1;
  let studioMix = 0;
  let danceMix = 0;
  let dancePhase = 0;
  let drag;
  let energy = 1;
  let orbitTime = 0;
  let previousTime = 0;
  let firstFrame;
  accent.set(lastMood.color);

  function frameRadio(viewport, { x, y, z, width, height, mix, maxWidth, maxHeight }) {
    if (mix < .001 || !viewport.width || !viewport.height) return;
    anchorWorld.set((x - viewport.left) / viewport.width * 2 - 1,
      1 - (y - viewport.top) / viewport.height * 2, .35).unproject(camera);
    cameraRay.copy(anchorWorld).sub(camera.position);
    anchorWorld.copy(camera.position).addScaledVector(cameraRay, (z - camera.position.z) / cameraRay.z);
    rig.position.lerp(anchorWorld, mix);
    const unitsPerPixel = 2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * (camera.position.z - z) / viewport.height;
    const modelScale = Math.min(width * maxWidth / 3.35, height * maxHeight / 3.26) * unitsPerPixel;
    rig.scale.lerp(location.setScalar(modelScale), mix);
  }

  function hitsStudioObject(e, object) {
    if (!active || contextLost || studioMix < .4 || !studioAnchor.contains(e.target)) return false;
    if (renderer.domElement.parentNode !== stage || e.target.closest("button, a, input")) return false;
    const rect = stage.getBoundingClientRect();
    ndc.set((e.clientX - rect.left) / rect.width * 2 - 1, 1 - (e.clientY - rect.top) / rect.height * 2);
    hit.setFromCamera(ndc, camera);
    return hit.intersectObject(object, true).length > 0;
  }

  const move = (e) => {
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    aim.set(T.MathUtils.clamp((e.clientX - rect.left) / rect.width * 2 - 1, -1, 1), T.MathUtils.clamp(1 - (e.clientY - rect.top) / rect.height * 2, -1, 1));
    if (drag?.id === e.pointerId) {
      const delta = e.clientX - drag.x + (drag.y - e.clientY) * .68;
      drag.moved ||= Math.abs(delta) > 6;
      if (drag.moved) {
        drag.value = T.MathUtils.clamp(drag.start + delta / 42, 0, 4);
        chooseStation(Math.round(drag.value));
      }
      return;
    }
    if (e.pointerType !== "mouse") return;
    hoveredKnob = hitsStudioObject(e, knobs[1]);
    story.toggleAttribute("data-knob-hover", hoveredKnob);
  };
  story.addEventListener("pointermove", move, { signal, passive: true });
  story.addEventListener("pointerleave", () => {
    aim.set(0, 0);
    hoveredKnob = false;
    story.removeAttribute("data-knob-hover");
  }, { signal });
  story.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || !hitsStudioObject(event, knobs[1])) return;
    const start = readMood().index;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start, value: start, moved: false };
    story.setAttribute("data-knob-drag", "");
    studioAnchor.setPointerCapture(event.pointerId);
  }, { signal });
  function endDrag(event) {
    if (drag?.id !== event.pointerId) return;
    if (event.type === "pointerup") {
      const index = drag.moved ? Math.round(drag.value) : (drag.start + 1) % 5;
      previewStation(index);
    }
    drag = undefined;
    story.removeAttribute("data-knob-drag");
  }
  studioAnchor.addEventListener("click", (event) => {
    if (hitsStudioObject(event, radio)) previewStation(readMood().index);
  }, { signal });
  studioAnchor.addEventListener("pointerup", endDrag, { signal });
  studioAnchor.addEventListener("pointercancel", endDrag, { signal });
  studioAnchor.addEventListener("lostpointercapture", endDrag, { signal });

  function render(now) {
    frame = 0;
    if (!active || contextLost || document.hidden) return;
    if (!canShowMusicStage(stage)) {
      frame = requestAnimationFrame(render);
      return;
    }
    if (renderer.domElement.parentNode !== stage) {
      stage.append(renderer.domElement);
      resize(false);
    }
    const mood = readMood();
    if (mood !== lastMood) {
      accent.set(mood.color);
      previousProfile = lastMood.index;
      profileMix = 0;
      lastMood = mood;
    }
    profileMix += (1 - profileMix) * .062;
    energy += (mood.energy - energy) * .07;
    const t = now * .001;
    const deltaTime = Math.min(.035, t - previousTime);
    orbitTime += deltaTime * (.52 + energy * .48);
    previousTime = t;
    pointer.lerp(aim, .07);
    const beyond = readBeyond();
    const viewport = stage.getBoundingClientRect();
    const visibleBottom = Math.min(viewport.bottom, document.documentElement.clientHeight);
    const exhibit = beyondSection.getBoundingClientRect();
    const exhibitAnchor = beyondAnchor.getBoundingClientRect();
    const anchor = studioAnchor.getBoundingClientRect();
    const exit = 1 - T.MathUtils.smoothstep(viewport.top - exhibit.bottom, -viewport.height * .42, viewport.height * .1);
    const rawCenter = exhibitAnchor.top + exhibitAnchor.height * .66;
    const reveal = T.MathUtils.smoothstep(visibleBottom - exhibitAnchor.top, 0, viewport.height * .43);
    const finaleRect = finale.getBoundingClientRect();
    const finaleReveal = T.MathUtils.smoothstep(visibleBottom - finaleRect.top, 0, viewport.height * .45);
    const below = T.MathUtils.smoothstep(beyond.progress, .55, .82);
    const studioApproach = T.MathUtils.smoothstep(visibleBottom - anchor.top, -viewport.height * .4, 0);
    const beyondMix = reveal * exit * (1 - studioApproach);
    const assemblyProgress = T.MathUtils.lerp(.46, beyond.assembly, beyondMix);
    poseRadioAssembly(parts, assemblyProgress, compact);
    const dolly = (1 - T.MathUtils.smoothstep(assemblyProgress, 0, .42)) * beyondMix;
    const sweep = (1 - Math.min(1, Math.abs(beyond.progress - .52) / .14)) * beyondMix;
    const handoff = T.MathUtils.smoothstep(beyond.progress, .8, .96) * beyondMix;
    glow.color.lerp(accent, .09);
    glow.emissive.copy(glow.color);
    glow.emissiveIntensity += ((hoveredKnob ? 1.08 : .65) - glow.emissiveIntensity) * .12;
    rim.color.lerp(accent, .075);
    key.intensity = phase.keyLight * (1 - .48 * dolly) + sweep * 1.75;
    key.position.x = 3 - 5 * sweep;
    rim.intensity = phase.rimLight + energy * 9 + Math.abs(pointer.x) * 5;
    noteSurface.color.lerp(accent, .055);
    dialPosition += ((drag?.value ?? mood.index) - dialPosition) * .14;
    knobs[1].rotation.z = (2 - dialPosition) * 1.02 - handoff * .32;
    needle.position.x = (dialPosition - 2) * .28;
    const fit = Math.min(1, camera.aspect * .95);
    rig.position.set(compact ? phase.x * .09 : phase.x * Math.min(1, camera.aspect / 1.5), (compact ? 1.18 : 0) + phase.y, phase.z);
    rig.rotation.set(.04 + phase.finish * -.09, phase.ry, -.045 + phase.finish * .08);
    rig.scale.setScalar(fit * phase.scale);
    camera.position.set(pointer.x * .22 - phase.finish * .15 + .65 * dolly - .38 * below * beyondMix + handoff * .31,
      pointer.y * .13 + phase.finish * .2 + .39 * dolly, phase.cam - (energy - 1) * .16 + 1.8 * dolly - .32 * sweep - handoff * .53);
    camera.lookAt(0, compact ? .36 : 0, 0);
    camera.updateMatrixWorld();
    const showcaseY = T.MathUtils.lerp(rawCenter, Math.max(rawCenter, viewport.top + viewport.height * .24), below);
    frameRadio(viewport, {
      x: exhibitAnchor.left + exhibitAnchor.width * .5,
      y: (compact ? rawCenter : showcaseY) + (1 - reveal) * 54, z: .15 - .48 * dolly,
      width: exhibitAnchor.width * (1 - .32 * below), height: exhibitAnchor.height * (1 - .38 * below),
      mix: beyondMix, maxWidth: compact ? .73 : .72, maxHeight: compact ? .87 : .82,
    });
    rig.rotation.y = T.MathUtils.lerp(rig.rotation.y, -.25 + .42 * dolly + .31 * below, beyondMix);
    assembly.rotation.z = beyondMix * (-.18 + .16 * dolly + .12 * below);
    const centerY = anchor.top + anchor.height * .59;
    const distance = Math.abs((centerY - viewport.top) / viewport.height - .5);
    studioMix = 1 - T.MathUtils.smoothstep(distance, .34, .79);
    const studioReveal = T.MathUtils.smoothstep(visibleBottom - anchor.top, 0, viewport.height * .42);
    const studioExit = T.MathUtils.smoothstep(anchor.bottom - viewport.top, -viewport.height * .25, viewport.height * .25);
    const studioVisibility = studioReveal * studioExit;
    if (studioMix < .4 && hoveredKnob) {
      hoveredKnob = false;
      story.removeAttribute("data-knob-hover");
    }
    frameRadio(viewport, {
      x: anchor.left + anchor.width * .5, y: centerY + (1 - studioReveal) * 48, z: .15, width: anchor.width, height: anchor.height,
      mix: studioMix, maxWidth: .68, maxHeight: .83,
    });
    rig.rotation.y = T.MathUtils.lerp(rig.rotation.y, -.07 + pointer.x * .07, studioMix);
    assembly.rotation.z *= 1 - studioMix;
    // Keep the mobile scene inside the grid row between the title and links.
    const mobileFinale = compact && finaleReveal > 0 && !studioVisibility && !beyondMix;
    if (mobileFinale) {
      frameRadio(viewport, {
        x: finaleRect.left + finaleRect.width / 2,
        y: finaleRect.top + finaleRect.height * .54,
        z: phase.z, width: finaleRect.width, height: finaleRect.height,
        mix: 1, maxWidth: .55, maxHeight: .62,
      });
    }
    const visibility = Math.max(beyondMix, studioVisibility, finaleReveal);
    rig.scale.multiplyScalar(.93 + .07 * visibility);
    drawSignal(previousProfile, mood.index, profileMix, orbitTime, studioMix, glow.color, compact);
    const dancing = preview.dataset.playing === "true" && !drag ? studioVisibility * studioMix : 0;
    danceMix = T.MathUtils.lerp(danceMix, dancing, 1 - Math.exp(-deltaTime * 10));
    dancePhase += deltaTime * mood.bpm * Math.PI / 60;
    const sway = Math.sin(dancePhase);
    const bounce = (1 - Math.cos(dancePhase * 2)) * .5;
    radio.position.set(sway * .14 * danceMix, Math.sin(t * 1.55) * .1 + bounce * .23 * danceMix, 0);
    radio.rotation.set(pointer.y * -.14 + bounce * .045 * danceMix,
      pointer.x * .22 + sway * .09 * danceMix, pointer.x * -.08 - sway * .15 * danceMix);
    bars.forEach((bar, i) => { bar.scale.y = .25 + (.5 + .5 * Math.sin(t * (3 + energy) + i * .8)) * (.4 + energy * .34); });
    membranes.forEach((cone, i) => { cone.scale.z = .36 + Math.sin(t * 7 + i) * .09 * energy; });
    waves.forEach((wave, i) => {
      const progress = (t * .44 + i / waves.length) % 1;
      wave.scale.setScalar(.85 + progress * (2.5 + phase.finish));
      wave.position.z = .88 + progress * 1.28;
      const resonance = T.MathUtils.smoothstep(assemblyProgress, .31, .44);
      wave.material.opacity = (1 - progress) * progress * .56 * (1 - studioMix * .89) * resonance;
      wave.material.color.lerp(accent, .06);
    });
    const sceneFit = mobileFinale ? rig.scale.x / phase.scale : fit;
    const orbitScale = T.MathUtils.lerp(phase.spread * sceneFit, rig.scale.x * .95, Math.max(studioMix, beyondMix));
    for (let i = 0; i < notes.length; i++) {
      const path = (orbitTime * (.075 + i * .002) + i / notes.length) % 1;
      curve.getPoint(path, location);
      const angle = path * Math.PI * 2;
      const reach = .68 + profileMix * .46;
      location.lerp(cameraRay.set(Math.cos(angle) * (2.1 + i % 3 * .29) * reach,
        Math.sin(angle * (mood.index === 1 ? 2 : 1)) * .92 * reach,
        Math.sin(angle + i) * (.48 + energy * .16)), studioMix);
      notes[i].visible = !compact || studioMix < .5 || i < 5;
      notes[i].position.set(rig.position.x + (location.x + pointer.x * .25) * orbitScale,
        rig.position.y + (location.y + Math.sin(t + i) * .15) * orbitScale,
        location.z + rig.position.z + Math.sin(t * .7 + i) * .34);
      notes[i].rotation.set(t * .39 + i, t * .51 + i, Math.sin(t + i) * .65);
      const noteSize = T.MathUtils.lerp(.48 + i % 4 * .15, .25 + i % 4 * .075, Math.max(studioMix, beyondMix));
      notes[i].scale.setScalar(sceneFit * noteSize * (.7 + .3 * Math.sin(Math.PI * path)));
    }
    ornaments.visible = phase.finish > .035 && studioMix < .96;
    ornaments.scale.setScalar(Math.max(.001, phase.finish * sceneFit * (1 - studioMix)));
    ornaments.position.copy(rig.position);
    record.position.set(-2.8, -.55, .25);
    record.rotation.set(-.2, t * .42, -.2);
    headphones.position.set(2.62, -.42, .38);
    headphones.rotation.y = .35 + t * .15;
    speaker.position.set(2.12, 1.18, -.8);
    speaker.rotation.y = -.3 + Math.sin(t * .8) * .28;
    particles.position.copy(rig.position);
    particles.scale.setScalar(phase.spread * fit);
    particles.rotation.z = t * .055 + phase.finish;
    particles.material.color.lerp(accent, .06);
    renderer.toneMappingExposure = 1.26;
    renderer.render(scene, camera);
    firstFrame ??= now;
    const readyBlend = T.MathUtils.smoothstep(now - firstFrame, 0, 520);
    stage.style.setProperty("--exhibition-scene-opacity", (readyBlend * visibility).toFixed(3));
    if (story.dataset.webgl !== "ready") story.dataset.webgl = "ready";
    frame = requestAnimationFrame(render);
  }

  function resume() {
    if (active && !frame && !contextLost && !document.hidden) frame = requestAnimationFrame(render);
  }
  function resize(schedule = true) {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    compact = width < 760;
    if (renderer.domElement.parentNode === stage) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.15 : 1.55));
      renderer.setSize(width, height, false);
    }
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (schedule) resume();
  }
  const observer = new IntersectionObserver(([entry]) => {
    active = entry.isIntersecting;
    resume();
  });
  observer.observe(stage);
  const size = new ResizeObserver(resize);
  size.observe(stage);
  document.addEventListener("visibilitychange", resume, { signal });
  renderer.domElement.addEventListener("webglcontextlost", () => {
    contextLost = true;
    stage.style.removeProperty("--exhibition-scene-opacity");
    story.dataset.webgl = "fallback";
  }, { signal });
  resize();
  return () => {
    stage.style.removeProperty("--exhibition-scene-opacity");
    delete story.dataset.webgl;
    story.removeAttribute("data-knob-hover");
    story.removeAttribute("data-knob-drag");
    observer.disconnect();
    size.disconnect();
    pointerEvents.abort();
    cancelAnimationFrame(frame);
    timeline.scrollTrigger.kill();
    timeline.kill();
    const disposable = new Set();
    scene.traverse((object) => {
      if (object.geometry) disposable.add(object.geometry);
      if (object.material) disposable.add(object.material);
      if (object.isInstancedMesh) disposable.add(object);
    });
    disposable.forEach((item) => item.dispose());
    environment.dispose();
    releaseMusicRenderer(stage);
  };
}
