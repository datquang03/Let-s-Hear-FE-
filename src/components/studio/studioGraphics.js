import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function createStudioGraphics(canvas, wake) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0);

  const liquid = new THREE.Scene();
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  ortho.position.z = 1;
  const uniforms = {
    uTime: { value: 0 }, uBass: { value: 0 }, uMid: { value: 0 }, uTreble: { value: 0 },
    uEnergy: { value: 0 }, uAspect: { value: 1 }, uMouse: { value: new THREE.Vector2() },
    uColor: { value: new THREE.Color("#9672c5") }, uGold: { value: new THREE.Color("#f1cd82") },
  };
  liquid.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime,uBass,uMid,uTreble,uEnergy,uAspect;
      uniform vec2 uMouse;
      uniform vec3 uColor,uGold;
      void main(){
        vec2 p=(vUv-.5)*vec2(uAspect,1.);
        p-=uMouse*.027;
        float flow=sin(p.x*5.2+uTime*.75+sin(p.y*4.4-uTime*.26));
        float fold=sin(4.5*p.y+flow*(.85+uBass*.9)+uTime*.27);
        float silk=pow(.5+.5*cos(9.5*p.y+4.8*p.x+fold*1.8+uMid*1.2),3.);
        float threads=pow(.5+.5*sin(31.*p.y+fold*4.5+uTime*.72),5.);
        float falloff=1.-smoothstep(.26,.68,length(p*vec2(.8,1.05)));
        vec3 color=mix(uColor,uGold,.21+.39*fold*.5+.34*silk);
        float strength=(.23+.37*silk+threads*(.065+.095*uTreble))*falloff;
        gl_FragColor=vec4(color*(.8+uEnergy*.4),strength);
      }
    `,
  })));

  const universe = new THREE.Scene();
  const world = new THREE.PerspectiveCamera(43, 1, .1, 25);
  world.position.z = 4.5;
  const total = innerWidth < 700 ? 440 : 830;
  const coordinates = new Float32Array(total * 3);
  for (let i = 0; i < total; i++) {
    const y = 1 - 2 * (i + .5) / total;
    const radius = Math.sqrt(1 - y * y);
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    const shell = 1.18 + .36 * ((i * 37 % 71) / 71);
    coordinates.set([Math.cos(angle) * radius * shell, y * shell, Math.sin(angle) * radius * shell], i * 3);
  }
  const pointsGeometry = new THREE.BufferGeometry();
  pointsGeometry.setAttribute("position", new THREE.BufferAttribute(coordinates, 3));
  const pointsMaterial = new THREE.PointsMaterial({ size: .018, color: "#d7bcf7", transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(pointsGeometry, pointsMaterial);
  universe.add(points);

  const vinyl = new THREE.Scene();
  const record = new THREE.Group();
  vinyl.add(record);
  vinyl.add(new THREE.HemisphereLight("#dac9fa", "#201227", 2.5));
  const lamp = new THREE.DirectionalLight("#ffe0ae", 3.4);
  lamp.position.set(-2, 2.8, 5);
  vinyl.add(lamp);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .055, 92), new THREE.MeshPhysicalMaterial({
    color: "#17121f", metalness: .28, roughness: .32, clearcoat: .5, clearcoatRoughness: .23,
  }));
  disc.rotation.x = Math.PI / 2;
  record.add(disc);
  const rings = Array.from({ length: 35 }, (_, i) => new THREE.TorusGeometry(.34 + i * .019, i % 5 ? .0018 : .003, 5, 80));
  const grooves = new THREE.Mesh(mergeGeometries(rings), new THREE.MeshStandardMaterial({
    color: "#74667c", metalness: .45, transparent: true, opacity: .53,
  }));
  rings.forEach(geometry => geometry.dispose());
  grooves.position.z = .03;
  record.add(grooves);
  const labelMaterial = new THREE.MeshStandardMaterial({ color: "#c5a2d0", roughness: .6 });
  const label = new THREE.Mesh(new THREE.CircleGeometry(.31, 64), labelMaterial);
  label.position.z = .036;
  record.add(label);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(.029, 20), new THREE.MeshBasicMaterial({ color: "#21162a" }));
  hole.position.z = .038;
  record.add(hole);
  const outerMaterial = new THREE.MeshBasicMaterial({ color: "#f1cd82", transparent: true, opacity: .12, depthWrite: false });
  const outer = new THREE.Mesh(new THREE.TorusGeometry(1.03, .006, 5, 82), outerMaterial);
  record.add(outer);
  const textureLoader = new THREE.TextureLoader();
  let generation = 0;
  let disposed = false;
  let time = 0;
  let rotation = 0;
  let speed = 0;
  let artwork;
  let aspect = 1;
  const shade = new THREE.Color();
  const warm = new THREE.Color("#f1cd82");

  function setArtwork(url) {
    if (artwork === url) return;
    artwork = url;
    const token = ++generation;
    labelMaterial.map?.dispose();
    labelMaterial.map = null;
    labelMaterial.color.set("#c5a2d0");
    labelMaterial.needsUpdate = true;
    if (url) textureLoader.load(url, texture => {
      if (disposed || token !== generation) { texture.dispose(); return; }
      texture.colorSpace = THREE.SRGBColorSpace;
      const ratio = texture.image.width / texture.image.height;
      texture.repeat.set(Math.min(1, 1 / ratio), Math.min(1, ratio));
      texture.offset.set((1 - texture.repeat.x) / 2, (1 - texture.repeat.y) / 2);
      labelMaterial.color.set("#ffffff");
      labelMaterial.map = texture;
      labelMaterial.needsUpdate = true;
      wake();
    }, undefined, () => {});
  }

  return {
    resize(width, height, dpr) {
      aspect = width / height;
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      world.aspect = aspect;
      world.updateProjectionMatrix();
      uniforms.uAspect.value = aspect;
    },
    draw(mode, audio, color, x, y, dt, playing, cover) {
      if (mode !== "liquid" && mode !== "universe" && mode !== "vinyl") return;
      const gain = Math.min(1, audio.rms * 3.2);
      shade.set(color);
      time += dt * (playing ? .53 + gain * .61 : .12);
      if (mode === "liquid") {
        uniforms.uTime.value = time;
        uniforms.uBass.value = audio.bass;
        uniforms.uMid.value = audio.mid;
        uniforms.uTreble.value = audio.treble;
        uniforms.uEnergy.value = gain;
        uniforms.uMouse.value.set(x, y);
        uniforms.uColor.value.copy(shade);
        renderer.render(liquid, ortho);
      } else if (mode === "universe") {
        points.scale.setScalar(.98 + audio.bass * .24);
        points.rotation.set(time * .23 + y * .17, time * .33 + audio.mid * .12 + x * .15, time * .07);
        pointsMaterial.color.copy(shade).lerp(warm, .36 + audio.treble * .34);
        pointsMaterial.size = .019 + audio.treble * .019;
        pointsMaterial.opacity = .52 + audio.treble * .35;
        world.position.set(x * .12, y * .13, Math.max(4.5, 4.12 / Math.max(.72, aspect)));
        world.lookAt(0, 0, 0);
        renderer.render(universe, world);
      } else {
        setArtwork(cover);
        speed = THREE.MathUtils.lerp(speed, playing ? 1.25 : 0, 1 - Math.exp(-dt * 3.7));
        rotation += speed * dt;
        record.rotation.set(.09 + y * .13, -.12 + x * .14, rotation);
        record.position.set((aspect > 1 ? .64 : .38) + x * .08, 0, 0);
        outer.scale.setScalar(1 + audio.bass * .08 + audio.transient * .13);
        outerMaterial.opacity = .09 + audio.rms * .46 + audio.transient * .22;
        lamp.position.x = -2 + x * 1.2;
        world.position.set(0, 0, Math.max(3.7, 3.65 / Math.max(.73, aspect)));
        world.lookAt(0, 0, 0);
        renderer.render(vinyl, world);
      }
    },
    dispose() {
      disposed = true;
      labelMaterial.map?.dispose();
      for (const scene of [liquid, universe, vinyl]) scene.traverse(object => {
        object.geometry?.dispose();
        object.material?.dispose();
      });
      renderer.dispose();
    },
  };
}
