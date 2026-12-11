import { useEffect, useRef } from "react";
import * as THREE from "three";

export default function VinylScene({ playing }) {
  const hostRef = useRef(null);
  const canvasRef = useRef(null);
  const playingRef = useRef(playing);
  const hoveredRef = useRef(false);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("webgl2", { alpha: true, antialias: true });
    if (!host || !canvas) return undefined;
    if (!context) {
      host.dataset.webgl = "fallback";
      return undefined;
    }

    const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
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
    for (let index = 0; index < 38; index += 1) {
      const radius = .38 + index * .014;
      const groove = new THREE.Mesh(
        new THREE.TorusGeometry(radius, index % 4 === 0 ? .003 : .0015, 5, 112),
        grooveMaterial,
      );
      groove.position.z = .04;
      record.add(groove);
    }

    const labelMaterial = new THREE.MeshStandardMaterial({
      color: 0xa579bb,
      roughness: .57,
      metalness: .12,
    });
    const label = new THREE.Mesh(new THREE.CylinderGeometry(.31, .31, .012, 80), labelMaterial);
    label.rotation.x = Math.PI / 2;
    label.position.z = .052;
    record.add(label);

    const labelAccent = new THREE.Mesh(
      new THREE.TorusGeometry(.24, .008, 8, 80),
      new THREE.MeshStandardMaterial({ color: 0xf1cd82, metalness: .56, roughness: .28 }),
    );
    labelAccent.position.z = .061;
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
    let frame = 0;
    let previousTime = 0;
    let spin = 0;
    let intro = 0;

    function resize() {
      const { width, height } = host.getBoundingClientRect();
      if (!width || !height) return;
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
      intro = Math.min(1, intro + delta / 1.1);
      const smoothIntro = 1 - (1 - intro) ** 3;
      const targetSpin = playingRef.current ? 1.75 : 0;
      spin += (targetSpin - spin) * Math.min(1, delta * (playingRef.current ? 1.15 : 2.2));
      pointer.lerp(target, .075);
      record.rotation.set(pointer.y * .17, pointer.x * -.2, record.rotation.z + spin * delta);
      record.position.set(.32 + (1 - smoothIntro) * .28 + pointer.x * .07, pointer.y * .05, 0);
      record.scale.setScalar(.96 + smoothIntro * .04);
      rimLight.intensity = 13 + Math.abs(pointer.x) * 5 + (playingRef.current ? 2 : 0);
      renderOnce();

      if (playingRef.current || hoveredRef.current || intro < 1 || spin > .015) {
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
      }
    }, { threshold: .05 });
    observer.observe(host);

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    const onPointerMove = (event) => {
      const bounds = host.getBoundingClientRect();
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
      } else start();
    };
    host.addEventListener("pointermove", onPointerMove);
    host.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibilityChange);
    host.dataset.webgl = "ready";
    resize();
    start();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resizeObserver.disconnect();
      host.removeEventListener("pointermove", onPointerMove);
      host.removeEventListener("pointerleave", onPointerLeave);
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

  return (
    <div className="song-detail__vinyl-scene" ref={hostRef} aria-hidden="true">
      <canvas ref={canvasRef} />
      <div className="song-detail__vinyl-fallback" />
    </div>
  );
}
