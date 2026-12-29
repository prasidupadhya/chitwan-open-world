// 10 fixed camera viewpoints for repeatable before-and-after visual comparisons across day, dusk/rain, night, downtown, elevated, vehicle, character, facade, and national park.
import { detail, makeFolk } from "/src/people/bodies.js";
import { face } from "/src/people/face.js";
import { posePerson } from "/src/people/poses.js";

export default async function overhaul({ grab, setting, settle, show, stand, visit }) {
  const road = G.w.nearestRoad(-300, -745, 2);
  const along = Math.atan2(road.dx, road.dz);

  // 1. Typical street eye-level (morning daylight)
  setting(9.3, 0);
  await stand(road.x, road.z, along);
  await settle();
  await grab("01-street-day");

  // 2. Typical street dusk with active rain & wet reflections
  setting(16.8, 0.88);
  G.weather.set("rain");
  G.weather.rain = 0.85;
  G.weather.wet = 0.88;
  await stand(road.x, road.z, along);
  await settle();
  await grab("02-street-dusk-rain");
  G.weather.set("auto");

  // 3. Typical street night (wet)
  setting(20.5, 0.65);
  await stand(road.x, road.z, along);
  await settle();
  await grab("03-street-night");

  // 4. Night character between two street lamps (unobstructed portrait angle showing face & body readability)
  setting(21.2, 0.25);
  const nx = road.x + road.dx * 11,
    nz = road.z + road.dz * 11;
  await stand(nx, nz, along + Math.PI * 0.5);
  const prevCam = G.camera;
  const ny = G.w.surface(nx, nz, G.p.y + 0.5);
  G.camera = () => {
    VIEW.cam.position.set(nx + road.dz * 3.2 - road.dx * 1.4, ny + 1.52, nz - road.dx * 3.2 - road.dz * 1.4);
    VIEW.cam.lookAt(nx, ny + 1.15, nz);
    VIEW.cam.fov = 45;
    VIEW.cam.updateProjectionMatrix();
    VIEW.cam.updateMatrixWorld();
  };
  await settle();
  await grab("04-night-character");
  G.camera = prevCam;

  // 5. Dense downtown (Chaubiskothi) with traffic, crowds & visible objective marker
  setting(10.5, 0);
  await visit("Chaubiskothi", 2, 3);
  G.populate(true);
  const dRoad = G.w.nearestRoad(G.p.x + 12, G.p.z + 10, 2);
  if (dRoad) {
    G.addVehicle("sedan", dRoad.x, dRoad.z, Math.atan2(dRoad.dx, dRoad.dz));
    G.addVehicle("micro", dRoad.x + dRoad.dx * 14, dRoad.z + dRoad.dz * 14, Math.atan2(dRoad.dx, dRoad.dz));
  }
  await settle();
  await grab("05-downtown-chaubiskothi");

  // 6. Building facade close-up
  setting(15.5, 0);
  await stand(road.x - road.dz * 4, road.z + road.dx * 4, along + Math.PI * 0.45);
  await settle();
  await grab("06-building-facade");

  // 7. Vehicle close-up + home villa (standing cleanly on paved driveway, grounded SUV shadow)
  setting(10.2, 0);
  const [hx, hz] = G.w.home.at(4.6, 17.5);
  await stand(hx, hz, G.w.home.yaw + Math.PI);
  await settle();
  await grab("07-home-vehicle");

  // 8. Elevated overview of Bharatpur
  setting(16.2, 0.3);
  await stand(road.x, road.z, along);
  const gy = G.w.ground(road.x, road.z);
  G.camera = () => {
    VIEW.cam.position.set(road.x - 45, gy + 48, road.z - 55);
    VIEW.cam.lookAt(road.x + 15, gy + 4, road.z + 30);
    VIEW.cam.fov = 56;
    VIEW.cam.updateProjectionMatrix();
    VIEW.cam.updateMatrixWorld();
  };
  await settle();
  await grab("08-elevated-overview");
  G.camera = prevCam;

  // 9. Character close-up (front face & upper body)
  setting(10.5, 0);
  await stand(hx + 30, hz, 0);
  const npc = makeFolk("r_fleece");
  detail(npc, false);
  npc.position.set(hx + 30, G.w.home.y + 0.02, hz + 3);
  G.scene.add(npc);
  await new Promise((r) => setTimeout(r, 800));
  Object.assign(npc.userData, { base: "glad", look: null, ex: 0, ey: 0, et: 99 });
  posePerson(npc, "idle", 1, 0);
  for (let i = 0; i < 40; i++) {
    npc.userData.bk = 3;
    face(npc, 1 / 30);
  }
  npc.updateMatrixWorld(true);
  const eyes = npc.userData.B.eL.getWorldPosition(VIEW.cam.position.clone());
  G.camera = () => {
    VIEW.cam.position.set(eyes.x, eyes.y - 0.02, eyes.z + 1.05);
    VIEW.cam.lookAt(eyes.x, eyes.y - 0.05, eyes.z);
    VIEW.cam.fov = 28;
    VIEW.cam.updateProjectionMatrix();
    VIEW.cam.updateMatrixWorld();
  };
  show(5);
  await grab("09-character-closeup");
  npc.removeFromParent();
  G.camera = prevCam;

  // 10. Natural / Chitwan National Park grassland & forest (Sauraha Watchtower inside w.inPark)
  setting(8.2, 0.2);
  await stand(6324, 13935, 0.4);
  await settle();
  await grab("10-park-natural");

  return { captured: 10 };
}
