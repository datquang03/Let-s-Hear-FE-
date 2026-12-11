import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export function makeModels(scene) {
  const material = (color, metalness = .4, roughness = .34) => new T.MeshStandardMaterial({ color, metalness, roughness });
  const metal = material("#4c3e54", .78, .39);
  const chrome = material("#bca4c6", .87, .3);
  const brushed = material("#71627b", .74, .46);
  const dark = material("#140d23", .2);
  const cone = material("#5a466e", .35);
  const glow = new T.MeshStandardMaterial({ color: "#eb9cff", emissive: "#b635e9", emissiveIntensity: .65 });
  const accent = glow.color.clone();
  const mesh = (parent, geometry, surface, x = 0, y = 0, z = 0) => {
    const object = new T.Mesh(geometry, surface);
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  };
  const box = (parent, w, h, d, radius, surface, x = 0, y = 0, z = 0) =>
    mesh(parent, new RoundedBoxGeometry(w, h, d, 2, radius), surface, x, y, z);
  const disk = new T.CylinderGeometry(1, 1, .16, 36);
  const dial = (parent, radius, surface, x, y, z) => {
    const object = mesh(parent, disk, surface, x, y, z);
    object.rotation.x = Math.PI / 2;
    object.scale.set(radius, radius * 1.7, radius);
    return object;
  };
  const ring = (parent, radius, tube, surface, x = 0, y = 0, z = 0) =>
    mesh(parent, new T.TorusGeometry(radius, tube, 7, 48), surface, x, y, z);
  const rig = new T.Group();
  const assembly = new T.Group();
  const radio = new T.Group();
  rig.add(assembly);
  assembly.add(radio);
  scene.add(rig);
  const parts = [];
  const part = (offset, turn, start, end, arc, center = [0, 0, 0]) => {
    const group = new T.Group();
    group.position.set(...center);
    radio.add(group);
    parts.push({ group, center, offset, turn, start, end, arc });
    return group;
  };
  const body = part([-.2, -.1, -2.4], [.21, -.61, -.29], .045, .29, .42);
  const frame = part([.82, .19, .98], [-.29, .62, -.21], .12, .37, -.24);
  const panel = part([-.65, -.04, 1.59], [.23, -.53, .17], .11, .38, -.38);
  const details = part([0, -.5, 1.1], [-.28, .08, .13], .24, .415, -.18);
  box(body, 3.35, 1.85, 1, .22, metal);
  box(frame, 3.22, 1.69, .2, .17, chrome, 0, 0, .43);
  box(panel, 3.07, 1.54, .17, .14, dark, 0, 0, .55);
  for (const x of [-1.32, 1.32]) {
    box(body, .26, .17, .41, .041, dark, x, -.94, .18);
    mesh(details, new T.SphereGeometry(.034, 10, 6), brushed, x, .55, .644);
  }
  const handle = part([-.75, .89, -.52], [-.58, .35, -.4], .14, .38, .33, [0, 1.02, -.12]);
  ring(handle, .67, .045, chrome).scale.set(1.45, .57, 1);
  const aerial = part([.91, .28, -.4], [.13, -.38, -.95], .21, .43, .25, [.62, .81, -.26]);
  const antenna = mesh(aerial, new T.CylinderGeometry(.018, .029, 1.54, 10), chrome, .26, .72, 0);
  antenna.rotation.z = -.35;
  mesh(aerial, new T.SphereGeometry(.054, 12, 8), chrome, .52, 1.45, 0);
  const membranes = [-.96, .96].map((x, i) => {
    const direction = Math.sign(x);
    const speaker = part([direction * 1.05, .33 * direction, 1.05], [.22 * -direction, .93 * direction, .4 * direction], .14 + i * .035, .385 + i * .025, direction * .27, [x, -.12, .65]);
    const face = part([direction * 1.28, .42 * direction, 1.62], [.38 * direction, .74 * direction, -.47 * direction], .18 + i * .03, .42, direction * .38, [x, -.12, .81]);
    ring(speaker, .49, .035, glow);
    dial(speaker, .45, cone, 0, 0, .01);
    const center = mesh(speaker, new T.SphereGeometry(.28, 22, 12), dark, 0, 0, .02);
    center.scale.z = .36;
    const grille = new T.InstancedMesh(new T.SphereGeometry(.016, 5, 4), chrome, 81);
    const matrix = new T.Matrix4();
    let count = 0;
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
      if (i * i + j * j > 19) continue;
      grille.setMatrixAt(count++, matrix.makeTranslation(i * .09, j * .09, 0));
    }
    grille.count = count;
    face.add(grille);
    return center;
  });
  const display = part([.12, .62, 1.5], [-.52, -.22, .17], .18, .395, .31, [0, .55, .67]);
  box(display, 1.53, .34, .077, .06, chrome, 0, 0, -.008);
  box(display, 1.44, .26, .07, .05, dark, 0, 0, .029);
  box(display, 1.35, .019, .012, .005, glow, 0, -.064, .075);
  for (let i = 0; i < 10; i++) box(display, .012, i % 2 ? .055 : .11, .018, .004, brushed, -.58 + i * .13, -.01, .078);
  const needle = box(display, .026, .17, .022, .007, glow, 0, 0, .085);
  const glass = new T.MeshPhysicalMaterial({ color: "#d3aff0", roughness: .18, clearcoat: .85, opacity: .15, transparent: true, depthWrite: false });
  box(display, 1.43, .255, .022, .04, glass, 0, 0, .101);
  const knobs = [-.28, .28].map((x, i) => {
    const direction = Math.sign(x);
    const mount = part([direction * .72, -.56, 1.54], [-.57, -.45 * direction, direction * 2.4], .24 + i * .02, .435, -.24, [x, -.58, .71]);
    const knob = new T.Group();
    mount.add(knob);
    const size = i === 1 ? .23 : .17;
    dial(knob, size * 1.1, dark, 0, 0, -.018);
    dial(knob, size, brushed, 0, 0, .078);
    dial(knob, size * .77, chrome, 0, 0, .117);
    box(knob, .025, .085, .018, .006, glow, 0, size * .5, .154);
    for (let tooth = 0; tooth < 10; tooth++) {
      const angle = tooth * Math.PI / 5;
      box(knob, .018, .033, .038, .004, chrome, size * Math.sin(angle), size * Math.cos(angle), .07).rotation.z = -angle;
    }
    return knob;
  });
  const bars = Array.from({ length: 9 }, (_, i) => box(details, .037, .25, .028, .009, glow, (i - 4) * .064, -.05, .73));

  const ornaments = new T.Group();
  scene.add(ornaments);
  const record = new T.Group();
  ornaments.add(record);
  dial(record, .93, dark, 0, 0, 0);
  dial(record, .29, glow, 0, 0, .11);
  for (const radius of [.4, .49, .62, .73, .85]) ring(record, radius, .007, chrome, 0, 0, .084);
  const headphones = new T.Group();
  ornaments.add(headphones);
  mesh(headphones, new T.TorusGeometry(.57, .065, 8, 30, Math.PI), chrome);
  for (const x of [-.56, .56]) box(headphones, .27, .46, .3, .1, metal, x, -.14, 0);
  const speaker = new T.Group();
  ornaments.add(speaker);
  box(speaker, .66, 1.15, .5, .07, metal);
  for (const y of [-.25, .28]) {
    dial(speaker, .21, cone, 0, y, .26);
    ring(speaker, .21, .016, glow, 0, y, .29);
  }
  mesh(speaker, new T.IcosahedronGeometry(.3, 0), chrome, .53, .65, -.26);

  const noteSurface = material("#e1b3ff", .66, .23);
  const round = new T.Shape();
  round.absellipse(0, 0, .16, .11, 0, Math.PI * 2, false, -.35);
  const head = new T.ExtrudeGeometry(round, { depth: .05, bevelEnabled: true, bevelThickness: .024, bevelSize: .023, bevelSegments: 2, steps: 1, curveSegments: 12 });
  const stem = new RoundedBoxGeometry(.047, .53, .055, 2, .018);
  const tube = (points, width) => new T.TubeGeometry(new T.CatmullRomCurve3(points.map(([x, y]) => new T.Vector3(x, y, 0))), 24, width, 6, false);
  const flag = tube([[.13, .46], [.22, .39], [.3, .31], [.31, .24]], .036);
  const clef = tube([[.05, -.4], [-.11, -.48], [-.22, -.34], [-.14, -.19], [.08, -.21], [.16, -.06], [.06, .12], [-.13, .09], [-.23, -.03], [-.07, -.16], [.16, -.16], [.26, .03], [.17, .24], [-.03, .49], [-.02, .65], [.1, .66], [.14, .5], [.06, .31], [-.06, .06], [.05, -.4]], .042);
  const beam = new RoundedBoxGeometry(.42, .07, .065, 2, .026);
  const notes = Array.from({ length: 9 }, (_, i) => {
    const note = new T.Group();
    scene.add(note);
    if (i % 3 === 2) mesh(note, clef, noteSurface);
    else {
      mesh(note, head, noteSurface);
      mesh(note, stem, noteSurface, .13, .21, .025);
      if (i % 3 === 1) {
        mesh(note, head, noteSurface, .35, .13, 0);
        mesh(note, stem, noteSurface, .48, .34, .025);
        mesh(note, beam, noteSurface, .305, .48, .025).rotation.z = .29;
      } else mesh(note, flag, noteSurface);
    }
    return note;
  });
  const waves = Array.from({ length: 6 }, (_, i) => ring(radio, .5, .013, new T.MeshBasicMaterial({ color: "#eac1ff", transparent: true, depthWrite: false }), i % 2 ? .95 : -.95, -.12, .88));
  const points = new Float32Array(54 * 3);
  for (let i = 0; i < 54; i++) {
    const a = i * 2.39996;
    const radius = 1.6 + (i % 11) * .23;
    points.set([Math.cos(a) * radius, Math.sin(a) * radius * .6, (i % 9) * .3 - 1.4], i * 3);
  }
  const particles = new T.Points(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(points, 3)), new T.PointsMaterial({ color: "#d1a1ff", size: .034, transparent: true, opacity: .65, depthWrite: false }));
  scene.add(particles);
  return { rig, assembly, radio, parts, knobs, needle, membranes, bars, glow, accent, notes, noteSurface, waves, ornaments, record, headphones, speaker, particles };
}
