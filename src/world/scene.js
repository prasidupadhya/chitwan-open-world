// Everything you see that does not move: sky, the real mountains, roads, bridges, houses, poles. Built per tile, dropped behind you.

import "../render/fog.js";
import * as THREE from "three";
import { FILE } from "../engine/assets.js";
import { underway } from "../engine/loading.js";
import { picture } from "../engine/pictures.js";
import { wetU } from "../render/filmLook.js";
import { freeShape, release } from "../render/release.js";
import { clock, look, night, power } from "../render/sharedUniforms.js";
import { simpler } from "../vehicles/carBodies.js";
import { DrawnFloors } from "./drawnFloors.js";
import { facadeAtlas, litPatch, mat4, mats, usePhotos } from "./facadeTextures.js";
import { Houses } from "./houses.js";
import { NOP, canvas, dayU, deep, roomU, surf, tex } from "./materials.js";
import { Roads } from "./roads.js";
import { Sky } from "./sky.js";
import { Open } from "./skyOpenness.js";
import { LampMap, haloMat, lampU } from "./streetLamps.js";
import { StreetObjects } from "./streetObjects.js";
import { Terrain } from "./terrain.js";
import { Nature } from "./vegetation.js";
import { CHUNK, TL, clamp, hyp, lerp } from "./world.js";

const EXPO = 1.42;
const V = new THREE.Vector3(),
  Q = new THREE.Quaternion();
// how far it is to the nearest edge of a square of the map
const shade = (g, on) => {
  for (const o of g.children) o.castShadow = (o.userData.cast ??= o.castShadow) && on;
};
const RINGS = [0, 14, 40, 90, 170], // m, where the river is looked for
  STEPPING = [
    "buddha",
    "seaBeach",
    "harihar",
    "narayaniGantry",
    "klMall",
    "cgLandmark",
    "bhatBhateni",
    "ganeshsthan",
    "bharatpurHosp",
    "chitrasari",
    "chitrasariBridge",
    "ebcWalkway",
    "saurahaChowk",
    "raptiGhat",
    "tandiChowk",
    "tharuMuseum",
  ]; // landmarks with something that moves or lights up
const gap = (a, b, size, x, z) =>
    hyp(Math.max(a * size - x, 0, x - a * size - size), Math.max(b * size - z, 0, z - b * size - size)),
  gapOf = (key, x, z) => {
    const i = key.indexOf("_");
    return gap(+key.slice(0, i), +key.slice(i + 1), CHUNK, x, z);
  },
  gapTo = (T, x, z) => gap(T.a, -T.b - 1, TL, x, z);
/** 1 while the sun is low, 0 at noon. */
const dusk = (y) => 1 - clamp((y - 0.05) / 0.35, 0, 1);
// the ground grid with every second line left out: a quarter of the triangles. The first and last line are the skirt
const thinner = (geometry) => {
  const n = Math.sqrt(geometry.attributes.position.count),
    lines = [0, ...Array.from({ length: (n - 1) / 2 }, (_, i) => i * 2 + 1), n - 1],
    ix = [];
  for (let j = 1; j < lines.length; j++)
    for (let i = 1; i < lines.length; i++) {
      const a = lines[j - 1] * n + lines[i - 1],
        b = lines[j - 1] * n + lines[i],
        c = lines[j] * n + lines[i - 1],
        d = lines[j] * n + lines[i];
      ix.push(a, c, b, b, c, d);
    }
  geometry.setIndex(ix);
};
// One big mesh as several, a square of the map each, so that only those in the picture or in the shadows are drawn
const split = (m, size) => {
  const g = m.geometry,
    P = g.attributes.position,
    ix = g.index.array,
    k = m.scale.x,
    squares = new Map();
  if (ix.length < 9000) return;
  for (let t = 0; t < ix.length; t += 3) {
    const at = Math.floor((P.getX(ix[t]) * k) / size) + "_" + Math.floor((P.getZ(ix[t]) * k) / size);
    let l = squares.get(at);
    if (!l) squares.set(at, (l = []));
    l.push(ix[t], ix[t + 1], ix[t + 2]);
  }
  for (const l of squares.values()) {
    const part = new THREE.BufferGeometry(),
      box = new THREE.Box3();
    part.attributes = g.attributes;
    part.setIndex(l);
    for (const i of l) box.expandByPoint(V.fromBufferAttribute(P, i));
    part.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const o = new THREE.Mesh(part, m.material);
    o.position.copy(m.position);
    o.scale.copy(m.scale);
    o.matrixAutoUpdate = false;
    o.matrix.copy(m.matrix);
    o.castShadow = m.castShadow;
    o.receiveShadow = m.receiveShadow;
    m.parent.add(o);
    o.updateMatrixWorld(true);
    o.userData.at = part.boundingSphere.clone().applyMatrix4(o.matrix);
  }
  m.removeFromParent();
};

