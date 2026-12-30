// Photo- and satellite-verified Chitwan landmarks strictly inside the playable district boundary:
// 1. Narayani River Park / Sea Beach floating drum jetty, glowing star frame & promenade (-358, -1294)
// 2. Sauraha "Save The Rhino" Gainda Chowk Island & Statue at its real T-junction (6477, 12404)
// 3. Sauraha Rapti Riverbank Park Entry Checkpost, Sunset View Deck & Dugout Canoes (6394, 12708)
// 4. Ratnanagar Tandi "Gainda Park" Ashlar-Stone Pedestal Rhino Monument (8297.5, 7373.5)
// 5. Tharu Cultural Museum & Research Centre, Bachhauli (7820, 11873)

import * as THREE from "three";
import { Build, ball, box, canvas, clump, cyl, flag, lit, shine, sign, tube } from "./landmarkParts.js";
import { EBC_SITE, HARIHAR, PARK_ARCH, RAPTI_GHAT, SAURAHA_RHINO, TANDI_RHINO, THARU_MUSEUM } from "./landmarkSites.js";
import { TAU, rngOf } from "./world.js";

function starPoints(R = 1.45, r = 0.62) {
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * TAU + Math.PI / 2,
      rad = i % 2 === 0 ? R : r;
    pts.push([Math.cos(a) * rad, Math.sin(a) * rad, 0]);
  }
  return pts;
}

// 1. Narayani River Park / Sea Beach: floating drum speedboat jetty, glowing star selfie frame, Nepali flags & benches
export function narayaniSeaBeach(view, w) {
  const X = -358,
    Z = -1294,
    YAW = 0.68, // +z faces SE toward town, -z faces NW into the Narayani River & Bridge
    y0 = w.height(X, Z),
    wl = Math.max(w.waterLevel(X, Z), y0 - 2.6),
    G = new THREE.Group(),
    B = new Build(),
    S = { lamps: [] };
  G.position.set(X, y0, Z);
  G.rotation.y = YAW;
  const sY = Math.sin(YAW),
    cY = Math.cos(YAW),
    toW = (lx, lz) => [X + lx * cY + lz * sY, Z - lx * sY + lz * cY];

  // Floating drum-and-plank speedboat jetty extending toward the river edge
  const jy = wl - y0 + 0.32;
  B.add("matte", box(4.4, 0.16, 6.2), 0x5c4330, 0, jy, -10.5);
  for (const sx of [-1.85, 0, 1.85])
    for (const sz of [-13.0, -10.5, -8.0]) {
      B.add("satin", cyl(0.32, 0.32, 0.88, 12), 0x1a4f8c, sx, jy - 0.32, sz, Math.PI / 2, 0, 0);
    }
  for (const sz of [-12.6, -10.5, -8.4])
    B.add("matte", new THREE.TorusGeometry(0.28, 0.1, 8, 14), 0x1b1d20, 2.25, jy - 0.12, sz, 0, Math.PI / 2, 0);
  B.add("matte", box(1.8, 0.12, 5.4), 0x6b4f39, 0, (jy + 0.1) * 0.5, -5.2, Math.atan2(0.1 - jy, 5.4), 0, 0);
  for (const sx of [-2.05, 2.05]) {
    for (const sz of [-13.2, -10.5, -7.8]) B.add("metal", cyl(0.03, 0.035, 1.05, 8), 0x26292d, sx, jy + 0.52, sz);
    B.add("metal", cyl(0.028, 0.028, 5.5, 8), 0x26292d, sx, jy + 1.02, -10.5, Math.PI / 2, 0, 0);
  }
  for (const [px, pz, ph] of [
    [-3.4, -14.2, 3.6],
    [3.2, -13.8, 3.4],
    [5.8, -11.5, 3.1],
    [-6.2, -10.8, 3.2],
  ])
    B.add("matte", cyl(0.055, 0.07, ph, 8), 0x6e5b3f, px, jy + ph * 0.35 - 0.8, pz, 0.06, 0, -0.05);

  // Illuminated 5-point Star Selfie Frame beside the Narayani beach jetty
  const starX = 5.4,
    starZ = -4.2,
    starY = 2.05;
  B.add("metal", box(1.4, 0.32, 0.7), 0x3b3d40, starX, 0.06, starZ);
  B.add("metal", cyl(0.045, 0.055, 0.7, 8), 0x2a2c30, starX, 0.45, starZ);
  const sPts = starPoints(1.38, 0.58).map(([x, y, z]) => [starX + x, starY + y, starZ + z]);
  B.add("gold", tube(sPts, 0.055, 40, 8), 0xe6b832);
  for (let i = 0; i < sPts.length - 1; i++) {
    const a = sPts[i],
      b = sPts[i + 1];
    for (const f of [0, 0.5]) {
      const bx = a[0] + (b[0] - a[0]) * f,
        by = a[1] + (b[1] - a[1]) * f,
        bz = a[2] + (b[2] - a[2]) * f;
      B.add("lamp", ball(0.06, 0.06, 0.06, 6), 0xffde88, bx, by, bz);
    }
  }
  const [swx, swz] = toW(starX, starZ);
  S.lamps.push([swx, swz, y0 + starY, 1]);

  for (const [fx, fz] of [
    [-2.05, -7.8],
    [2.05, -7.8],
    [-8.5, 1.5],
  ]) {
    const baseY = fz < -5 ? jy : 0;
    B.add("metal", cyl(0.038, 0.048, 4.4, 8), 0xd8dce0, fx, baseY + 2.2, fz);
    const fl = flag(1.1, fx * 0.4);
    fl.position.set(fx, baseY + 3.85, fz);
    G.add(fl);
  }

  // Colorful beach umbrellas & seating along the sandy Narayani bank (verified from Street View)
  for (const [ux, uz, col] of [
    [-7.4, -4.8, 0xd8322c],
    [-3.8, -5.6, 0x1e78c8],
    [1.8, -5.4, 0xebb01e],
    [8.8, -3.6, 0x26944c],
  ]) {
    const [uwx, uwz] = toW(ux, uz);
    const uy = w.height(uwx, uwz) - y0;
    B.add("metal", cyl(0.03, 0.035, 2.35, 8), 0xd8dce0, ux, uy + 1.18, uz);
    B.add("satin", cyl(0.08, 1.35, 0.48, 8), col, ux, uy + 2.3, uz);
    B.add("matte", cyl(0.42, 0.42, 0.06, 12), 0xeae8e2, ux, uy + 0.72, uz);
  }

  for (const bx of [-7.5, -3.5, 3.5, 8.2]) {
    B.add("matte", box(1.85, 0.1, 0.52), 0x8a5b3c, bx, 0.48, 2.2);
    B.add("matte", box(1.85, 0.36, 0.08), 0x8a5b3c, bx, 0.78, 2.44, -0.18, 0, 0);
    for (const lx of [-0.72, 0.72]) B.add("matte", box(0.14, 0.48, 0.48), 0x9e9c96, bx + lx, 0.24, 2.2);
  }
  for (const lx of [-10.5, 10.5]) {
    B.add("metal", cyl(0.06, 0.08, 4.0, 10), 0x24282e, lx, 2.0, 2.8);
    B.add("lamp", ball(0.16, 0.14, 0.16, 10), 0xffe2a8, lx, 4.05, 2.8);
    const [wx, wz] = toW(lx, 2.8);
    S.lamps.push([wx, wz, y0 + 4.05, 1]);
  }
  for (const sx of [-1.75, 1.75]) B.add("metal", cyl(0.055, 0.065, 2.7, 8), 0x1e5c3e, -11.5 + sx, 1.35, -0.5);
  const bd = sign(3.7, 1.05, ["नारायणी नदी किनार", "Narayani River Park · Sea Beach"], "#125238", "#f7f3e3");
  bd.position.set(-11.5, 2.2, -0.44);
  G.add(bd);

  B.done(G, true);
  lit(S, G, view, S.lamps);
  S.G = G;
  S.step = () => shine(S);
  return S;
}

