// Runs in the page: is everything there that the map says? It compares the map with what really stands in the scene, so a
// builder that stops, a tile that is skipped or a part that is left out shows up here, whatever the reason.
//
//   MISSING(r, far)   what the map has within r metres of the player and the scene does not, in words. Empty is good.
//                     Out to `far` metres every tenth road is looked at, too
//   CENSUS()     triangles of every kind of surface that is shown, to compare one moment with another
//   ROADSHARE()  draws the picture with and without the roads: the part of it that is road, from 0 to 1
export function sceneryHelpers() {
  const three = window.THREE_;
  const shown = (o) => {
    for (; o; o = o.parent) if (!o.visible) return false;
    return true;
  };
  const spot = (x, z) => `${Math.round(x)}_${Math.round(z)}`;
  const roadMeshes = () => {
    const found = [];
    for (const T of VIEW.tilesOn.values())
      for (const m of T.g?.children || []) if ([VIEW.asphalt, VIEW.dirtMat].includes(m.material)) found.push(m);
    return found;
  };

  window.MISSING = (radius, beyond = radius) => {
    const { w, p } = G;
    const words = [];
    const far = (x, z) => Math.hypot(x - p.x, z - p.z);
    const down = new three.Vector3(0, -1, 0);
    const ray = new three.Raycaster();
    const surfaces = roadMeshes().filter(shown);
    const lies = (mesh, x, z) => {
      ray.set(new three.Vector3(x, w.height(x, z) + 60, z), down);
      return ray.intersectObjects(mesh, false).length > 0;
    };
    let roads = 0;
    const bare = [];
    for (const r of w.roads) {
      if (r.deck || r.bridge || !w.ready(r.mx, r.mz)) continue;
      for (let d = 2; d < r.len - 1; d += 12) {
        const { x, z } = w.along(r, d, 0);
        if (far(x, z) > (r.i % 10 || d > 2 ? radius : beyond)) continue;
        roads++;
        if (!lies(surfaces, x, z)) bare.push([Math.round(x), Math.round(z)]);
      }
    }
    // canals and ponds without water are dry trenches
    const water = [];
    for (const T of VIEW.tilesOn.values())
      for (const m of T.g?.children || []) if (m.material === VIEW.canalMat && shown(m)) water.push(m);
    const dry = [];
    let wet = 0;
    for (const o of w.water)
      for (let k = 2; k < o.p.length; k += 2) {
        const [x, z] = [(o.p[k] + o.p[k - 2]) / 2, (o.p[k + 1] + o.p[k - 1]) / 2];
        if (far(x, z) > radius || !w.ready(x, z)) continue;
        wet++;
        if (!lies(water, x, z)) dry.push([Math.round(x), Math.round(z)]);
      }
    if (dry.length > wet * 0.02)
      words.push(`water at ${dry.length} of ${wet} places of the canals, like ${dry.slice(0, 3).join(" and ")}`);
    // big roads are cut into squares, so that only those in the picture are drawn
    const whole = surfaces.filter(
      (m) => m.material === VIEW.asphalt && !m.userData.at && m.geometry.index.count >= 9000,
    );
    if (VIEW.q.thin && whole.length) words.push(`the cut through ${whole.length} big roads`);
    if (!w.ready(p.x, p.z)) words.push("the ground under the player");
    if (bare.length > roads * 0.01)
      words.push(`road at ${bare.length} of ${roads} places, like ${bare.slice(0, 3).join(" and ")}`);

    for (const T of w.tiles.values()) {
      if (
        !T.ready ||
        Math.hypot(...[T.a * 1024 + 512 - p.x, -T.b * 1024 - 512 - p.z].map((d) => Math.max(0, Math.abs(d) - 512))) >
          radius
      )
        continue;
      const stands = (what, wants, ...shapes) => {
        const at = new Set();
        for (const m of T.g?.children || [])
          if (m.isInstancedMesh && shown(m) && shapes.includes(m.geometry))
            for (let i = 0; i < m.count; i++)
              at.add(
                spot(
                  m.instanceMatrix.array[i * 16 + 12] + m.position.x,
                  m.instanceMatrix.array[i * 16 + 14] + m.position.z,
                ),
              );
        const near = wants.filter((o) => far(o.x, o.z) < radius);
        const gone = near.filter((o) => !at.has(spot(o.x, o.z)));
        if (gone.length) words.push(`${what} of tile ${T.k}: ${gone.length} of ${near.length}`);
      };
      stands("poles", T.poles, ...VIEW.poleG);
      const lamps = VIEW.lamps.filter((l) => l.T === T);
      stands("street lamps", lamps, VIEW.lampG, VIEW.lamp2G);
      stands("lights of the lamps", lamps, VIEW.headG, VIEW.head2G);
      if (T.poles.length && !lamps.length && T.g?.children.length < 3) words.push(`things of tile ${T.k}`);
      if (T.wires.length && !T.lines) words.push(`wires of tile ${T.k}`);
      let gone = 0;
      let all = 0;
      for (const [key, houses] of T.chunks) {
        const from = T.rng?.get(key)?.[0];
        houses.forEach((house, i) => {
          if (house.home) return;
          all++;
          if (!VIEW.nearC.get(key)?.children.length && !(T.iB?.array[(from + i) * 4] > 0)) gone++;
        });
      }
      if (gone) words.push(`houses of tile ${T.k}: ${gone} of ${all}`);
    }
    return words;
  };

  window.CENSUS = () => {
    const names = new Map();
    for (const [prefix, holder] of [
      ["nature.", VIEW.nature],
      ["terrain.", VIEW.terrain],
      ["", VIEW],
    ])
      for (const key in holder) for (const m of [holder[key]].flat()) if (m?.isMaterial) names.set(m, prefix + key);
    const kinds = {};
    const visit = (o) => {
      if (!o.visible || o === VIEW.actors) return;
      const { geometry: g } = o;
      if (g) {
        const parts = o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1;
        const name = names.get([o.material].flat()[0]) || "other";
        const points = Math.min((g.index || g.attributes.position)?.count || 0, g.drawRange.count);
        kinds[name] = (kinds[name] || 0) + points * parts;
      }
      o.children.forEach(visit);
    };
    visit(VIEW.scene);
    visit(VIEW.bg);
    return kinds;
  };

  window.ROADSHARE = () => {
    const small = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const [wide, high] = [160, 90];
    const picture = () => {
      for (let i = 0; i < 2; i++) VIEW.render(0.03);
      small.drawImage(document.getElementById("c"), 0, 0, wide, high);
      return small.getImageData(0, 0, wide, high).data;
    };
    const roads = roadMeshes().filter((m) => m.visible);
    const before = picture();
    for (const m of roads) m.visible = false;
    const after = picture();
    for (const m of roads) m.visible = true;
    let changed = 0;
    for (let i = 0; i < before.length; i += 4)
      if (
        Math.abs(before[i] - after[i]) +
          Math.abs(before[i + 1] - after[i + 1]) +
          Math.abs(before[i + 2] - after[i + 2]) >
        12
      )
        changed++;
    return changed / (wide * high);
  };
}