// What is left when the scenery is taken down for another graphics setting: the two empty scenes with their cameras, whoever moves, and what the game put here.
const STAYS = new Set(
  "w assets renderer gfx loader scene bg cam bgCam actors extras camP camQ moved nMoved open who garage wardrobe phone friends reducedMotion noBlur pushR foamC statue parked parkStep parkTri indoor".split(
    " ",
  ),
);

// Fetches and unpacks a picture, three tries.
const imageLoader = () => {
  const loader = {
    img: (u, o) => underway(loader.fetch(u, o)),
    fetch: async (u, o = {}) => {
      for (let i = 0; ; i++)
        try {
          const r = await fetch(FILE(u));
          if (!r.ok) throw Error(u);
          return await createImageBitmap(await r.blob(), {
            imageOrientation: "flipY",
            premultiplyAlpha: "none",
            colorSpaceConversion: "none",
            ...o,
          });
        } catch (e) {
          if (i > 1) throw e;
          await new Promise((r) => setTimeout(r, 500));
        }
    },
    load: async (u, ok) => {
      try {
        const b = await loader.img(u),
          t = new THREE.Texture(b);
        t.flipY = false;
        t.needsUpdate = true;
        t.onUpdate = () => {
          b.close?.();
          t.onUpdate = null;
        };
        ok(t);
      } catch {
        new THREE.TextureLoader().load(u, ok);
      }
    },
  };
  return loader;
};

export class Scene3D {
  constructor(renderer, w, assets, gfx) {
    Object.assign(this, { w, assets, renderer, gfx });
    usePhotos(assets.mats);
    this.moved = [];
    this.nMoved = 0;
    this.camP = new THREE.Vector3();
    this.camQ = new THREE.Quaternion();
    this.scene = new THREE.Scene();
    this.bg = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(62, 1, 0.22, 4200);
    this.bgCam = new THREE.PerspectiveCamera(62, 1, 400, 260000);
    this.actors = new THREE.Group(); // people, animals, vehicles and effects: they outlive a change of the setting
    this.scene.add(this.actors);
    this.extras = [];
    this.loader = imageLoader();
    w.offTile = (T) => this.dropTile(T);
    this.build();
  }

  /** `add` puts things of the game into the scenery: now, and again whenever it is built anew. */
  always(add) {
    this.extras.push(add);
    add();
  }

