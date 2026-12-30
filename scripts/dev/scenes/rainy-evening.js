// A rainy evening by a roadside eatery, on foot and at the wheel, to compare before and after a change of the picture.
export default async function rainyEvening({ grab, setting, settle, show, stand }) {
  const out = {};
  const road = G.w.nearestRoad(-300, -745, 2);
  const along = Math.atan2(road.dx, road.dz);
  const sky = (hour, wet, rain) => {
    setting(hour, wet);
    if (rain) G.weather.set("rain");
    Object.assign(G.weather, { rain, wet, cloud: rain ? 1 : 0.1, bolt: 99 });
  };
  const clear = () => {
    G.viewN = 0;
    G.input.y = 0;
    if (G.p.veh) G.exit();
    for (const v of [...G.vehicles]) G.removeVehicle(v);
  };
  const shot = async (name) => {
    await settle();
    await grab(name);
    out[name] = VIEW.renderer.info.render.calls;
  };

  sky(17.35, 0, 0);
  await stand(road.x, road.z, along);
  await shot("1-dusk-dry");
  sky(18.1, 0.95, 1);
  await shot("2-dusk-rain");
  sky(20.5, 0.95, 1);
  await stand(-465, -956, Math.atan2(-5, -4));
  await shot("3-stall-night");

  for (const [name, kind, view] of [
    ["4-truck-night", "truck", 0],
    ["5-car-night", "suv", 0],
    ["6-inside-car", "suv", 2],
  ]) {
    clear();
    await stand(road.x, road.z, along);
    clear();
    const v = G.addVehicle(kind, road.x, road.z, along, null);
    G.enter(v);
    G.arrive = null;
    G.viewN = view;
    sky(20.5, 0.95, 1);
    await settle();
    G.input.y = 1;
    show(75);
    await grab(name);
    out[name] = { kmh: Math.round(v.v * 3.6), calls: VIEW.renderer.info.render.calls };
  }
  clear();
  G.arrive = null;
  // far views, from a mast: over the river to the hills, the forest of the park, and Sauraha at night
  const { camera } = G;
  for (const [name, hour, wet, rain, x, z, up, tx, tz] of [
    ["7-hills-dry", 16.2, 0, 0, -222, -1420, 22, -222, -2420],
    ["8-hills-rain", 16.9, 0.9, 1, -222, -1420, 22, -222, -2420],
    ["9-park-dusk", 17.3, 0.5, 0, 6300, 12700, 16, 6300, 13700],
    ["10-sauraha-night", 20, 0.9, 0.5, 5500, 11100, 24, 6477, 12404],
  ]) {
    sky(hour, wet, rain);
    await stand(x, z);
    const { cam } = VIEW;
    G.camera = () => {
      const y = Math.max(G.w.height(x, z), G.w.waterLevel(x, z)) + up;
      cam.position.set(x, y, z);
      cam.up.set(0, 1, 0);
      cam.lookAt(tx, y, tz);
      cam.fov = 45;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
    };
    await shot(name);
  }
  sky(20.5, 0.95, 1);
  G.weather.bolt = 0;
  STEP(1 / 60);
  show(2);
  await grab("11-lightning");
  G.camera = camera;
  return out;
}