// 6. Harihar Mandir, Narayanghat Riverbank (-127, -1316.8)
// Modeled directly from Street View (04/05_harihar_temple): crimson-maroon Hindu temple with white arched portals,
// 2. Sauraha "Save The Rhino" Gainda Chowk Island (exact real GPS 27.57730, 84.49424 -> 6477, 12404)
export function saurahaRhinoChowk(view, w, statuePair) {
  const X = SAURAHA_RHINO.x,
    Z = SAURAHA_RHINO.z,
    y0 = w.height(X, Z),
    G = new THREE.Group(),
    B = new Build(),
    S = { lamps: [] };
  G.position.set(X, y0, Z);

  // Weathered yellow-washed brick planter wall matching real Sauraha Gainda Chowk
  const brickTex = canvas(512, 128, (g, W, H) => {
    const r = rngOf(31);
    g.fillStyle = "#8a8568";
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < 8; y++)
      for (let x = -1; x < 17; x++) {
        const v = (r() - 0.5) * 26;
        g.fillStyle = `rgb(${158 + v},${154 + v},${106 + v})`;
        g.fillRect(x * 32 + (y % 2) * 16 + 1.5, y * 16 + 1.5, 29, 13);
      }
  });
  const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.9 });
  const baseBox = new THREE.Mesh(box(3.6, 0.88, 5.8), brickMat);
  baseBox.position.set(0, 0.3, 0);
  baseBox.castShadow = baseBox.receiveShadow = true;
  G.add(baseBox);
  for (const sz of [-2.9, 2.9]) {
    const end = new THREE.Mesh(cyl(1.8, 1.82, 0.88, 24), brickMat);
    end.position.set(0, 0.3, sz);
    end.castShadow = end.receiveShadow = true;
    G.add(end);
  }
  B.add("matte", box(3.3, 0.08, 5.6), 0x3b762a, 0, 0.74, 0);
  for (const sz of [-2.8, 2.8]) B.add("matte", cyl(1.65, 1.65, 0.08, 24), 0x3b762a, 0, 0.74, sz);
  B.add("leaf", clump(0.62, 9), 0xb83824, -0.75, 1.22, -2.2);
  B.add("leaf", clump(0.52, 15), 0x2f6c28, 0.85, 1.12, -1.9);

  // White marble "SAVE THE RHINO" plaque on the southern nose facing Sauraha Main Street
  const plaque = sign(1.32, 0.6, ["SAVE THE RHINO", "Lions Club of Chitwan Sauraha"], "#e8e4da", "#1c3d5a", 512);
  plaque.position.set(0, 0.42, 4.74);
  G.add(plaque);

  // Life-size Greater One-Horned Rhino statue (never clone a SkinnedMesh)
  if (statuePair?.[0]) {
    const r = statuePair[0];
    r.position.set(0, 0.78, 1.1);
    r.scale.setScalar(1.15);
    r.rotation.y = 0.28;
    G.add(r);
  }
  // Spreading Neem shade tree behind the rhino statue
  B.add("matte", cyl(0.2, 0.32, 2.8, 10), 0x544030, 0.15, 2.1, -1.4);
  B.add("leaf", clump(2.0, 42), 0x36722a, 0.15, 4.35, -1.4);
  B.add("leaf", clump(1.5, 47), 0x2f6626, -1.15, 4.05, -1.1);
  B.add("leaf", clump(1.45, 51), 0x3e7a2e, 1.25, 4.15, -1.5);

  for (const sx of [-1.4, 1.4]) B.add("metal", cyl(0.05, 0.055, 4.1, 8), 0x5b3a24, sx, 2.05, -3.9);
  const wSign = sign(3.1, 1.2, ["सौराहामा स्वागत छ", "WELCOME TO SAURAHA · CHITWAN"], "#f2efe6", "#165c34", 512);
  wSign.position.set(0, 3.5, -3.84);
  G.add(wSign);

  B.add("lamp", ball(0.12, 0.1, 0.12, 8), 0xffe4b0, 0, 1.12, 3.9);
  S.lamps.push([X, Z + 3.9, y0 + 1.12, 1]);
  if (!w._saurahaChowkInit) {
    w._saurahaChowkInit = 1;
    w.addPost(X, Z, 2.1);
    w.addPost(X, Z + 2.6, 1.8);
    w.addPost(X, Z - 2.6, 1.8);
  }
  B.done(G, true);
  lit(S, G, view, S.lamps);
  S.G = G;
  S.step = () => shine(S);
  return S;
}

