// Hand-held things at true size (metres). Each one lies along +z with the grip at the origin and "up" along +y.
import * as THREE from "three";
const M = (color, roughness, metalness = 0, o = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
const steel = M(0xd3d8dc, 0.24, 0.92, { vertexColors: true, side: THREE.DoubleSide }),
  brass = M(0xc49a45, 0.3, 0.9),
  wood = M(0x4a2816, 0.46),
  darkWood = M(0x2b1710, 0.5),
  gunSteel = M(0x1c1f23, 0.38, 0.75),
  polymer = M(0x15171a, 0.72),
  leather = M(0x1a1411, 0.62),
  skin = M(0xa56c3c, 0.8),
  glass = M(0x1d3342, 0.06, 0.5),
  walnut = M(0x5b351c, 0.42);
const add = (g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  g.add(m);
  return m;
};
const lathe = (pts, flat = 1) => {
  const g = new THREE.LatheGeometry(
    pts.map(([z, r]) => new THREE.Vector2(r, z)),
    18,
  );
  g.rotateX(Math.PI / 2);
  g.scale(flat, 1, 1);
  return g;
};
const curve = (pts, t) => {
  const c = new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p)));
  return c.getPoints(t);
};
const side = (pts, w) => {
  const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))),
    g = new THREE.ExtrudeGeometry(s, {
      depth: w,
      bevelEnabled: true,
      bevelSize: 0.0022,
      bevelThickness: 0.0022,
      bevelSegments: 2,
      curveSegments: 6,
    });
  g.translate(0, 0, -w / 2);
  g.rotateY(-Math.PI / 2);
  return g;
}; // drawn in (z, y), given width x

// The blade drops at the elbow, swells to a heavy belly two thirds along, and cuts on the inside of the curve.
const SPINE = [
    [0.066, 0.0135],
    [0.105, 0.02],
    [0.15, 0.0255],
    [0.19, 0.023],
    [0.235, 0.008],
    [0.285, -0.018],
    [0.33, -0.05],
    [0.362, -0.082],
  ],
  EDGE = [
    [0.066, -0.0135],
    [0.105, -0.0125],
    [0.145, -0.0135],
    [0.185, -0.0235],
    [0.225, -0.041],
    [0.27, -0.063],
    [0.315, -0.0795],
    [0.362, -0.082],
  ];
