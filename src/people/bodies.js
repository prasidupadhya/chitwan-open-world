// The people of the game: real human bodies, dressed and packed by scripts/people/build_people.py. One skinned mesh and one small picture each, moved by the game's own skeleton.
import * as THREE from "three";
import { bin } from "../engine/assets.js";
import { picture } from "../engine/pictures.js";
let H, D, H2, D2;
const G = new Map(),
  TX = new Map();
// somebody leaves for good: give their skeleton's memory on the graphics card back
export function retire(o) {
  o?.traverse?.((n) => {
    if (n.isSkinnedMesh) n.skeleton.dispose();
  });
  for (const n of o?.userData.wounds || []) n.geometry.dispose();
  return o;
}
export async function loadFolk() {
  const b = await bin("models/people.bin"),
    n = new DataView(b).getUint32(0, true);
  H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  D = [b, 4 + n];
}
/** The full meshes of everybody but the two players. Without them everybody wears the light mesh that they have at a distance. */
export async function loadRest(seen) {
  const b = await bin("models/people-full.bin", seen),
    n = new DataView(b).getUint32(0, true);
  H2 = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  D2 = [b, 4 + n];
}
export const folkIds = () => (H ? Object.keys(H) : []),
  hasFolk = (id) => !!H && Object.hasOwn(H, id);
const PAR = {
    chest: "hip",
    head: "chest",
    aL: "chest",
    fL: "aL",
    aR: "chest",
    fR: "aR",
    lL: "hip",
    sL: "lL",
    lR: "hip",
    sR: "lR",
    tL: "sL",
    tR: "sR",
    gL: "fL",
    gR: "fR",
    kL: "gL",
    kR: "gR",
    hr: "head",
    jw: "head",
    ld: "head",
    bi: "head",
    bo: "head",
    co: "head",
    ck: "head",
    eL: "head",
    eR: "head",
  },
  NM = [
    "hip",
    "chest",
    "head",
    "aL",
    "fL",
    "aR",
    "fR",
    "lL",
    "sL",
    "lR",
    "sR",
    "tL",
    "tR",
    "gL",
    "gR",
    "kL",
    "kR",
    "hr",
    "jw",
    "ld",
    "bi",
    "bo",
    "co",
    "ck",
    "eL",
    "eR",
  ];
function geo(id, far) {
  const k = id + (far ? "~" : "");
  if (G.has(k)) return G.get(k);
  const own = H[id].at !== undefined,
    h = far ? H[id].far : own ? H[id] : H2?.[id];
  if (!h) return null;
  const [b, o0] = far || own ? D : D2;
  let o = o0 + (far ? h.o : h.at);
  const n = h.v,
    g = new THREE.BufferGeometry(),
    at = (name, T, c, norm, w = c) => {
      const a = new T(b, o, n * w),
        ib =
          w === c
            ? new THREE.BufferAttribute(a, c, norm)
            : new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(a, w), c, 0, norm);
      o += a.byteLength;
      g.setAttribute(name, ib);
    };
  at("position", Int16Array, 3, true, 4);
  at("normal", Int8Array, 3, true, 4);
  at("uv", Uint16Array, 2, true);
  at("skinIndex", Uint8Array, 4, false);
  at("skinWeight", Uint8Array, 4, true);
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, o, h.i), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7);
  G.set(k, g);
  return g;
}
function skinM(id) {
  if (TX.has(id)) return TX.get(id);
  const m = new THREE.MeshStandardMaterial({ color: 0xb08a68, roughness: 0.85, side: THREE.DoubleSide });
  m.shadowSide = THREE.FrontSide;
  // skin, hair and clothes share one picture: skin is told by its colour and shines a little, cloth and hair hardly
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      "vec3 sk=diffuseColor.rgb; float rg=sk.r/max(sk.g,.004), roughnessFactor=mix(roughness,.71,smoothstep(.03,.1,sk.r-sk.b)*smoothstep(1.05,1.2,rg)*(1.-smoothstep(2.1,2.8,rg)));",
    );
  };
  TX.set(id, m);
  m.visible = false;
  /* nobody appears before their clothes have loaded */ const show = setTimeout(() => (m.visible = true), 6000);
  const clothes = picture(`people/${id}`);
  clothes.ready.then(
    () => {
      clearTimeout(show);
      m.visible = true;
      m.map = clothes.texture;
      m.alphaTest = 0.42;
      m.color.set(0xffffff);
      m.needsUpdate = true;
    },
    () => {},
  );
  return m;
}
export function makeFolk(id) {
  const h = H[id],
    B = {};
  for (const n of NM) {
    const c = (B[n] = new THREE.Bone()),
      r = h.r[n],
      p = PAR[n];
    if (p) {
      const q = h.r[p];
      c.position.set(r[0] - q[0], r[1] - q[1], r[2] - q[2]);
      B[p].add(c);
    } else c.position.set(...r);
    c.userData.r = c.position.clone();
  }
  const m = new THREE.SkinnedMesh(geo(id, true), skinM(id));
  m.add(B.hip);
  m.bindMode = THREE.DetachedBindMode;
  m.bind(
    new THREE.Skeleton(
      NM.map((n) => B[n]),
      h.m.map((a) => new THREE.Matrix4().fromArray(a)),
    ),
    new THREE.Matrix4(),
  );
  m.bindMode = THREE.AttachedBindMode;
  m.boundingSphere = m.geometry.boundingSphere.clone();
  m.castShadow = true;
  const o = new THREE.Group();
  o.add(m);
  o.scale.setScalar(h.sc);
  o.userData = { B, mesh: m, who: id, at: new THREE.Vector3() };
  m.onBeforeRender = detail;
  return o;
}
const EYE = new THREE.Vector3();
/** Whoever is drawn chooses the full or the light body, by the distance from the camera. The settings say from how far (`folk`). */
function detail(_, scene, camera) {
  const u = this.parent.userData;
  const far =
    EYE.setFromMatrixPosition(camera.matrixWorld).distanceTo(u.at.setFromMatrixPosition(this.matrixWorld)) >
    (scene.userData.folk || 30);
  if (u.far === far) return;
  const wanted = geo(u.who, far);
  if (wanted) u.far = far; // the full bodies may still be on their way: then it is asked again
  this.geometry = wanted || geo(u.who, true);
}
