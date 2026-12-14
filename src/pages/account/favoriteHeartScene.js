import * as THREE from "three";

// A rounded, tapered sphere with a central cleft. Shade in view space so the
// reflections travel over the surface as the sculpture turns.
export function mountHeart(host) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return;
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, .1, 20);
  camera.position.z = 4.25;
  const geometry = new THREE.SphereGeometry(1, 112, 84);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const side = Math.pow(x * x + .0007, .29);
    positions.setXYZ(i, x * (1 + .32 * y), y + .64 * side - .32, z * (.66 + .12 * y + .17 * side));
  }
  geometry.computeVertexNormals();
  const material = new THREE.ShaderMaterial({
    uniforms: { pointer: { value: new THREE.Vector2() }, energy: { value: 0 } },
    vertexShader: `
      varying vec3 n, eye;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 n, eye;
      uniform vec2 pointer;
      uniform float energy;
      void main(){
        vec3 N=normalize(n), V=normalize(eye);
        vec3 r=reflect(-V,N);
        float edge=1.-max(0.,dot(N,V));
        vec3 gold=vec3(1.,.81,.53);
        vec3 pink=vec3(1.,.44,.71);
        vec3 violet=vec3(.48,.30,.86);
        float horizon=r.y+.30*r.x+.12*sin(r.x*4.+pointer.x);
        vec3 col=mix(violet,pink,smoothstep(-.8,.85,r.x+.55*r.y));
        col*=.45+.55*smoothstep(-.4,.88,horizon);
        col+=vec3(.42,.29,.51)*smoothstep(.34,1.,-horizon);
        col+=vec3(.84,.72,1.)*pow(max(0.,dot(r,normalize(vec3(-.7+pointer.x*.4,.86+pointer.y*.3,.25)))),12.);
        col+=gold*pow(max(0.,dot(r,normalize(vec3(.91,.2,-.3)))),19.);
        col+=vec3(.73,.55,.95)*exp(-18.*abs(horizon+.68))*.45;
        col+=mix(vec3(.73,.63,1.),gold,smoothstep(-.25,.25,N.x))*pow(edge,1.75)*(1.24+energy*.4);
        col+=pink*energy*.1;
        gl_FragColor=vec4(col,1.);
      }`,
  });
  const heart = new THREE.Mesh(geometry, material);
  scene.add(heart);
  const target = new THREE.Vector2();
  const pointer = material.uniforms.pointer.value;
  const hero = host.closest(".liked-hero");
  let frame = 0, last = 0, elapsed = 0, visible = false, lost = false;
  function resize() {
    const size = Math.max(1, host.clientWidth);
    renderer.setSize(size, size, false);
  }
  function move(event) {
    const box = host.getBoundingClientRect();
    target.set((event.clientX - box.left) / box.width * 2 - 1, 1 - (event.clientY - box.top) / box.height * 2).clampScalar(-1, 1);
  }
  function reset() { target.set(0, 0); }
  function render(now) {
    frame = requestAnimationFrame(render);
    if (now - last < 1000 / 36) return;
    const dt = Math.min(.06, (now - last) / 1000);
    last = now;
    elapsed += dt;
    const ease = 1 - Math.exp(-dt * 6);
    pointer.lerp(target, ease);
    const energy = material.uniforms.energy;
    energy.value += ((hero.dataset.playing === "true" ? 1 : 0) - energy.value) * ease;
    const scroll = Number(hero.style.getPropertyValue("--travel"));
    heart.rotation.set(-pointer.y * .18 + .08, Math.sin(elapsed * .68) * .28 + pointer.x * .34 + scroll * .64, -.12 + scroll * .2);
    heart.position.y = .055 * Math.sin(elapsed * 1.45);
    heart.scale.setScalar(1 - .13 * scroll + (.015 + energy.value * .026) * Math.pow(Math.max(0, Math.sin(elapsed * 4)), 6));
    camera.position.x = pointer.x * .16;
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && !lost) frame = requestAnimationFrame(render);
  }
  function fallback() { lost = true; canvas.hidden = true; host.removeAttribute("data-ready"); sync(); }
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
  const sizes = new ResizeObserver(resize);
  resize();
  host.append(canvas);
  host.dataset.ready = "true";
  observer.observe(host);
  sizes.observe(host);
  document.addEventListener("visibilitychange", sync);
  canvas.addEventListener("webglcontextlost", fallback);
  hero.addEventListener("pointermove", move);
  hero.addEventListener("pointerleave", reset);
  return () => {
    observer.disconnect();
    sizes.disconnect();
    cancelAnimationFrame(frame);
    document.removeEventListener("visibilitychange", sync);
    hero.removeEventListener("pointermove", move);
    hero.removeEventListener("pointerleave", reset);
    canvas.removeEventListener("webglcontextlost", fallback);
    geometry.dispose();
    material.dispose();
    renderer.dispose();
    canvas.remove();
    host.removeAttribute("data-ready");
  };
}