function blade() {
  const N = 44,
    a = curve(SPINE, N),
    b = curve(EDGE, N),
    p = [],
    c = [],
    ix = [],
    rows = [
      [0, 0.0042, 0.62],
      [0.12, 0.0044, 0.7],
      [0.3, 0.0034, 0.6],
      [0.78, 0.0021, 0.72],
      [1, 0.00015, 1.25],
    ]; // [from spine to edge, half thickness, brightness]
  for (const s of [1, -1])
    for (let i = 0; i <= N; i++) {
      const thin = 1 - Math.max(0, i / N - 0.8) * 3.2;
      for (const [t, h, v] of rows) {
        p.push(s * h * thin, a[i].y + (b[i].y - a[i].y) * t, a[i].x + (b[i].x - a[i].x) * t);
        c.push(v, v, v * 1.02);
      }
    }
  const R = rows.length,
    K = (N + 1) * R;
  for (let q = 0; q < 2; q++)
    for (let i = 0; i < N; i++)
      for (let j = 0; j < R - 1; j++) {
        const k = q * K + i * R + j;
        q ? ix.push(k, k + 1, k + R, k + 1, k + R + 1, k + R) : ix.push(k, k + R, k + 1, k + 1, k + R, k + R + 1);
      }
  for (let i = 0; i < N; i++) {
    const k = i * R;
    ix.push(k, K + k, k + R, k + R, K + k, K + k + R);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
const hilt = (g) => {
  add(
    g,
    lathe(
      [
        [-0.058, 0.0001],
        [-0.058, 0.0165],
        [-0.054, 0.0178],
        [-0.049, 0.0172],
      ],
      0.8,
    ),
    brass,
  );
  add(
    g,
    lathe(
      [
        [-0.05, 0.0168],
        [-0.036, 0.0145],
        [-0.018, 0.0126],
        [-0.004, 0.0131],
        [-0.001, 0.0147],
        [0.004, 0.0147],
        [0.007, 0.0131],
        [0.03, 0.0125],
        [0.052, 0.0132],
      ],
      0.8,
    ),
    wood,
  );
  for (const z of [-0.0015, 0.0055])
    add(g, new THREE.TorusGeometry(0.0141, 0.0011, 6, 18), brass, 0, 0, z).scale.x = 0.8;
  add(
    g,
    lathe(
      [
        [0.051, 0.0135],
        [0.055, 0.0152],
        [0.066, 0.0148],
        [0.0685, 0.0001],
      ],
      0.72,
    ),
    brass,
  );
};
export function khukuri() {
  const g = new THREE.Group();
  hilt(g);
  add(g, blade(), steel);
  add(g, new THREE.TorusGeometry(0.0042, 0.0016, 6, 10, Math.PI), darkWood, 0, -0.0135, 0.079, 0, Math.PI / 2, 0); // the kaudi notch
  for (const s of [1, -1]) {
    const f = curve(
      [
        [0.085, 0.0125],
        [0.15, 0.0175],
        [0.195, 0.0145],
        [0.235, 0.0005],
        [0.28, -0.025],
      ],
      20,
    ).map((q) => new THREE.Vector3(s * 0.0043, q.y - 0.003, q.x));
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(f), 24, 0.0008, 5), gunSteel);
  }
  return g;
}
export function sheath() {
  // worn at the back of the belt, handle showing when the blade is away
  const g = new THREE.Group(),
    a = curve(SPINE, 16),
    b = curve(EDGE, 16),
    o = [...a.map((q) => [q.x, q.y + 0.006]), ...b.reverse().map((q) => [q.x, q.y - 0.006])];
  add(g, side(o, 0.017), leather);
  add(g, new THREE.SphereGeometry(0.013, 10, 8), brass, 0, -0.082, 0.366);
  add(
    g,
    side(
      [
        [0.066, 0.021],
        [0.092, 0.025],
        [0.092, -0.02],
        [0.066, -0.021],
      ],
      0.021,
    ),
    leather,
  );
  for (const s of [0.012, -0.012]) {
    const k = add(g, new THREE.CylinderGeometry(0.0035, 0.0035, 0.055, 6), darkWood, s, 0.031, 0.1, Math.PI / 2 - 0.15);
    k.scale.x = 1;
  }
  const h = new THREE.Group();
  hilt(h);
  g.add(h);
  g.userData.hilt = h;
  return g;
}
export function pistol() {
  const g = new THREE.Group(),
    s = new THREE.Group();
  add(
    g,
    side(
      [
        [-0.03, 0.012],
        [0.012, 0.012],
        [-0.003, -0.088],
        [-0.018, -0.097],
        [-0.047, -0.09],
      ],
      0.026,
    ),
    polymer,
  );
  add(
    g,
    side(
      [
        [-0.045, 0.012],
        [0.135, 0.012],
        [0.135, 0.028],
        [-0.045, 0.028],
      ],
      0.023,
    ),
    polymer,
  );
  add(g, new THREE.TorusGeometry(0.019, 0.0028, 7, 16), polymer, 0, -0.004, 0.033, 0, Math.PI / 2);
  add(
    g,
    side(
      [
        [0.028, 0.012],
        [0.034, 0.012],
        [0.031, -0.012],
        [0.026, -0.01],
      ],
      0.005,
    ),
    gunSteel,
  );
  add(
    s,
    side(
      [
        [-0.05, 0.029],
        [0.138, 0.029],
        [0.138, 0.049],
        [0.131, 0.054],
        [-0.045, 0.054],
        [-0.05, 0.05],
      ],
      0.0225,
    ),
    gunSteel,
  );
  add(s, new THREE.BoxGeometry(0.0235, 0.011, 0.032), polymer, 0, 0.048, 0.055);
  for (let i = 0; i < 6; i++)
    add(s, new THREE.BoxGeometry(0.0275, 0.017, 0.0018), polymer, 0, 0.041, -0.041 + i * 0.0052);
  for (const [x, z] of [
    [-0.0065, -0.04],
    [0.0065, -0.04],
    [0, 0.128],
  ])
    add(s, new THREE.BoxGeometry(0.004, 0.006, 0.006), polymer, x, 0.058, z);
  add(g, new THREE.CylinderGeometry(0.0065, 0.0065, 0.02, 12), gunSteel, 0, 0.041, 0.135, Math.PI / 2);
  add(g, new THREE.CylinderGeometry(0.0042, 0.0042, 0.001, 10), polymer, 0, 0.041, 0.1456, Math.PI / 2);
  g.add(s);
  g.userData = { slide: s, muzzle: 0.15 };
  for (let i = 0; i < 3; i++)
    add(
      g,
      new THREE.TorusGeometry(0.021, 0.0088, 7, 12, Math.PI * 1.35),
      skin,
      0,
      -0.028 - i * 0.0195,
      -0.018 - i * 0.003,
      Math.PI / 2,
      0,
      Math.PI * 0.82,
    );
  return g;
}
export function helmet(c = 0xb5161c) {
  // open face with a clear visor; sits on the head bone
  const g = new THREE.Group(),
    shell = M(c, 0.22, 0.05, { side: THREE.DoubleSide }),
    band = M(0xf2efe6, 0.3),
    dark = M(0x15171a, 0.6, 0, { side: THREE.DoubleSide }),
    Rr = 0.142,
    T = Math.PI,
    gap = 1.35,
    s = (geo, m) => {
      const q = add(g, geo, m, 0, 0.105, 0.012);
      q.scale.set(0.98, 1.06, 1.14);
      return q;
    };
  s(new THREE.SphereGeometry(Rr, 22, 8, 0, T * 2, 0, T * 0.33), shell);
  s(new THREE.SphereGeometry(Rr, 20, 9, T / 2 + gap / 2, T * 2 - gap, T * 0.33, T * 0.37), shell);
  s(new THREE.SphereGeometry(Rr * 0.96, 20, 9, T / 2 + gap / 2, T * 2 - gap, T * 0.4, T * 0.3), dark);
  s(new THREE.SphereGeometry(Rr * 1.012, 5, 12, T / 2 - 0.16, 0.32, 0, T * 0.33), band);
  s(new THREE.SphereGeometry(Rr * 1.012, 5, 14, T * 1.5 - 0.16, 0.32, 0, T * 0.62), band);
  const v = s(
    new THREE.SphereGeometry(Rr * 1.03, 14, 5, T / 2 - gap / 2 - 0.1, gap + 0.2, T * 0.34, T * 0.2),
    M(0x9fb6c2, 0.05, 0.1, { transparent: true, opacity: 0.28, side: THREE.DoubleSide }),
  );
  v.castShadow = false;
  return g;
}
export function rangerRifle() {
  // the bolt-action rifle of the park guards: longer barrel, bigger glass
  const g = dartRifle(),
    dark = new Map([
      [walnut, wood],
      [brass, gunSteel],
    ]);
  g.traverse((o) => {
    if (o.isMesh && dark.has(o.material)) o.material = dark.get(o.material);
  });
  add(g, new THREE.CylinderGeometry(0.0088, 0.01, 0.2, 14), gunSteel, 0, 0.033, 0.79, Math.PI / 2);
  add(g, new THREE.CylinderGeometry(0.0135, 0.0135, 0.04, 14), gunSteel, 0, 0.033, 0.885, Math.PI / 2);
  add(g, new THREE.CylinderGeometry(0.0265, 0.017, 0.07, 18), gunSteel, 0, 0.083, 0.215, Math.PI / 2);
  add(g, new THREE.CylinderGeometry(0.0235, 0.0235, 0.002, 18), glass, 0, 0.083, 0.2515, Math.PI / 2);
  add(g, new THREE.BoxGeometry(0.022, 0.06, 0.07), gunSteel, 0, -0.045, 0.1);
  g.userData.muzzle = 0.91;
  return g;
}
export function dartRifle() {
  const g = new THREE.Group();
  add(
    g,
    side(
      [
        [-0.33, 0.012],
        [-0.31, 0.024],
        [-0.09, 0.02],
        [-0.045, 0.004],
        [0.0, 0.016],
        [0.36, 0.02],
        [0.4, 0.012],
        [0.38, -0.012],
        [0.09, -0.022],
        [0.045, -0.022],
        [0.005, -0.02],
        [-0.04, -0.062],
        [-0.062, -0.058],
        [-0.052, -0.022],
        [-0.12, -0.05],
        [-0.325, -0.11],
      ],
      0.036,
    ),
    walnut,
  );
  add(
    g,
    side(
      [
        [-0.342, 0.014],
        [-0.33, 0.014],
        [-0.324, -0.112],
        [-0.336, -0.114],
      ],
      0.037,
    ),
    leather,
  );
  add(g, new THREE.CylinderGeometry(0.0085, 0.0105, 0.56, 16), gunSteel, 0, 0.033, 0.4, Math.PI / 2);
  add(g, new THREE.CylinderGeometry(0.0125, 0.0125, 0.05, 14), gunSteel, 0, 0.033, 0.68, Math.PI / 2);
  add(g, new THREE.CylinderGeometry(0.0155, 0.0155, 0.19, 16), gunSteel, 0, 0.033, 0.045, Math.PI / 2);
  add(g, new THREE.CylinderGeometry(0.013, 0.013, 0.2, 14), brass, 0, 0.012, 0.44, Math.PI / 2);
  const bolt = new THREE.Group();
  add(bolt, new THREE.CylinderGeometry(0.0045, 0.0045, 0.05, 8), gunSteel, -0.032, 0.024, -0.035, 0, 0, 1.1);
  add(bolt, new THREE.SphereGeometry(0.0095, 10, 8), gunSteel, -0.055, 0.012, -0.035);
  g.add(bolt);
  add(g, new THREE.TorusGeometry(0.023, 0.0025, 7, 16), gunSteel, 0, -0.032, 0.03, 0, Math.PI / 2);
  add(g, new THREE.CylinderGeometry(0.0022, 0.0022, 0.022, 6), gunSteel, 0, -0.03, 0.03);
  add(g, new THREE.CylinderGeometry(0.0128, 0.0128, 0.2, 16), gunSteel, 0, 0.077, 0.05, Math.PI / 2);
  add(g, new THREE.CylinderGeometry(0.021, 0.0135, 0.055, 16), gunSteel, 0, 0.077, 0.175, Math.PI / 2);
  add(g, new THREE.CylinderGeometry(0.0165, 0.0165, 0.045, 16), gunSteel, 0, 0.077, -0.07, Math.PI / 2);
  add(g, new THREE.CylinderGeometry(0.0185, 0.0185, 0.002, 16), glass, 0, 0.077, 0.2035, Math.PI / 2);
  for (const z of [0, 0.1]) add(g, new THREE.BoxGeometry(0.012, 0.028, 0.016), gunSteel, 0, 0.057, z);
  add(g, new THREE.CylinderGeometry(0.007, 0.007, 0.014, 10), gunSteel, 0, 0.093, 0.055);
  g.userData = { slide: bolt, muzzle: 0.71 };
  return g;
}