// 6. Harihar Mandir, Narayanghat Riverbank (-127, -1316.8)
// Modeled directly from Street View (04/05_harihar_temple): crimson-maroon Hindu temple with white arched portals,
// Authentic Rapti ghat without an invented overhead arch (the real arch gate is at Chitrasari).
export function saurahaRaptiGhat(view, w) {
  const X = RAPTI_GHAT.x,
    Z = RAPTI_GHAT.z,
    YAW = 2.55, // faces SW toward the Rapti River sunset bank
    y0 = w.height(X, Z),
    G = new THREE.Group(),
    B = new Build(),
    S = { lamps: [] };
  G.position.set(X, y0, Z);
  G.rotation.y = YAW;
  const sY = Math.sin(YAW),
    cY = Math.cos(YAW),
    toW = (lx, lz) => [X + lx * cY + lz * sY, Z - lx * sY + lz * cY];

  // Roadside Chitwan National Park Ticket & Information Cabin (placed off the 4.6 m road edge)
  const cx = 6.2,
    cz = -2.2;
  B.add("matte", box(4.2, 0.28, 3.4), 0x9b9488, cx, 0.14, cz);
  B.add("matte", box(3.6, 2.75, 2.8), 0xd8cdb8, cx, 1.65, cz);
  B.add("matte", box(3.7, 0.65, 2.9), 0x1a5434, cx, 0.6, cz);
  B.add("glass", box(1.35, 0.92, 0.08), 0x1e323a, cx, 1.75, cz + 1.42);
  // Sloped terracotta-and-thatch overhanging park checkpost roof
  B.add("satin", box(4.6, 0.24, 3.8), 0x7c341f, cx, 3.12, cz);
  B.add("matte", cyl(0.35, 2.9, 1.05, 4), 0x8f6b3e, cx, 3.74, cz, 0, Math.PI / 4, 0);
  const infoSign = sign(
    3.5,
    0.85,
    ["चितवन राष्ट्रिय निकुञ्ज · सौराहा", "CHITWAN NATIONAL PARK · RAPTI GHAT"],
    "#124228",
    "#f6e7b8",
    768,
  );
  infoSign.position.set(cx, 2.72, cz + 1.46);
  G.add(infoSign);
  const [cwx, cwz] = toW(cx, cz);
  if (!w._raptiGhatInit) w.addPost(cwx, cwz, 2.1);

  // Flagpole with Nepal flag beside the ranger ticket office
  B.add("metal", cyl(0.04, 0.052, 5.2, 8), 0xd8dce0, cx - 2.6, 2.6, cz + 1.1);
  const fl = flag(1.2, 3.1);
  fl.position.set(cx - 2.6, 4.75, cz + 1.1);
  G.add(fl);

  // Bamboo-and-thatch Rapti Sunset Viewing Pavilion overlooking the river bank
  const dx = -8.2,
    dz = -5.5;
  B.add("matte", box(6.8, 0.35, 4.2), 0x6f5138, dx, 0.18, dz);
  for (const px of [-3.1, 0, 3.1])
    for (const pz of [-1.85, 1.85]) B.add("matte", cyl(0.09, 0.11, 2.85, 8), 0x5c3e26, dx + px, 1.55, dz + pz);
  // Bamboo safety rail along river-facing edge
  for (const ry of [0.62, 1.05])
    B.add("matte", cyl(0.038, 0.038, 6.4, 8), 0x9b824d, dx, ry, dz + 1.85, 0, 0, Math.PI / 2);
  // Thatched hip roof shading sunset viewers
  B.add("matte", box(7.4, 0.18, 4.8), 0x7b5c34, dx, 3.05, dz);
  B.add("matte", cyl(0.4, 4.1, 1.25, 4), 0x9c7b48, dx, 3.74, dz, 0, Math.PI / 4, 0);
  // Timber sunset benches inside the pavilion
  for (const bx of [-1.7, 1.7]) {
    B.add("matte", box(2.1, 0.1, 0.52), 0x7e5434, dx + bx, 0.58, dz - 0.3);
    B.add("matte", box(2.1, 0.35, 0.08), 0x7e5434, dx + bx, 0.88, dz - 0.56, 0.16, 0, 0);
  }
  const [dwx, dwz] = toW(dx, dz);
  if (!w._raptiGhatInit) w.addPost(dwx, dwz, 2.4);
  B.add("lamp", ball(0.14, 0.12, 0.14, 8), 0xffe0a4, dx, 2.85, dz);
  S.lamps.push([dwx, dwz, y0 + 2.85, 1]);
  B.add("lamp", ball(0.13, 0.11, 0.13, 8), 0xffe0a4, cx, 2.95, cz + 1.6);
  S.lamps.push([cwx, cwz, y0 + 2.95, 1]);

  // Grey interlocking stone embankment walkway & wooden bollards along Rapti bank (verified from Street View)
  B.add("matte", box(18.0, 0.14, 3.6), 0x9b9fa2, -4.5, 0.07, -11.2);
  for (let bx = -12.5; bx <= 3.5; bx += 3.2) {
    B.add("matte", cyl(0.075, 0.085, 0.85, 8), 0x7c482e, bx, 0.48, -12.7);
  }

  // Two traditional hand-carved wooden dugout canoes (dunga) & bamboo punting poles resting by the ghat
  for (const [bx, bz, ry] of [
    [-8.8, 12.2, 0.42],
    [-4.8, 13.8, 0.58],
  ]) {
    const [bwx, bwz] = toW(bx, bz);
    const by = w.height(bwx, bwz) - y0;
    B.add("matte", cyl(0.32, 0.24, 5.4, 10), 0x4b3321, bx, by + 0.18, bz, Math.PI / 2, 0, ry);
    B.add("matte", box(0.46, 0.08, 4.2), 0x382518, bx, by + 0.34, bz, 0, ry, 0);
    B.add(
      "matte",
      cyl(0.032, 0.038, 4.8, 8),
      0xa8925a,
      bx + 0.35,
      by + 0.42,
      bz + 0.2,
      Math.PI / 2 - 0.08,
      0,
      ry + 0.1,
    );
  }
  w._raptiGhatInit = 1;

  B.done(G, true);
  lit(S, G, view, S.lamps);
  S.G = G;
  S.step = () => shine(S);
  return S;
}

