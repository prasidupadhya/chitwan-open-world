// Blood that soaks into clothes and skin: a small copy of the body around the wound, moved by the same skeleton.
import * as THREE from "three";

const MOST = 6, // wounds one body shows
  P = new THREE.Vector3(),
  C = new THREE.Vector3(),
  N = new THREE.Vector3(),
  T = new THREE.Vector3(),
  U = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0),
  S = new THREE.Vector3();

// a dark middle, a ragged edge and a few drops that ran down
const soaked = () => {
  const c = document.createElement("canvas"),
    g = c.getContext("2d"),
    R = Math.random;
  c.width = c.height = 128;
  const blot = (x, y, r, col) => {
    g.fillStyle = col;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };
  for (let i = 0; i < 22; i++) blot(64 + Math.cos(i) * 20 * R(), 54 + Math.sin(i) * 20 * R(), 9 + R() * 11, "#4d0507");
  for (let i = 0; i < 5; i++) {
    const x = 42 + i * 11,
      l = 14 + R() * 32;
    for (let y = 0; y < l; y += 2) blot(x + Math.sin(y * 0.2 + i), 70 + y, 2.6 - (y / l) * 0.9, "#480508");
  }
  for (let i = 0; i < 8; i++) blot(64 + (R() - 0.5) * 16, 54 + (R() - 0.5) * 16, 7, "#2a0304");
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

let M;
const material = () =>
  (M ||= new THREE.MeshStandardMaterial({
    map: soaked(),
    transparent: true,
    depthWrite: false,
    roughness: 0.75,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  }));

export const showWounds = (on) => M && (M.visible = on);

/** Marks the skin or clothes of a person nearest to a point in the world. w and h: size of the mark in metres. */
export function wound(person, x, y, z, w, h = w) {
  const { mesh } = person.userData,
    { position, normal, skinIndex, skinWeight } = mesh.geometry.attributes,
    index = mesh.geometry.index.array,
    { boneInverses } = mesh.skeleton;
  person.still = false;
  person.updateMatrixWorld(true);
  let best = -1,
    near = 1e9;
  for (let i = 0; i < position.count; i += 2) {
    const d = mesh
      .getVertexPosition(i, P)
      .applyMatrix4(mesh.matrixWorld)
      .distanceToSquared(S.set(x, y, z));
    if (d < near) {
      near = d;
      best = i;
    }
  }
  if (best < 0) return;
  // from here on in the pose the body was made in
  const scale = new THREE.Vector3().setFromMatrixScale(boneInverses[0]);
  C.fromBufferAttribute(position, best).multiply(scale);
  N.fromBufferAttribute(normal, best).normalize();
  T.crossVectors(UP, N);
  if (T.lengthSq() < 0.01) T.set(1, 0, 0);
  T.normalize();
  U.crossVectors(N, T);
  const out = { position: [], normal: [], uv: [], skinIndex: [], skinWeight: [] },
    reach = Math.max(w, h);
  for (let i = 0; i < index.length; i += 3) {
    let hit = false;
    for (let k = 0; k < 3 && !hit; k++) {
      const v = index[i + k];
      hit =
        P.fromBufferAttribute(position, v).multiply(scale).distanceToSquared(C) < reach * reach &&
        P.fromBufferAttribute(normal, v).dot(N) > 0;
    }
    if (!hit) continue;
    for (let k = 0; k < 3; k++) {
      const v = index[i + k];
      out.position.push(position.getX(v), position.getY(v), position.getZ(v));
      out.normal.push(normal.getX(v), normal.getY(v), normal.getZ(v));
      P.fromBufferAttribute(position, v).multiply(scale).sub(C);
      out.uv.push(0.5 + P.dot(T) / w, 0.58 + P.dot(U) / h);
      for (const [name, a] of [
        ["skinIndex", skinIndex],
        ["skinWeight", skinWeight],
      ])
        out[name].push(a.getX(v), a.getY(v), a.getZ(v), a.getW(v));
    }
  }
  const g = new THREE.BufferGeometry();
  for (const name in out)
    g.setAttribute(
      name,
      name === "skinIndex"
        ? new THREE.Uint16BufferAttribute(out[name], 4)
        : new THREE.Float32BufferAttribute(out[name], name === "skinWeight" ? 4 : name === "uv" ? 2 : 3),
    );
  g.boundingSphere = mesh.geometry.boundingSphere;
  const mark = new THREE.SkinnedMesh(g, material());
  mark.bind(mesh.skeleton, mesh.bindMatrix);
  mark.boundingSphere = mesh.boundingSphere;
  mark.receiveShadow = true;
  mark.renderOrder = 1;
  const list = (person.userData.wounds ||= []);
  list.push(mark);
  person.add(mark);
  if (list.length > MOST) {
    const old = list.shift();
    person.remove(old);
    old.geometry.dispose();
  }
}
