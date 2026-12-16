import { useEffect, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export default function VinylScene({ playing, cover, mode }) {
  const hostRef = useRef(null);
  const canvasRef = useRef(null);
  const playingRef = useRef(playing);
  const modeRef = useRef(mode);
  const wakeRef = useRef(null);
  const loadLabel = useRef(null);
  const hoveredRef = useRef(false);

  useEffect(() => {
    playingRef.current = playing;
    modeRef.current = mode;
    wakeRef.current?.();
  }, [playing, mode]);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("webgl2", { alpha: true, antialias: true });
    if (!host || !canvas) return undefined;
    if (!context) {
      host.dataset.webgl = "fallback";
      return undefined;
    }

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    } catch {
      host.dataset.webgl = "fallback";
      return undefined;
    }
    const surface = host.parentElement;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, matchMedia("(pointer: coarse)").matches ? 1.1 : 1.5));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, .1, 30);
    camera.position.set(0, 0, 4.5);
    scene.add(new THREE.HemisphereLight(0xdacbff, 0x160f20, 2.1));

    const keyLight = new THREE.DirectionalLight(0xffe6bb, 3.2);
    keyLight.position.set(-2.8, 3.2, 4);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0xa982ff, 17, 8);
    rimLight.position.set(2.4, .4, 1.8);
    scene.add(rimLight);

    const record = new THREE.Group();
    scene.add(record);
    const vinylMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x17131f,
      roughness: .34,
      metalness: .22,
      clearcoat: .55,
      clearcoatRoughness: .24,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .075, 128, 1), vinylMaterial);
    body.rotation.x = Math.PI / 2;
    record.add(body);

    const grooveMaterial = new THREE.MeshStandardMaterial({
      color: 0x797183,
      metalness: .45,
      roughness: .31,
      transparent: true,
      opacity: .48,
    });
    const rings = [];
    for (let index = 0; index < 38; index += 1) {
      const radius = .38 + index * .014;
      rings.push(new THREE.TorusGeometry(radius, index % 4 === 0 ? .003 : .0015, 5, 96));
    }
    const grooves = new THREE.Mesh(mergeGeometries(rings), grooveMaterial);
    rings.forEach(geometry => geometry.dispose());
    grooves.position.z = .04;
    record.add(grooves);

    const labelMaterial = new THREE.MeshStandardMaterial({
      color: 0xa579bb,
      roughness: .57,
      metalness: .12,
    });
    const label = new THREE.Mesh(new THREE.CylinderGeometry(.31, .31, .012, 80), labelMaterial);
    label.rotation.x = Math.PI / 2;
    label.position.z = .052;
    record.add(label);
    const artworkMaterial = new THREE.MeshStandardMaterial({ roughness: .58 });
    const artwork = new THREE.Mesh(new THREE.CircleGeometry(.293, 72), artworkMaterial);
    artwork.position.z = .06;
    artwork.visible = false;
    record.add(artwork);
    const loader = new THREE.TextureLoader();
    let revision = 0;
    loadLabel.current = (url) => {
      const version = ++revision;
      artworkMaterial.map?.dispose();
      artworkMaterial.map = null;
      artwork.visible = false;
      if (url) loader.load(url, (texture) => {
        if (version !== revision) { texture.dispose(); return; }
        texture.colorSpace = THREE.SRGBColorSpace;
        const aspect = texture.image.width / texture.image.height;
        texture.repeat.set(Math.min(1, 1 / aspect), Math.min(1, aspect));
        texture.offset.set((1 - texture.repeat.x) / 2, (1 - texture.repeat.y) / 2);
        artworkMaterial.map = texture;
        artworkMaterial.needsUpdate = true;
        artwork.visible = true;
        start();
      }, undefined, () => {});
      start();
    };

    const labelAccent = new THREE.Mesh(
      new THREE.TorusGeometry(.24, .008, 8, 80),
      new THREE.MeshStandardMaterial({ color: 0xf1cd82, metalness: .56, roughness: .28 }),
    );
    labelAccent.position.z = .064;
    record.add(labelAccent);
    const spindle = new THREE.Mesh(
      new THREE.CylinderGeometry(.035, .035, .016, 24),
      new THREE.MeshStandardMaterial({ color: 0xf1cd82, metalness: .7, roughness: .25 }),
    );
    spindle.rotation.x = Math.PI / 2;
    spindle.position.z = .065;
    record.add(spindle);

    const target = new THREE.Vector2();
    const pointer = new THREE.Vector2();
    let visible = false;
    let lost = false;
    let frame = 0;
    let previousTime = 0;
    let spin = 0;
    let intro = 0;
    let focus = modeRef.current === "standard" ? 0 : 1;

    function resize() {
      const { clientWidth: width, clientHeight: height } = host;
      if (!width || !height || lost) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderOnce();
    }

    function renderOnce() {
      renderer.render(scene, camera);
    }

    function render(now) {
      frame = 0;
      if (!visible || document.hidden) return;
      const delta = Math.min(.04, previousTime ? (now - previousTime) / 1000 : 0);
      previousTime = now;
      intro = motion.matches ? 1 : Math.min(1, intro + delta / .85);
      const smoothIntro = 1 - (1 - intro) ** 3;
      const targetSpin = playingRef.current && !motion.matches ? 1.75 : 0;
      spin += (targetSpin - spin) * Math.min(1, delta * (playingRef.current ? 1.15 : 2.2));
      const targetFocus = modeRef.current === "standard" ? 0 : 1;
      focus = motion.matches ? targetFocus : THREE.MathUtils.lerp(focus, targetFocus, Math.min(1, delta * 8));
      pointer.lerp(target, .12);
      camera.position.z = 4.55 - focus * .58;
      record.rotation.set(pointer.y * .17, pointer.x * -.2, record.rotation.z + spin * delta);
      record.position.set((1 - focus) * (.44 - (1 - smoothIntro) * .43) + pointer.x * .08, pointer.y * .05, 0);
      record.scale.setScalar(.96 + smoothIntro * .04);
      rimLight.intensity = 13 + Math.abs(pointer.x) * 5 + (playingRef.current ? 2 : 0);
      renderOnce();

      if ((!motion.matches && (playingRef.current || hoveredRef.current || intro < 1)) || spin > .015
        || Math.abs(targetFocus - focus) > .001 || pointer.distanceToSquared(target) > .0001) {
        frame = requestAnimationFrame(render);
      } else {
        previousTime = 0;
      }
    }

    function start() {
      if (visible && !frame) frame = requestAnimationFrame(render);
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
        previousTime = 0;
      }
    }, { threshold: .05 });
    observer.observe(host);

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    const onPointerMove = (event) => {
      if (motion.matches || event.pointerType !== "mouse") return;
      const bounds = surface.getBoundingClientRect();
      target.set(
        THREE.MathUtils.clamp((event.clientX - bounds.left) / bounds.width * 2 - 1, -1, 1),
        THREE.MathUtils.clamp(1 - (event.clientY - bounds.top) / bounds.height * 2, -1, 1),
      );
      hoveredRef.current = true;
      start();
    };
    const onPointerLeave = () => {
      target.set(0, 0);
      hoveredRef.current = false;
      start();
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
        previousTime = 0;
      } else start();
    };
    const onContextLost = () => {
      host.dataset.webgl = "fallback";
      lost = true;
      observer.disconnect();
      cancelAnimationFrame(frame);
      visible = false;
    };
    canvas.addEventListener("webglcontextlost", onContextLost);
    surface.addEventListener("pointermove", onPointerMove);
    surface.addEventListener("pointerleave", onPointerLeave);
    motion.addEventListener("change", onPointerLeave);
    wakeRef.current = start;
    document.addEventListener("visibilitychange", onVisibilityChange);
    host.dataset.webgl = "ready";
    resize();
    start();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resizeObserver.disconnect();
      revision++;
      artworkMaterial.map?.dispose();
      wakeRef.current = null;
      loadLabel.current = null;
      canvas.removeEventListener("webglcontextlost", onContextLost);
      surface.removeEventListener("pointermove", onPointerMove);
      surface.removeEventListener("pointerleave", onPointerLeave);
      motion.removeEventListener("change", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      scene.traverse((object) => {
        object.geometry?.dispose();
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
        else object.material?.dispose();
      });
      renderer.dispose();
      delete host.dataset.webgl;
    };
  }, []);

  useEffect(() => { loadLabel.current?.(cover); }, [cover]);

  return (
    <div className="song-detail__vinyl-scene" ref={hostRef} aria-hidden="true">
      <canvas ref={canvasRef} />
      <div className={`song-detail__vinyl-fallback${playing ? " is-playing" : ""}`}>
        <span>{cover && <img key={cover} src={cover} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}</span>
      </div>
    </div>
  );
}