// 6. Harihar Mandir, Narayanghat Riverbank (-127, -1316.8)
// Modeled directly from Street View (04/05_harihar_temple): crimson-maroon Hindu temple with white arched portals,
// 4. Ratnanagar Tandi "Gainda Park" Ashlar-Stone Rhino Monument (8297.5, 7373.5)
export function tandiRhinoChowk(view, w, statuePair) {
  const X = TANDI_RHINO.x,
    Z = TANDI_RHINO.z,
    y0 = w.height(X, Z),
    G = new THREE.Group(),
    B = new Build(),
    S = { lamps: [] };
  G.position.set(X, y0, Z);

  const stoneTex = canvas(512, 256, (g, W, H) => {
    const r = rngOf(55);
    g.fillStyle = "#8a867e";
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < 8; y++)
      for (let x = -1; x < 11; x++) {
        const v = (r() - 0.5) * 24;
        g.fillStyle = `rgb(${168 + v},${164 + v},${154 + v})`;
        g.fillRect(x * 48 + (y % 2) * 24 + 2, y * 32 + 2, 44, 28);
      }
  });
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.88 });
  const base1 = new THREE.Mesh(box(4.2, 0.55, 3.0), stoneMat);
  base1.position.set(0, 0.22, 0);
  const base2 = new THREE.Mesh(box(3.7, 1.35, 2.5), stoneMat);
  base2.position.set(0, 1.15, 0);
  const plaqueBase = new THREE.Mesh(box(1.5, 1.1, 0.9), stoneMat);
  plaqueBase.position.set(0.45, 0.6, 1.65);
  for (const m of [base1, base2, plaqueBase]) {
    m.castShadow = m.receiveShadow = true;
    G.add(m);
  }
  const tPlaque = sign(1.36, 0.56, ["गैंडा पार्क · रत्ननगर", "TANDI · CHITWAN"], "#ebe7dc", "#264628", 512);
  tPlaque.position.set(0.45, 1.16, 1.72);
  tPlaque.rotation.x = -0.55;
  G.add(tPlaque);

  // Polished stainless-steel railing with corner ball finials matching real Tandi Gainda Park
  const rx = 1.68,
    rz = 1.1,
    ry0 = 1.84;
  for (const [cx, cz] of [
    [-rx, -rz],
    [rx, -rz],
    [rx, rz],
    [-rx, rz],
    [0, -rz],
    [0, rz],
  ]) {
    B.add("metal", cyl(0.032, 0.034, 0.62, 10), 0xd8dde2, cx, ry0 + 0.31, cz);
    B.add("metal", ball(0.055, 0.055, 0.055, 8), 0xe6ebef, cx, ry0 + 0.64, cz);
  }
  for (const h of [0.22, 0.52]) {
    for (const sz of [-rz, rz])
      B.add("metal", cyl(0.024, 0.024, rx * 2, 8), 0xd8dde2, 0, ry0 + h, sz, 0, 0, Math.PI / 2);
    for (const sx of [-rx, rx])
      B.add("metal", cyl(0.024, 0.024, rz * 2, 8), 0xd8dde2, sx, ry0 + h, 0, Math.PI / 2, 0, 0);
  }

  if (statuePair?.[0]) {
    const r = statuePair[0];
    r.position.set(0, 1.85, 0);
    r.scale.setScalar(1.22);
    r.rotation.y = Math.PI * 0.42;
    G.add(r);
  }
  B.add("lamp", ball(0.12, 0.1, 0.12, 8), 0xffe4b0, -1.6, 2.0, 1.2);
  S.lamps.push([X - 1.6, Z + 1.2, y0 + 2.0, 1]);
  if (!w._tandiInit) {
    w._tandiInit = 1;
    w.addPost(X, Z, 2.3);
  }
  B.done(G, true);
  lit(S, G, view, S.lamps);
  S.G = G;
  S.step = () => shine(S);
  return S;
}

