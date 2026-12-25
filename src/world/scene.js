// Everything you see that does not move: sky, the real mountains, roads, bridges, houses, poles. Built per tile, dropped behind you.

import "../render/fog.js";
import * as THREE from "three";
import { FILE } from "../engine/assets.js";
import { Mirror, wetU } from "../render/filmLook.js";
import { clock, look, night, power } from "../render/sharedUniforms.js";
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
import { CHUNK, clamp, hyp, lerp } from "./world.js";

const EXPO = 1.42;

export class Scene3D {
  constructor(renderer, w, assets, q) {
    Object.assign(this, { w, q, assets, renderer });
    usePhotos(assets.mats);
    this.woodT =
      mats &&
      tex(
        canvas(512, 512, (g) => mat4(g, 3, 0, 0, 512, 512)),
        true,
      );
    look.pbr = !!q.pbr;
    const S = (this.scene = new THREE.Scene());
    this.bg = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(62, 1, 0.22, 4200);
    this.bgCam = new THREE.PerspectiveCamera(62, 1, 400, 260000);
    S.fog = this.bg.fog = new THREE.Fog(0xcfd8dc, 1e-4, 180);
    this.hemi = new THREE.HemisphereLight(0xdfeaf5, 0x8a7a62, 1.2);
    this.sun = new THREE.DirectionalLight(0xfff0d8, 3);
    this.sun.castShadow = q.shadow > 0;
    const sh = this.sun.shadow;
    sh.mapSize.set(q.shadow || 512, q.shadow || 512);
    const R = (this.shR = q.shadow > 2048 ? 95 : q.shadow > 1024 ? 72 : 48);
    Object.assign(sh.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 460 });
    sh.bias = -0.0004;
    sh.normalBias = 0.06;
    S.add(this.hemi, this.sun, this.sun.target);
    this.bgSun = new THREE.DirectionalLight();
    this.bgHemi = new THREE.HemisphereLight();
    this.bg.add(this.bgSun, this.bgSun.target, this.bgHemi);
    this.loader = {
      img: async (u, o = {}) => {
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
          const b = await this.loader.img(u),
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
    this.solid = surf({ vertexColors: true });
    [this.atlas, this.atlasN] = facadeAtlas(q.cell || 256);
    {
      const t = (roomU.value = new THREE.Texture());
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 2;
      this.loader.img("textures/rooms.webp").then((i) => {
        t.image = i;
        t.needsUpdate = true;
      });
    }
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
    this.tilesOn = new Map();
    this.cells ||= [];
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
    this.nature = new Nature(this, q);
    this.canalMat = this.makeCanalMat();
    this.makeLampBits();
    this.makePoleBits();
    this.makeProps();
    w.offTile = (T) => this.dropTile(T);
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
    yield* this.roadTile(T, g);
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
    if (!g) return;
    T.off = 1;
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
  settled(r = 130) {
    return !!this.want && !this.jobs.length && !this.want.some((a) => a[0] < r && !this.nearC.has(a[1]));
  } // is the street around the player built?
  update(x, z, dt) {
    const { w, q } = this;
    clock.value += dt;
    this.canalN.offset.x -= dt * 0.03;
    w.stream(x, z);
    w.pump(this.rush ? 40 : 2);
    if (hyp(x - this.hx, z - this.hz) > 2500) this.ridge(x, z);
    if ((this.tick = (this.tick | 0) + 1) % 10 === 0 || !this.want || this.rush) {
      const W = [];
      for (const T of w.tiles.values()) {
        if (!T.ready) continue;
        if (!this.tilesOn.has(T.k)) {
          this.tilesOn.set(T.k, T);
          this.jobs.push([T, this.tileJob(T)]);
        }
        for (const [k, L] of T.chunks) {
          const [a, b] = k.split("_").map(Number),
            d = hyp(
              Math.max(a * CHUNK - x, 0, x - a * CHUNK - CHUNK),
              Math.max(b * CHUNK - z, 0, z - b * CHUNK - CHUNK),
            );
          if (d < q.near) W.push([d, k, L, T]);
          if (T.lines) T.lines.visible = hyp(T.lines.position.x - x, T.lines.position.z - z) < 900;
        }
      }
      const m = new Map();
      for (const e of W) {
        const o = m.get(e[1]);
        if (o) {
          o[2] = o[2].concat(e[2]);
          o[0] = Math.min(o[0], e[0]);
        } else m.set(e[1], e);
      }
      this.want = [...m.values()].sort((a, b) => a[0] - b[0]);
      for (const k of [...this.nearC.keys()]) {
        const [a, b] = k.split("_").map(Number);
        if (
          hyp(Math.max(a * CHUNK - x, 0, x - a * CHUNK - CHUNK), Math.max(b * CHUNK - z, 0, z - b * CHUNK - CHUNK)) >
          q.near + 90
        )
          this.dropNear(k);
      }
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
          this.scene.add(p.o);
          p.on?.(p.o);
          break;
        } else if (p.o && d > p.r * 1.35 + 100) {
          this.scene.remove(p.o);
          p.off?.(p.o);
          p.o.traverse((o) => {
            if (!p.keep) o.geometry?.dispose();
            if (o.isInstancedMesh) o.dispose();
          });
          p.o = null;
        }
      }
    }
    const n = this.want.find((a) => !this.nearC.has(a[1])),
      t0 = performance.now(),
      ms = this.rush ? 60 : 2.6;
    if (n) {
      if (this.jobK !== n[1]) {
        this.jobK = n[1];
        this.job = this.nearJob(n[1], n[2]);
      }
      while (performance.now() - t0 < ms)
        if (this.job.next().done) {
          this.jobK = null;
          break;
        }
    }
    if (this.jobs.length && (!n || this.rush || this.tick % 3 === 0)) {
      while (this.jobs.length && performance.now() - t0 < ms) {
        const [T, j] = this.jobs[0];
        if (T.off || T.dead || j.next().done) this.jobs.shift();
      }
    }
    if (this.tick % 9 === 0)
      for (const g of this.nearC.values()) {
        const m = g.userData.trim;
        if (m) m.visible = hyp(m.userData.c[0] - x, m.userData.c[1] - z) < 215;
      }
    if (this.tick % 9 === 0) {
      this.parkStep?.(x, z);
      for (let i = this.cells.length; i--;) {
        const c = this.cells[i];
        if (!c.m.parent) this.cells.splice(i, 1);
        else c.m.visible = hyp(c.x - x, c.z - z) < c.r;
      }
    }
    this.busy = !!n || this.jobs.length > 0 || w.jobs.length > 0;
    const sy = w.height(x, z);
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
        const r = [0, 14, 40, 90, 170][i >> 3],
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
    /* away from the lamps your eyes get used to the dark, within a couple of seconds */ this.nature.rush = this.rush;
    this.nature.update(x, z, dt);
    this.cam.updateMatrixWorld();
    this.terrain.update(this.cam, dt);
  }
  mirrorHide(off) {
    if (this.mirW == null) off(this.terrain.main);
    off(this.terrain.water);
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
    if (this.indoor) wetU.uMirY.value.y = 0;
    else if (this.q.post && (wetU.uWet.value > 0.02 || this.mirW != null)) {
      /* drawing the town a second time for the puddles is for real graphics cards only; elsewhere puddles mirror the sky */ this.mir ||=
        new Mirror(this, 896);
      if ((this.mir.n = (this.mir.n | 0) + 1) % 2) this.mir.render(this.mirY ?? 0);
    } else wetU.uMirY.value.y = 0;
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
    b.view = cam.view && { ...cam.view };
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