  /** Everything that does not move, with the numbers of the graphics setting. */
  build() {
    const { gfx } = this,
      { q } = gfx,
      S = this.scene;
    this.q = q;
    S.userData.folk = q.folk;
    this.woodT =
      mats &&
      tex(
        canvas(512, 512, (g) => mat4(g, 3, 0, 0, 512, 512)),
        true,
      );
    look.pbr = !!q.pbr;
    look.texture = gfx.texture;
    S.fog = this.bg.fog = new THREE.Fog(0xcfd8dc, 1e-4, 180);
    this.hemi = new THREE.HemisphereLight(0xdfeaf5, 0x8a7a62, 1.2);
    this.sun = new THREE.DirectionalLight(0xfff0d8, 3);
    this.sun.castShadow = q.shadow > 0;
    const sh = this.sun.shadow;
    sh.mapSize.set(q.shadow || 512, q.shadow || 512);
    const R = (this.shR = q.shR);
    Object.assign(sh.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 460 });
    sh.bias = -0.0004;
    sh.normalBias = 0.06;
    S.add(this.hemi, this.sun, this.sun.target);
    this.bgSun = new THREE.DirectionalLight();
    this.bgHemi = new THREE.HemisphereLight();
    this.bg.add(this.bgSun, this.bgSun.target, this.bgHemi);
    this.solid = surf({ vertexColors: true });
    [this.atlas, this.atlasN] = facadeAtlas(q.cell || 256);
    roomU.value = picture("rooms", { anisotropy: 2 }).texture;
    this.wallMat = deep(
      litPatch(
        surf({
          map: this.atlas,
          bumpMap: this.atlas,
          bumpScale: 0.5,
          roughness: 0.86,
          vertexColors: true,
          emissive: 0xffffff,
          emissiveMap: this.atlasN,
          emissiveIntensity: 0.5,
        }),
        look.pbr,
      ),
    );
    this.makeMats();
    this.cube.setIndex([...this.cube.index.array].filter((_, i) => i < 18 || i > 23)); // nobody sees the underside of a house
    this.tilesOn = new Map();
    this.cells = [];
    this.nearC = new Map();
    this.lum = new Map();
    this.props = [];
    this.jobs = [];
    this.lamps = [];
    this.lampMap = new LampMap();
    this.haloWarm = haloMat(2.6);
    this.haloWarm.color.set(0xffdca0);
    this.haloCool = haloMat(2);
    this.haloCool.color.set(0xdfeaff);
    this.makeSky();
    this.terrain = new Terrain(this, q);
    for (const m of [this.terrain.water, this.terrain.waterBg]) thinner(m.geometry); // flat between its measured heights, so it looks the same
    if (q.thin) {
      thinner(this.terrain.bg.geometry);
      const m = (this.mid = this.terrain.inst(this.terrain.mat));
      thinner(m.geometry);
      m.renderOrder = this.terrain.main.renderOrder;
      S.add(m);
    }
    this.nature = new Nature(this, q);
    this.canalMat = this.makeCanalMat();
    this.makeLampBits();
    this.makePoleBits();
    const { w } = this;
    w.drawn = new DrawnFloors((x, z) => Math.max(w.height(x, z), w.deckAt(x, z)?.y ?? -1e9) + w.lift(x, z));
    this.makeProps();
    for (const add of this.extras) add();
  }

  /** Gives all of the scenery back to the graphics chip and the memory. `build` makes it again. */
  dispose() {
    const { w } = this;
    for (const k of [...this.nearC.keys()]) this.dropNear(k);
    for (const T of [...this.tilesOn.values()]) this.dropTile(T);
    for (const p of this.props) if (p.o) p.off?.(p.o);
    const own = new Set();
    this.scene.remove(this.actors);
    for (const scene of [this.scene, this.bg]) {
      scene.traverse((o) => own.add(o));
      scene.clear();
    }
    // landmarks that are out of sight, and all that is kept by name
    for (const holder of [this, this.nature, this.terrain, this.terrain.u, this.lampMap])
      for (const key in holder) if (holder !== this || !STAYS.has(key)) own.add(holder[key]);
    for (const { m } of this.lum.values()) own.add(m);
    release(own);
    this.terrain.lay.clear(); // pictures of the ground that are still on their way
    this.renderer.setRenderTarget(null);
    this.scene.add(this.actors);
    this.scene.environment = null;
    w.onRegion = w.offRegion = null;
    for (const T of w.tiles.values()) for (const key of ["g", "lines", "halo", "rng", "iB", "w0"]) delete T[key];
    for (const key of Object.keys(this)) if (!STAYS.has(key)) delete this[key];
  }
  world2(t) {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  // ---------- per frame ----------
  *tileJob(T) {
    const g = (T.g = new THREE.Group());
    this.farTile(T, g);
    this.scene.add(g);
    yield;
    for (const road = this.roadTile(T, g); !road.next().done; yield)
      // at once: after the first picture its numbers are only on the graphics chip
      if (this.q.thin)
        for (const m of [...g.children])
          if ((m.material === this.asphalt || m.material === this.dirtMat) && !m.userData.at) split(m, 256);
    yield* this.canalTile(T, g);
    yield* this.thingsTile(T, g);
    g.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh) o.updateMatrixWorld();
    });
    g.updateMatrixWorld = NOP;
    this.repaint = 1;
    this.nature.dirty = 1;
  }
  dropTile(T) {
    const g = T.g;
    this.tilesOn.delete(T.k);
    this.jobs = this.jobs.filter((job) => job[0] !== T);
    if (!g) return;
    this.scene.remove(g);
    g.traverse((o) => {
      if (
        o.geometry &&
        ![...this.poleG, this.lampG, this.headG, this.glowG, this.lamp2G, this.head2G].includes(o.geometry)
      )
        o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    this.lamps = this.lamps.filter((l) => l.T !== T);
  }
  dropNear(k) {
    const g = this.nearC.get(k);
    if (!g) return;
    g.traverse((o) => {
      o.geometry?.dispose();
    });
    g.userData.tex?.dispose();
    this.scene.remove(g);
    this.nearC.delete(k);
    this.w.goods.delete(k);
    this.w.apron.delete(k);
    this.w.posts_.delete(k);
    this.hideFar(k, 1);
  }
  /** Are all roads within 130 m of this place built, and the houses within `r` metres? */
  settled(x, z, r) {
    if (!this.want || this.want.some((a) => a[0] < r && !this.nearC.has(a[1]))) return false;
    for (const T of this.w.tiles.values()) if (!T.ready && gapTo(T, x, z) < 130) return false;
    return !this.jobs.some(([T]) => gapTo(T, x, z) < 130);
  }
  /** How much of the scenery around the place of the last `update` stands, from 0 to 1. */
  get share() {
    return this.want?.length ? this.want.filter((a) => this.nearC.has(a[1])).length / this.want.length : 0;
  }
  update(x, z, dt) {
    const { w, q } = this;
    clock.value += dt;
    this.canalN.offset.x -= dt * 0.03;
    w.stream(x, z);
    w.pump(this.rush ? 40 : 2);
    if (hyp(x - this.hx, z - this.hz) > 2500) this.ridge(x, z);
    let built = false;
    if ((this.tick = (this.tick | 0) + 1) % 10 === 0 || !this.want || this.rush) {
      const W = [];
      for (const T of w.tiles.values()) {
        if (!T.ready) continue;
        if (!this.tilesOn.has(T.k)) {
          this.tilesOn.set(T.k, T);
          this.jobs.push([T, this.tileJob(T)]);
        }
        for (const [k, L] of T.chunks) {
          const d = gapOf(k, x, z);
          if (d < q.near) W.push([d, k, L, T]);
          if (T.lines) T.lines.visible = hyp(T.lines.position.x - x, T.lines.position.z - z) < 900;
        }
      }
      this.jobs.sort((a, b) => gapTo(a[0], x, z) - gapTo(b[0], x, z));
      const m = new Map();
      for (const e of W) {
        const o = m.get(e[1]);
        if (o) {
          o[2] = o[2].concat(e[2]);
          o[0] = Math.min(o[0], e[0]);
        } else m.set(e[1], e);
      }
      this.want = [...m.values()].sort((a, b) => a[0] - b[0]);
      const { keep } = this; // a second place where everything stays built: where the game starts, while the title is on
      for (const k of [...this.nearC.keys()])
        if (gapOf(k, x, z) > q.near + 90 && !(keep && gapOf(k, keep.x, keep.z) < q.near + 90)) this.dropNear(k);
      for (const [k, o] of this.lum)
        if (hyp(-2048 + (o.i + 0.5) * 512 - x, -2560 + (o.j + 0.5) * 512 - z) > 1300) {
          o.t?.dispose();
          /* the picture itself is left to the garbage collector: a house further off may still be wearing it */ this.lum.delete(
            k,
          );
        }
      for (const p of this.props) {
        const d = hyp(p.x - x, p.z - z);
        if (d < p.r && !p.o && w.ready(p.x, p.z) | (d < p.r * 0.4)) {
          p.o = p.build();
          built = true;
          if (p.keep && !p.floors) {
            p.floors = 1;
            w.drawn.add(p.o);
          }
          if (q.thin)
            p.o.traverse((o) => {
              const g = o.geometry;
              if (q.bare) o.castShadow = false;
              if (
                !o.isMesh ||
                o.userData.whole ||
                g.userData.shared || // an animal: the graphics chip may have the only copy
                !g.attributes.normal ||
                (g.index || g.attributes.position).count * (o.isInstancedMesh ? o.count : 1) < 9000
              )
                return;
              const thin = simpler(g, q.thin);
              if (!p.keep) g.dispose();
              o.geometry = thin;
            }); // landmarks are single dense shapes
          this.scene.add(p.o);
          p.on?.(p.o);
          break;
        } else if (p.o && d > p.r * 1.35 + 100 && !(keep && hyp(p.x - keep.x, p.z - keep.z) < p.r * 1.35 + 100)) {
          this.scene.remove(p.o);
          p.off?.(p.o);
          p.o.traverse((o) => {
            if (!p.keep) freeShape(o.geometry);
            if (o.isInstancedMesh) o.dispose();
          });
          p.o = null;
        }
      }
    }
    let n = null;
    for (const a of this.want)
      if (!this.nearC.has(a[1])) {
        n = a;
        break;
      }
    const t0 = performance.now(),
      ms = this.rush ? 60 : 2.6;
    // the nearest goes first: the road you stand on before the houses along it. And while there are always more houses to
    // build, every third picture still belongs to the roads
    if (this.jobs.length && (!n || gapTo(this.jobs[0][0], x, z) <= n[0] || this.tick % 3 === 0))
      while (this.jobs.length && performance.now() - t0 < ms) if (this.jobs[0][1].next().done) this.jobs.shift();
    if (n) {
      if (this.jobK !== n[1]) {
        this.jobK = n[1];
        this.job = this.nearJob(n[1], n[2]);
      }
      while (performance.now() - t0 < ms)
        if (this.job.next().done) {
          if (q.thin)
            for (const m of [...this.nearC.get(n[1]).children])
              if (m.material === this.wallMat || m.material === this.paveMat) split(m, q.bare ? 86 : 64);
          this.jobK = null;
          break;
        }
    }
    if (this.tick % 9 === 0) {
      this.thinOut(x, z);
      this.parkStep?.(x, z);
    }
    this.busy = !!n || built || this.jobs.length > 0 || w.jobs.length > 0;
    const sy = w.height(x, z);
    this.gfx.step(x, z);
    this.scene.fog.far = this.skyU.fogK.value.y = lerp(this.skyU.fogK.value.y, Math.min(sy, 330), 0.05);
    this.skyU.fogK.value.x = this.scene.fog.near;
    const tx = (this.shR * 2) / (q.shadow || 512),
      sc = this.sunDir,
      rx = (this.shX ||= new THREE.Vector3()),
      ry = (this.shY ||= new THREE.Vector3());
    this.cam.getWorldDirection(rx);
    let cx = x + rx.x * this.shR * 0.42,
      cz = z + rx.z * this.shR * 0.42;
    rx.set(-sc.z, 0, sc.x).normalize();
    ry.crossVectors(sc, rx);
    const u = Math.round((cx * rx.x + cz * rx.z) / tx) * tx,
      vv = Math.round((cx * ry.x + sy * ry.y + cz * ry.z) / tx) * tx,
      ww = cx * sc.x + sy * sc.y + cz * sc.z;
    const px = rx.x * u + ry.x * vv + sc.x * ww,
      py = rx.y * u + ry.y * vv + sc.y * ww,
      pz = rx.z * u + ry.z * vv + sc.z * ww;
    this.sun.target.position.set(px, py, pz);
    this.sun.position.set(px + sc.x * 230, py + sc.y * 230, pz + sc.z * 230); // shadow map steps in whole texels, so edges do not crawl
    this.lampMat.color.setScalar(lerp(0.75, 1.6, night.value) * (power.value ? 1 : 0.2));
    this.glowMat.opacity = night.value * power.value;
    const lit = night.value * power.value;
    lampU.uLampS.value = lit * 1.5;
    {
      const q = lampU.uLampP.value;
      q.w = Math.abs(q.w - sy) > 6 ? sy : lerp(q.w, sy, 0.08);
    }
    this.haloWarm.opacity = this.haloCool.opacity = lit * (this.post?.keep ? 0.3 : 1);
    for (const T of this.tilesOn.values()) if (T.halo) for (const h of T.halo) h.visible = lit > 0.05;
    if (this.tick % 20 === 1) {
      let n = 0;
      for (const l of this.lamps) if (hyp(l.x - x, l.z - z) < 55) n++;
      this.eyeT = this.indoor ? 0 : clamp(1 - n * 0.4 - (w.near(x, z).length ? 0.35 : 0), 0, 1);
    }
    const eye = (this.eye = lerp(
      this.eye ?? 0,
      this.eyeT || 0,
      1 - Math.exp(-dt * ((this.eyeT || 0) > (this.eye || 0) ? 0.7 : 2.2)),
    ));
    wetU.uClk.value = clock.value % 1000;
    {
      const H = this.skyU.hor.value,
        k = 0.15 * (1 - night.value);
      dayU.value.set(H.r * k, H.g * k, H.b * k);
    }
    if (this.airport?.G.parent) this.airport.step(dt);
    if (this.chowk?.G.parent) this.chowk.step(dt, this.lastH || 12, this.skyU.hor.value, this.sun.color);
    for (const name of STEPPING) if (this[name]?.G.parent) this[name].step();
    if (this.foamC) {
      const H = this.skyU.hor.value,
        L = this.sun.color,
        k = this.sun.intensity * 0.16;
      this.foamC.value.setRGB(H.r * 0.7 + L.r * k, H.g * 0.7 + L.g * k, H.b * 0.7 + L.b * k);
    }
    if (this.tick % 15 === 1 && look.pbr) {
      let L = null,
        d = 1e9;
      for (let i = 0; i < 40; i++) {
        const r = RINGS[i >> 3],
          a = i * 0.785,
          X = x + Math.cos(a) * r,
          Z = z + Math.sin(a) * r,
          l = w.waterLevel(X, Z);
        if (l != null && l > w.height(X, Z) + 0.1 && r < d) {
          d = r;
          L = l;
        }
      }
      const q = w.nearestRoad(x, z, 5);
      this.mirW = L !== null && (d < 20 || !q || q.d > q.r.w / 2 + 3 || wetU.uWet.value < 0.15) ? L : null;
    } /* the one mirror shows the river when you are by it, else the puddles around you */
    {
      const m = this.mirW ?? w.surface(x, z) + 0.02;
      this.mirY = Math.abs(m - (this.mirY ?? 1e9)) > 1.5 || this.mirW != null ? m : lerp(this.mirY, m, 0.06);
    }
    this.renderer.toneMappingExposure = lerp(
      lerp(1.9, EXPO, clamp((this.sunDir.y - 0.02) / 0.3, 0, 1)) * (1 + 0.5 * (this.overcast || 0) ** 2),
      1.15 + eye * 0.92,
      night.value,
    );
    // Medium and High have an eye that opens up in the evening (Eye in mediumPipeline.js). Low follows the sun instead
    if (!q.pbr) this.renderer.toneMappingExposure *= 1 + 0.7 * dusk(this.sunDir.y) * (1 - night.value);
    /* away from the lamps your eyes get used to the dark, within a couple of seconds */ this.nature.rush = this.rush;
    this.nature.update(x, z, dt);
    this.cam.updateMatrixWorld();
    this.terrain.update(this.cam, dt);
    if (this.mid) this.splitGround();
  }
  splitGround() {
    // ground patches further off than 450 m go to the coarser grid
    const from = this.terrain.main,
      to = this.mid,
      { x, z } = this.cam.position,
      A = from.geometry.attributes,
      B = to.geometry.attributes;
    let near = 0,
      far = 0;
    to.position.copy(from.position);
    for (let i = 0; i < from.geometry.instanceCount; i++) {
      const s = A.iO.getZ(i),
        half = s / 2,
        d = hyp(
          Math.max(Math.abs(A.iO.getX(i) + half + from.position.x - x) - half, 0),
          Math.max(Math.abs(A.iO.getY(i) + half + from.position.z - z) - half, 0),
        ),
        T = d > 450 ? B : A,
        k = d > 450 ? far++ : near++;
      T.iO.setXYZ(k, A.iO.getX(i), A.iO.getY(i), A.iO.getZ(i));
      T.iL.setXYZ(k, A.iL.getX(i), A.iL.getY(i), A.iL.getZ(i));
    }
    from.geometry.instanceCount = near;
    to.geometry.instanceCount = far;
    to.visible = far > 0;
    B.iO.needsUpdate = B.iL.needsUpdate = true;
  }
  thinOut(x, z) {
    // small house parts, shadows and road surfaces only as far as they can be seen
    const { q } = this,
      at = this.sun.target.position,
      s = this.sunDir,
      cast = this.shR + Math.min(45, (10 * hyp(s.x, s.z)) / Math.max(s.y, 0.1)); // the lower the sun, the longer the shadows
    for (const [k, g] of this.nearC) {
      const d = gapOf(k, x, z),
        m = g.userData.trim;
      if (m) m.visible = d < q.trim;
      shade(g, gapOf(k, at.x, at.z) < cast);
    }
    for (const T of this.tilesOn.values()) {
      if (!T.g) continue;
      const d = gapTo(T, x, z);
      shade(T.g, !q.bare && gapTo(T, at.x, at.z) < cast);
      for (const m of T.g.children) {
        const u = m.material,
          { at } = m.userData;
        if (u === this.farMat) m.visible = d < q.roads * 2;
        else if (
          u === this.asphalt ||
          u === this.dirtMat ||
          u === this.markMat ||
          u === this.solid ||
          u === this.wallMat
        )
          m.visible = (at ? hyp(at.center.x - x, at.center.z - z) - at.radius : d) < q.roads;
      }
    }
    for (let i = this.cells.length; i--;) {
      const c = this.cells[i],
        d = hyp(c.x - x, c.z - z);
      if (!c.m.parent) this.cells.splice(i, 1);
      else {
        c.m.visible = d < Math.min(c.r, q.roads);
        c.m.castShadow = c.m.userData.cast && d < cast + 120;
      }
    }
  }
  // ---------- between two steps ----------
  // The game moves in even steps, the screen has its own pace: what moves is drawn between its last two places.
  track(o) {
    const e = (this.moved[this.nMoved++] ||= { p: new THREE.Vector3(), q: new THREE.Quaternion() });
    e.o = o;
    e.p.copy(o.position);
    e.q.copy(o.quaternion);
  }
  between(k) {
    const { cam } = this;
    this.camP.copy(cam.position);
    this.camQ.copy(cam.quaternion);
    for (let i = 0; i < this.nMoved; i++) {
      const { o, p, q } = this.moved[i];
      if (p.distanceToSquared(o.position) > 9 || (p.equals(o.position) && q.equals(o.quaternion))) continue; // a jump is a jump
      V.lerpVectors(p, o.position, k);
      Q.slerpQuaternions(q, o.quaternion, k);
      if (o === cam) {
        cam.position.copy(V);
        cam.quaternion.copy(Q);
      } else {
        this.moved[i].on = 1;
        o.matrixAutoUpdate = false;
        o.matrix.compose(V, Q, o.scale);
        o.matrixWorldNeedsUpdate = true;
      }
    }
  }
  back() {
    this.cam.position.copy(this.camP);
    this.cam.quaternion.copy(this.camQ);
    for (let i = 0; i < this.nMoved; i++) {
      const e = this.moved[i];
      if (e.on) e.o.matrixAutoUpdate = true;
      e.on = 0;
    }
  }
  // where the player, or their vehicle, is drawn in this picture
  whoAt() {
    const o = this.who.veh?.m || this.who.mesh;
    return o.matrixAutoUpdate ? o.position : V.setFromMatrixPosition(o.matrix);
  }
  mirrorHide(off, reach) {
    if (this.mirW == null) off(this.terrain.main);
    off(this.terrain.water);
    off(this.mid);
    off(this.terrain.bg);
    off(this.terrain.waterBg);
    for (const m of this.nature.under.meshes) off(m);
    off(this.gfx.horizon.trees);
    if (reach < 1000) {
      // a small mirror: only what stands close by
      const { x, z } = this.cam.position;
      off(this.nature.far);
      for (const [k, g] of this.nearC) if (gapOf(k, x, z) > reach) off(g);
      for (const T of this.tilesOn.values()) if (T.g && gapTo(T, x, z) > reach) off(T.g);
    }
    for (const g of this.nearC.values()) off(g.userData.trim); // too small to see in a puddle
    for (const g of this.tilesOn.values())
      for (const m of g.g?.children || [])
        if (m.material === this.asphalt || m.material === this.dirtMat || m.material === this.markMat) off(m);
    this.nature.mirrorHide?.(off);
  }
  render(dt) {
    if (this.clouds) {
      this.skyU.uClOn.value = 0;
      if (!this.indoor) {
        const e = this.cam.position;
        this.open ||= new Open(this.w);
        this.open.k = 1 - 0.5 * night.value;
        /* lanes stay readable at night */ this.open.step(e.x, e.z, this.rush);
        this.clouds.step(dt || 0.016, this.overcast || 0, night.value, this.mirY || 200);
        this.clouds.march(this.cam, this.skyU, night.value);
      }
    }
    this.gfx.sky.draw();
    this.gfx.reflect(this.mirY ?? 0);
    if (this.post) this.post.render(dt, night.value);
    else this.draw();
  }
  draw() {
    const { renderer: R, cam, bgCam: b } = this;
    if (this.indoor) {
      R.autoClear = true;
      R.render(this.indoor, cam);
      return;
    }
    R.autoClear = false;
    R.clear();
    b.fov = cam.fov;
    b.aspect = cam.aspect;
    b.view = cam.view && Object.assign((this.bgView ||= {}), cam.view);
    b.updateProjectionMatrix();
    b.quaternion.copy(cam.quaternion);
    b.position.copy(cam.position);
    this.dome.position.copy(cam.position);
    const s = R.shadowMap.needsUpdate;
    R.shadowMap.needsUpdate = false;
    R.render(this.bg, b);
    R.shadowMap.needsUpdate = s;
    R.clearDepth();
    R.render(this.scene, cam);
  }
  resize(w, h) {
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }
}

Object.assign(Scene3D.prototype, Sky, Roads, StreetObjects, Houses);