// 6. Harihar Mandir, Narayanghat Riverbank (-127, -1316.8)
// Modeled directly from Street View (04/05_harihar_temple): crimson-maroon Hindu temple with white arched portals,
// 4 dark-wood clerestory window bands, recessed front veranda with steps + ramp, and pink/sage Tharu mokha wall art.
export function tharuCulturalMuseum(view, w) {
  const X = THARU_MUSEUM.x,
    Z = THARU_MUSEUM.z,
    YAW = 0.25, // faces south toward the Bachhauli approach road
    y0 = w.height(X, Z),
    G = new THREE.Group(),
    B = new Build(),
    S = { lamps: [] };
  G.position.set(X, y0, Z);
  G.rotation.y = YAW;
  const sY = Math.sin(YAW),
    cY = Math.cos(YAW),
    toW = (lx, lz) => [X + lx * cY + lz * sY, Z - lx * sY + lz * cY];

  // Authentic Tharu mud-plaster wall texture with pink/terracotta & sage-green horizontal mokha borders and handprints
  const wallTex = canvas(1024, 512, (g, W, H) => {
    const r = rngOf(83);
    g.fillStyle = "#c2b594";
    g.fillRect(0, 0, W, H);
    // Subtle hand-plastered clay grain
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = r() > 0.5 ? "rgba(150,136,105,0.14)" : "rgba(222,212,184,0.14)";
      g.fillRect(r() * W, r() * H, 18 + r() * 34, 8 + r() * 14);
    }
    // Lower cement plinth stripe
    g.fillStyle = "#8c897d";
    g.fillRect(0, H - 56, W, 56);
    // Three signature horizontal pink/terracotta & sage-green zigzag + dot + handprint mokha bands
    for (const by of [235, 310, 385]) {
      g.strokeStyle = "#cc7b78";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(0, by);
      g.lineTo(W, by);
      g.stroke();
      g.strokeStyle = "#6c8c69";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, by + 10);
      g.lineTo(W, by + 10);
      g.stroke();
      for (let x = 14; x < W; x += 28) {
        g.fillStyle = "#cf7f7a";
        g.beginPath();
        g.moveTo(x, by - 2);
        g.lineTo(x + 7, by - 12);
        g.lineTo(x + 14, by - 2);
        g.fill();
        g.fillStyle = "#76946f";
        g.beginPath();
        g.arc(x + 7, by + 20, 3.2, 0, TAU);
        g.fill();
      }
      // Alternating traditional white/pink palm handprint motifs between bands
      for (let x = 42; x < W; x += 92) {
        g.fillStyle = x % 184 < 92 ? "rgba(244,238,224,0.68)" : "rgba(216,136,128,0.52)";
        g.beginPath();
        g.arc(x, by - 26, 7, 0, TAU);
        g.fill();
        for (let f = -2; f <= 2; f++) {
          g.fillRect(x + f * 3.4 - 1.2, by - 41 + Math.abs(f) * 2, 2.4, 13);
        }
      }
    }
  });
  wallTex.wrapS = THREE.RepeatWrapping;
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.92 });

  // Terracotta country-tile roof texture matching tharu_real_0.jpg
  const tileTex = canvas(512, 256, (g, W, H) => {
    const r = rngOf(97);
    g.fillStyle = "#5c4334";
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 32; x++) {
        const v = (r() - 0.5) * 28;
        g.fillStyle = `rgb(${112 + v},${84 + v},${64 + v})`;
        g.fillRect(x * 16 + 1, y * 16 + 1, 14, 13);
      }
  });
  const roofMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.88 });

  // Main rear gallery hall (20.5 m wide x 6.4 m deep x 4.4 m tall with clerestory)
  const mainHall = new THREE.Mesh(box(20.5, 4.35, 6.4), wallMat);
  mainHall.position.set(0, 2.38, -2.1);
  mainHall.castShadow = mainHall.receiveShadow = true;
  G.add(mainHall);

  // Left and right front wing rooms framing the central recessed veranda
  const leftWing = new THREE.Mesh(box(6.4, 3.15, 3.2), wallMat);
  leftWing.position.set(-7.05, 1.78, 2.65);
  const rightWing = new THREE.Mesh(box(4.6, 3.15, 3.2), wallMat);
  rightWing.position.set(7.95, 1.78, 2.65);
  for (const m of [leftWing, rightWing]) {
    m.castShadow = m.receiveShadow = true;
    G.add(m);
  }

  // Concrete plinth base (grounded deep for gentle slope), recessed veranda floor, 3 steps & ramp
  B.add("matte", box(20.9, 1.05, 9.8), 0x8f8c82, 0, -0.08, -0.3);
  for (let i = 0; i < 3; i++) {
    B.add("matte", box(10.4, 0.24, 0.42), 0xa8a397, 0.85, 0.04 + i * 0.14, 5.45 - i * 0.38);
  }
  // Concrete entrance ramp beside left steps (exact match to tharu_real_0.jpg)
  B.add("matte", box(1.35, 0.18, 1.55), 0xb4afa2, -2.35, 0.22, 4.95, 0.28, 0, 0);

  // Central square veranda column + dark-wood museum entrance doors & veranda bench
  B.add("matte", box(0.55, 2.95, 0.55), 0xc2b594, 0.75, 1.88, 3.95);
  for (const dx of [-2.4, 2.35, 4.75]) {
    B.add("matte", box(1.52, 2.46, 0.1), 0x563925, dx, 1.62, 1.11);
    B.add("matte", box(1.34, 2.3, 0.06), 0x3b2619, dx, 1.58, 1.18);
  }
  // Front veranda dark-wood ribbon windows on left & right wings (non-coplanar glass prevents z-fighting)
  for (const [wx, ww] of [
    [-7.1, 3.4],
    [8.0, 2.6],
  ]) {
    B.add("matte", box(ww + 0.18, 0.72, 0.1), 0x4b3222, wx, 2.45, 4.26);
    B.add("glass", box(ww, 0.54, 0.04), 0x262e30, wx, 2.45, 4.33);
  }
  // Four upper dark-wood clerestory window bands along the split-level roof facade
  for (const cx of [-6.8, -2.1, 2.5, 7.1]) {
    B.add("matte", box(3.15, 0.64, 0.1), 0x4a3222, cx, 3.85, 1.12);
    B.add("glass", box(2.95, 0.48, 0.04), 0x1b2022, cx, 3.85, 1.19);
  }

  // Two-tier sloped terracotta-tiled shed roofs (lower veranda roof + upper clerestory roof)
  const lowerRoof = new THREE.Mesh(box(21.4, 0.18, 4.1), roofMat);
  lowerRoof.position.set(0, 3.36, 2.65);
  lowerRoof.rotation.x = 0.12;
  const upperRoof = new THREE.Mesh(box(21.6, 0.2, 7.4), roofMat);
  upperRoof.position.set(0, 4.55, -2.05);
  upperRoof.rotation.x = -0.09;
  for (const r of [lowerRoof, upperRoof]) {
    r.castShadow = r.receiveShadow = true;
    G.add(r);
  }

  // Green heritage trash bin at the front left step (from tharu_real_0.jpg)
  B.add("satin", box(0.45, 0.72, 0.42), 0x2c8a3e, -5.2, 0.36, 5.15);

  // Bilingual Museum Entrance Signboard beside the front lawn
  for (const sx of [-1.75, 1.75]) B.add("metal", cyl(0.055, 0.062, 2.8, 8), 0x5c3e26, 7.8 + sx, 1.4, 7.2);
  const mSign = sign(
    3.8,
    1.15,
    ["थारू सांस्कृतिक संग्रहालय · बछौली", "THARU CULTURAL MUSEUM & RESEARCH CENTRE"],
    "#54341c",
    "#f7eed4",
    768,
  );
  mSign.position.set(7.8, 2.35, 7.26);
  G.add(mSign);

  // Courtyard shade trees framing both ends of the museum
  for (const [tx, tz] of [
    [-11.8, 4.6],
    [11.6, 4.2],
  ]) {
    B.add("matte", cyl(0.18, 0.28, 3.1, 8), 0x54402f, tx, 1.55, tz);
    B.add("leaf", clump(1.85, Math.abs(tx) * 3), 0x3b762e, tx, 3.9, tz);
  }

  // Warm veranda light for evening ambience
  B.add("lamp", ball(0.12, 0.1, 0.12, 8), 0xffe2a6, 0.75, 3.05, 2.6);
  const [lwx, lwz] = toW(0.75, 2.6);
  S.lamps.push([lwx, lwz, y0 + 3.05, 1]);

  if (!w._tharuMuseumInit) {
    w._tharuMuseumInit = 1;
    for (const ox of [-7.5, 0, 7.5]) {
      const [wx, wz] = toW(ox, -0.5);
      w.addPost(wx, wz, 3.8);
    }
  }
  B.done(G, true);
  lit(S, G, view, S.lamps);
  S.G = G;
  S.step = () => shine(S);
  return S;
}

