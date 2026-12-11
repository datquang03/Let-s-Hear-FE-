import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { claimMusicStage, releaseMusicRenderer, retainMusicRenderer } from "./musicRenderer";

gsap.registerPlugin(ScrollTrigger);

function grooveTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ink = canvas.getContext("2d");
  ink.fillStyle = "#25232a";
  ink.fillRect(0, 0, 512, 512);
  for (let radius = 78; radius < 254; radius += 2) {
    ink.beginPath();
    ink.strokeStyle = radius % 10 === 0 ? "#59525f" : "#17151b";
    ink.arc(256, 256, radius, 0, Math.PI * 2);
    ink.stroke();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function startSoundtrackScene(host, moments, readMoment) {
  const renderer = retainMusicRenderer();
  const events = new AbortController();
  const { signal } = events;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(39, 1, .1, 30);
  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, .07);
  pmrem.dispose();
  room.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = .52;
  const light = new T.DirectionalLight("#ffe4c1", 2.5);
  light.position.set(-2, 3, 5);
  const rim = new T.PointLight("#ffd38f", 38, 12);
  rim.position.set(2, 1, 2);
  scene.add(light, rim, new T.AmbientLight("#cbb3ea", .7));

  const rig = new T.Group();
  const disk = new T.Group();
  scene.add(rig);
  rig.add(disk);
  const grooves = grooveTexture();
  const edge = new T.MeshStandardMaterial({ color: "#18141d", metalness: .67, roughness: .3 });
  const surface = new T.MeshStandardMaterial({ color: "#68616d", map: grooves, bumpMap: grooves, bumpScale: .022, metalness: .62, roughness: .49, envMapIntensity: .48, side: T.DoubleSide });
  const vinyl = new T.Mesh(new T.CylinderGeometry(1.13, 1.13, .045, 80, 1, true), edge);
  vinyl.rotation.x = Math.PI / 2;
  disk.add(vinyl);
  for (const z of [-.024, .024]) {
    const face = new T.Mesh(new T.RingGeometry(.047, 1.13, 96), surface);
    face.position.z = z;
    disk.add(face);
  }
  const loader = new T.TextureLoader();
  const art = new Map(moments.map((moment) => {
    const texture = loader.load(moment.image);
    texture.colorSpace = T.SRGBColorSpace;
    return [moment.id, texture];
  }));
  const initial = readMoment();
  const label = new T.MeshBasicMaterial({ map: art.get(initial.id), color: "#fff2ed" });
  const labelMesh = new T.Mesh(new T.RingGeometry(.048, .37, 64), label);
  labelMesh.position.z = .028;
  disk.add(labelMesh);
  const print = new T.MeshBasicMaterial({ map: art.get(initial.id) });
  const sleeveEdge = new T.MeshStandardMaterial({ color: "#35243d", roughness: .86 });
  const sleeve = new T.Mesh(new T.BoxGeometry(1.94, 1.94, .05), [sleeveEdge, sleeveEdge, sleeveEdge, sleeveEdge, print, sleeveEdge]);
  sleeve.position.set(-.47, .03, .27);
  sleeve.rotation.z = -.105;
  rig.add(sleeve);

  const color = new T.Color(initial.color);
  const waves = Array.from({ length: 2 }, () => {
    const material = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide });
    const mesh = new T.Mesh(new T.RingGeometry(1.18, 1.187, 68), material);
    mesh.position.set(.52, 0, -.2);
    rig.add(mesh);
    return mesh;
  });
  const dustCount = host.clientWidth < 340 ? 16 : 28;
  const coords = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const angle = i * 2.39996;
    const distance = 1.45 + (i % 5) * .26;
    coords.set([Math.cos(angle) * distance, Math.sin(angle) * distance, Math.sin(i) * .55 - .5], i * 3);
  }
  const dustGeometry = new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(coords, 3));
  const dust = new T.Points(dustGeometry, new T.PointsMaterial({ color, size: .025, transparent: true, opacity: .68 }));
  rig.add(dust);
  const noteMaterial = new T.MeshBasicMaterial({ color, transparent: true, opacity: .58 });
  const noteHead = new T.SphereGeometry(.052, 10, 8);
  const noteStem = new T.BoxGeometry(.02, .16, .02);
  const notes = Array.from({ length: host.clientWidth < 340 ? 2 : 3 }, () => {
    const group = new T.Group();
    const head = new T.Mesh(noteHead, noteMaterial);
    head.scale.set(1.25, .76, .68);
    const stem = new T.Mesh(noteStem, noteMaterial);
    stem.position.set(.05, .084, 0);
    group.add(head, stem);
    rig.add(group);
    return group;
  });

  const pose = { twist: -.18, offset: 0, tilt: -.12 };
  const section = host.closest(".life-section");
  const scroll = gsap.to(pose, { twist: .68, offset: .85, tilt: -.36, ease: "none", scrollTrigger: {
    trigger: section, start: "bottom 78%", end: "bottom top", scrub: .55,
  } });
  const pointer = new T.Vector2();
  const smoothed = new T.Vector2();
  section.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    const rect = section.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width - .5, (event.clientY - rect.top) / rect.height - .5);
  }, { signal, passive: true });
  section.addEventListener("pointerleave", () => pointer.set(0, 0), { signal });

  let frame = 0;
  let lastTime;
  let elapsed = 0;
  let selectionTime = -2;
  let previous = initial;
  let lost = false;
  const fit = () => {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, width < 340 ? 1 : 1.35));
    renderer.setSize(width, height, false);
  };
  function tick(time) {
    frame = 0;
    if (document.hidden || lost) { lastTime = undefined; return; }
    const delta = Math.min(.04, (time - (lastTime ?? time)) / 1000);
    lastTime = time;
    elapsed += delta;
    const moment = readMoment();
    if (moment !== previous) {
      selectionTime = elapsed;
      label.map = print.map = art.get(moment.id);
      color.set(moment.color);
      previous = moment;
    }
    const reveal = Math.min((elapsed - selectionTime) / .68, 1);
    const slide = Math.sin(reveal * Math.PI) * .42;
    smoothed.lerp(pointer, .075);
    disk.rotation.z += delta * (moment.speed + slide * 3);
    disk.position.x = .64 + slide;
    sleeve.position.x = -.47 - slide * .24;
    rig.position.set(pose.offset, Math.sin(elapsed * .9) * .04, 0);
    rig.rotation.set(pose.tilt - smoothed.y * .23, pose.twist + smoothed.x * .35, -.03);
    camera.position.set(smoothed.x * .53, -smoothed.y * .36, Math.max(5.2, 5.4 / camera.aspect));
    camera.lookAt(0, 0, 0);
    rim.color.lerp(color, .065);
    for (const [i, wave] of waves.entries()) {
      const cycle = (elapsed * (.19 + moment.speed * .12) + i * .5) % 1;
      wave.scale.setScalar(1 + cycle * .36);
      wave.material.opacity = Math.sin(Math.PI * cycle) * .32;
      wave.material.color.copy(rim.color);
    }
    dust.material.color.copy(rim.color);
    dust.rotation.z += delta * moment.speed * .085;
    noteMaterial.color.copy(rim.color);
    notes.forEach((note, i) => {
      const angle = elapsed * moment.speed * .27 + i * 2.2;
      note.position.set(Math.cos(angle) * 1.94, Math.sin(angle) * 1.13, -.45);
      note.rotation.z = Math.sin(angle) * .36;
    });
    renderer.toneMappingExposure = 1.15;
    renderer.render(scene, camera);
    frame = requestAnimationFrame(tick);
  }

  const resume = () => { if (!frame && !lost && !document.hidden) frame = requestAnimationFrame(tick); };
  renderer.domElement.addEventListener("webglcontextlost", () => {
    lost = true;
    host.removeAttribute("data-webgl");
  }, { signal });
  document.addEventListener("visibilitychange", resume, { signal });
  const size = new ResizeObserver(fit);
  claimMusicStage(host);
  host.append(renderer.domElement);
  size.observe(host);
  fit();
  host.dataset.webgl = "ready";
  resume();

  return () => {
    events.abort();
    size.disconnect();
    cancelAnimationFrame(frame);
    scroll.scrollTrigger.kill();
    scroll.kill();
    const resources = new Set([grooves, environment, ...art.values()]);
    scene.traverse((item) => {
      if (item.geometry) resources.add(item.geometry);
      if (item.material) for (const material of [item.material].flat()) resources.add(material);
    });
    resources.forEach((resource) => resource.dispose());
    host.removeAttribute("data-webgl");
    releaseMusicRenderer(host);
  };
}
