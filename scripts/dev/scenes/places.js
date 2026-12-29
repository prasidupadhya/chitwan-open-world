// The same places at the same hours, to compare before and after a change of the picture.
export default async function places({ grab, setting, settle, stand }) {
  const road = G.w.nearestRoad(-300, -745, 2);
  const along = Math.atan2(road.dx, road.dz);
  for (const [name, hour, wet] of [
    ["street-morning", 9.3, 0],
    ["street-after-rain", 16.6, 0.86],
    ["street-night", 20.5, 0.6],
  ]) {
    setting(hour, wet);
    await stand(road.x, road.z, along);
    await settle();
    await grab(name);
  }
  setting(10, 0);
  const [x, z] = G.w.home.at(2, 17);
  await stand(x, z, G.w.home.yaw + Math.PI);
  await settle();
  await grab("home");
}