// 6. Harihar Mandir, Narayanghat Riverbank (-127, -1316.8)
// Modeled directly from Street View (04/05_harihar_temple): crimson-maroon Hindu temple with white arched portals,
// pagoda cupola + golden gajur, grey tiled courtyard, sunken blue-tiled bathing kund & riverside shade veranda.
export function hariharMandir(view, w) {
  const X = HARIHAR.x,
    Z = HARIHAR.z,
    YAW = 0.5, // faces NW toward the Narayani Riverbank courtyard
    y0 = w.height(X, Z),
    G = new THREE.Group(),
    B = new Build(),
    S = { lamps: [] };
  G.position.set(X, y0, Z);
  G.rotation.y = YAW;
  const sY = Math.sin(YAW),
    cY = Math.cos(YAW),
    toW = (lx, lz) => [X + lx * cY + lz * sY, Z - lx * sY + lz * cY];

  // Grey interlocking courtyard plaza & concrete temple plinth
  B.add("matte", box(17.5, 0.65, 16.0), 0x9ea2a4, 0, -0.22, 0);
  B.add("matte", box(11.4, 0.55, 9.2), 0x86898c, 0, 0.34, 1.8);
  // Crimson-maroon temple sanctum walls with cream cornice & white arched portals
  B.add("matte", box(10.2, 3.65, 8.2), 0x8b2824, 0, 2.38, 1.8);
  B.add("matte", box(10.6, 0.24, 8.6), 0xded6c8, 0, 4.26, 1.8);
  for (const px of [-2.8, 0, 2.8]) {
    const ww = px === 0 ? 2.1 : 1.35,
      hh = px === 0 ? 2.65 : 2.15;
    B.add("matte", box(ww + 0.32, hh + 0.24, 0.14), 0xe6dfd2, px, 0.62 + hh * 0.5, -2.33);
    B.add("matte", box(ww, hh, 0.08), 0x261a14, px, 0.6 + hh * 0.5, -2.4);
  }
  // Overhanging dark-wood temple eaves + central pagoda cupola & golden Gajur spire
  B.add("satin", box(11.2, 0.22, 9.2), 0x4b2e20, 0, 4.48, 1.8);
  B.add("matte", box(4.6, 1.55, 4.4), 0x8b2824, 0, 5.3, 1.8);
  B.add("satin", cyl(0.45, 3.85, 1.35, 4), 0x563222, 0, 6.72, 1.8, 0, Math.PI / 4, 0);
  B.add("gold", cyl(0.06, 0.22, 1.15, 12), 0xe6b828, 0, 7.9, 1.8);
  B.add("gold", ball(0.22, 0.24, 0.22, 12), 0xe6b828, 0, 7.65, 1.8);
  B.add("gold", ball(0.11, 0.12, 0.11, 10), 0xf0c83a, 0, 8.5, 1.8);

  // Sunken blue-tiled sacred bathing kund with perimeter pipe railing in the courtyard (from 05_harihar_temple_alt)
  const kx = 4.4,
    kz = -4.6;
  B.add("matte", box(4.2, 0.22, 3.6), 0xc8c5be, kx, 0.18, kz);
  B.add("satin", box(3.5, 0.12, 2.9), 0x3b86b8, kx, 0.25, kz);
  for (const [rx, rz] of [
    [-2.0, -1.7],
    [2.0, -1.7],
    [2.0, 1.7],
    [-2.0, 1.7],
  ])
    B.add("metal", cyl(0.03, 0.032, 0.95, 8), 0x8c9296, kx + rx, 0.65, kz + rz);
  for (const sz of [-1.7, 1.7])
    B.add("metal", cyl(0.025, 0.025, 4.0, 8), 0x8c9296, kx, 1.08, kz + sz, 0, 0, Math.PI / 2);
  for (const sx of [-2.0, 2.0])
    B.add("metal", cyl(0.025, 0.025, 3.4, 8), 0x8c9296, kx + sx, 1.08, kz, Math.PI / 2, 0, 0);

  // Riverside crimson-roofed open shade veranda along the left side of the courtyard (from 04_harihar_temple)
  const vx = -6.4,
    vz = -3.8;
  for (const px of [-1.8, 1.8])
    for (const pz of [-2.8, 0, 2.8]) B.add("metal", cyl(0.06, 0.065, 2.9, 8), 0x4b4e52, vx + px, 1.55, vz + pz);
  B.add("satin", box(4.4, 0.16, 6.8), 0x8e2e26, vx, 3.05, vz, 0, 0, 0.08);

  // Bilingual Harihar Mandir temple board above front portal
  const hSign = sign(
    3.6,
    0.68,
    ["श्री हरिहर मन्दिर · नारायणगढ", "HARIHAR MANDIR · NARAYANGHAT"],
    "#721d1a",
    "#fbe8b4",
    512,
  );
  hSign.position.set(0, 3.72, -2.42);
  hSign.rotation.y = Math.PI;
  G.add(hSign);

  for (const lx of [-2.8, 2.8]) {
    B.add("lamp", ball(0.11, 0.09, 0.11, 8), 0xffe0a0, lx, 3.95, -2.55);
    const [wx, wz] = toW(lx, -2.55);
    S.lamps.push([wx, wz, y0 + 3.95, 1]);
  }
  if (!w._hariharInit) {
    w._hariharInit = 1;
    for (const ox of [-3.5, 3.5]) {
      const [wx, wz] = toW(ox, 1.8);
      w.addPost(wx, wz, 3.6);
    }
  }
  B.done(G, true);
  lit(S, G, view, S.lamps);
  S.G = G;
  S.step = () => shine(S);
  return S;
}

// 7. Chitrasari Bridge Ornate Wrought-Iron Lampposts & Striped Curbs (7522, 10282 .. 7566, 10323)
// Modeled directly from Nov 2024 Street View (14_chitrasari_gate): scrolled black iron bridge lamps with flower pots
// and black-and-white striped concrete bridge curbs extending SE immediately past Chitrasari Park Gate.
export function chitrasariBridgeDecor(view, w) {
  const X0 = 7522,
    Z0 = 10282,
    DX = 0.73,
    DZ = 0.69,
    YAW = Math.atan2(DX, DZ),
    y0 = w.height(X0, Z0),
    G = new THREE.Group(),
    B = new Build(),
    S = { lamps: [] };
  G.position.set(X0, y0, Z0);
  G.rotation.y = YAW;
  const sY = Math.sin(YAW),
    cY = Math.cos(YAW),
    toW = (lx, lz) => [X0 + lx * cY + lz * sY, Z0 - lx * sY + lz * cY];

  const stripeTex = canvas(512, 64, (g, W, H) => {
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? "#1e2024" : "#eceae4";
      g.fillRect(i * 32, 0, 32, H);
    }
  });
  stripeTex.wrapS = THREE.RepeatWrapping;
  stripeTex.repeat.set(8, 1);
  const stripeMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.85 });

  const LEN = 58;
  for (const s of [-1, 1]) {
    // Black-and-white striped bridge curb + white concrete pedestrian guardrail
    const curb = new THREE.Mesh(box(0.45, 0.55, LEN), stripeMat);
    curb.position.set(s * 4.45, 0.25, LEN * 0.5);
    curb.castShadow = curb.receiveShadow = true;
    G.add(curb);
    B.add("matte", box(0.95, 0.14, LEN), 0xb8b5ae, s * 5.05, 0.12, LEN * 0.5);
    for (const ry of [0.55, 0.96])
      B.add("metal", cyl(0.032, 0.032, LEN, 6), 0x8a9298, s * 5.45, ry, LEN * 0.5, Math.PI / 2, 0, 0);
    for (let z = 0; z <= LEN; z += 4.8) {
      B.add("matte", box(0.18, 1.05, 0.18), 0xdedcd6, s * 5.45, 0.52, z);
    }
    // 5 pairs of ornate black wrought-iron scrolled lampposts with flower baskets (matching 14_chitrasari_gate)
    for (let z = 4; z <= LEN - 2; z += 12) {
      const px = s * 4.95;
      B.add("metal", cyl(0.055, 0.075, 4.3, 8), 0x1a1d20, px, 2.2, z);
      // Curved wrought-iron scroll arm curving inward over the bridge deck
      const armPts = [
        [px, 4.2, z],
        [px - s * 0.45, 4.65, z],
        [px - s * 0.95, 4.58, z],
        [px - s * 1.12, 4.22, z],
      ];
      B.add("metal", tube(armPts, 0.032, 12, 6), 0x1a1d20);
      // Glowing lantern globe + mid-pole terracotta hanging planter
      B.add("lamp", ball(0.15, 0.18, 0.15, 8), 0xffe4ad, px - s * 1.12, 4.02, z);
      B.add("matte", cyl(0.18, 0.12, 0.24, 10), 0x8e5638, px - s * 0.22, 2.55, z);
      B.add("leaf", clump(0.24, z * 3 + s), 0x3b7a2c, px - s * 0.22, 2.75, z);
      const [wx, wz] = toW(px - s * 1.12, z);
      S.lamps.push([wx, wz, y0 + 4.02, 1]);
    }
  }
  B.done(G, true);
  lit(S, G, view, S.lamps);
  S.G = G;
  S.step = () => shine(S);
  return S;
}

// 8. Elephant Breeding Centre Khorsor Hexagonal Paver Walkway & Paddock Fences (3400, 11806)
// Modeled directly from Street View (19_ebc_khorsor): bright white hex stone path + paddock fences + welcome board.
export function elephantBreedingWalkway(view, w) {
  const X = EBC_SITE.x,
    Z = EBC_SITE.z,
    y0 = w.height(X, Z),
    G = new THREE.Group(),
    B = new Build(),
    S = { lamps: [] };
  G.position.set(X, y0, Z);

  const hexTex = canvas(256, 256, (g, W, H) => {
    g.fillStyle = "#cfc9be";
    g.fillRect(0, 0, W, H);
    g.strokeStyle = "#8a857c";
    g.lineWidth = 2;
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        const cx = x * 32 + (y % 2) * 16,
          cy = y * 32;
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU;
          const px = cx + Math.cos(a) * 14,
            py = cy + Math.sin(a) * 14;
          k ? g.lineTo(px, py) : g.moveTo(px, py);
        }
        g.closePath();
        g.fillStyle = (x + y) % 2 ? "#e2ded5" : "#d8d3c9";
        g.fill();
        g.stroke();
      }
  });
  hexTex.wrapS = hexTex.wrapT = THREE.RepeatWrapping;
  hexTex.repeat.set(2, 3);
  const pathMat = new THREE.MeshStandardMaterial({ map: hexTex, roughness: 0.9 });
  for (let z = -10; z < 24; z += 6) {
    const ya = w.height(X - 4.5, Z + z) - y0,
      yb = w.height(X - 4.5, Z + z + 6) - y0;
    const seg = new THREE.Mesh(box(3.0, 0.14, 6.2), pathMat);
    seg.position.set(-4.5, (ya + yb) * 0.5 + 0.04, z + 3);
    seg.rotation.x = Math.atan2(ya - yb, 6);
    seg.receiveShadow = true;
    G.add(seg);
  }
  const ey = w.height(X - 4.5, Z + 23.5) - y0;

  // Green painted pipe & timber paddock rails along the elephant sheds (from ebc_real_1.jpg & 19_ebc_khorsor)
  for (const sx of [-18.5, 16.5]) {
    for (let z = -6; z <= 22; z += 4) {
      const py = w.height(X + sx, Z + z) - y0;
      B.add("matte", box(0.16, 1.15, 0.16), 0x6b543e, sx, py + 0.55, z);
    }
    const ya = w.height(X + sx, Z - 6) - y0,
      yb = w.height(X + sx, Z + 22) - y0,
      pitch = Math.atan2(ya - yb, 28);
    for (const ry of [0.48, 0.92])
      B.add("satin", cyl(0.035, 0.035, 28.2, 8), 0x268a5e, sx, (ya + yb) * 0.5 + ry, 8, Math.PI / 2 + pitch, 0, 0);
  }
  for (const sx of [-6.3, -2.7]) B.add("metal", cyl(0.05, 0.058, 2.8, 8), 0x1e5c3e, sx, ey + 1.4, 23.5);
  const eSign = sign(
    3.9,
    1.1,
    ["हात्ती प्रजनन तथा तालिम केन्द्र · खोरसोर", "ELEPHANT BREEDING CENTRE · CHITWAN"],
    "#124c2c",
    "#f7eed4",
    768,
  );
  eSign.position.set(-4.5, ey + 2.35, 23.56);
  G.add(eSign);

  B.done(G, true);
  S.G = G;
  S.step = () => {};
  return S;
}

// 9. The arch of the national park over the western road to Sauraha, where it leaves the highway (7242, 6943)
// From photographs of November 2024: green pillars and a yellow beam that steps up over the road.
export function parkArch(view, w) {
  const { x, z, yaw } = PARK_ARCH,
    PILLAR = 4.95, // metres from the middle of the road
    TOP = 4.1,
    DEEP = 0.5,
    y0 = w.height(x, z),
    G = new THREE.Group(),
    B = new Build();
  G.position.set(x, y0, z);
  G.rotation.y = yaw;
  for (const s of [-1, 1]) {
    const px = x + Math.cos(yaw) * s * PILLAR,
      pz = z - Math.sin(yaw) * s * PILLAR,
      foot = w.height(px, pz) - y0;
    B.add("matte", box(0.68, TOP - foot + 0.3, DEEP), 0x2f7a5c, s * PILLAR, (TOP + foot - 0.3) / 2, 0);
    B.add("matte", box(0.95, 0.75, 0.8), 0xb9c4bd, s * PILLAR, foot + 0.2, 0);
    w.addPost(px, pz, 0.5);
  }
  // [x, y] of the right half: along the top from the middle, down the slope, and back along the underside
  const half = [
      [3.3, 5.95],
      [4.4, 4.75],
      [5.3, 4.75],
      [5.3, TOP],
      [3.5, TOP],
      [2.85, 4.95],
    ],
    outline = [...half, ...half.map(([a, b]) => [-a, b]).reverse()].map((p) => new THREE.Vector2(...p));
  B.add(
    "matte",
    new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: DEEP, bevelEnabled: false }),
    0xd9b83c,
    0,
    0,
    -DEEP / 2,
  );
  const words = new THREE.MeshStandardMaterial({
    roughness: 0.8,
    map: canvas(1024, 160, (g, W, H) => {
      g.fillStyle = "#e6c74e";
      g.fillRect(0, 0, W, H);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#3a2c1c";
      g.font = "bold 24px serif";
      g.fillText("WELCOME", W / 2, 22);
      g.fillText("SAURAHA, CHITWAN", W / 2, H - 20);
      g.font = "bold 62px serif";
      g.fillText("CHITWAN NATIONAL PARK", W / 2, H / 2 + 2, W - 250);
      for (const a of [66, W - 66]) {
        g.fillStyle = "#4f9c94";
        g.beginPath();
        g.arc(a, H / 2, 46, 0, TAU);
        g.fill();
        g.fillStyle = "#d8e6cf";
        g.beginPath();
        g.ellipse(a, H / 2 + 4, 27, 15, 0, 0, TAU);
        g.fill();
      }
    }),
  });
  for (const s of [1, -1]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 0.92), words);
    face.position.set(0, 5.45, s * (DEEP / 2 + 0.01));
    if (s < 0) face.rotation.y = Math.PI;
    G.add(face);
  }
  B.done(G, true);
  return { G };
}
