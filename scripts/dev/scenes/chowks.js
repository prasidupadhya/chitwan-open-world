// The new chowks and landmarks from above, to compare with the map, and the board of every chowk from the junction.
import { CHOWKS, MORE_PLACES } from "/src/world/morePlaces.js";

export default async function chowks({ grab, setting, settle, stand }) {
  const { camera } = G;
  const { cam } = VIEW;
  const look = (from, to, fov) => {
    G.camera = () => {
      cam.position.set(...from);
      cam.up.set(0, 1, 0);
      cam.lookAt(...to);
      cam.fov = fov;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
    };
  };
  setting(11, 0);
  for (const place of MORE_PLACES) {
    const [name, x, z] = place;
    const file = name.replaceAll(/[ ,]+/g, "-");
    await stand(x, z);
    const y = G.w.height(x, z);
    look([x - 26, y + 34, z + 40], [x, y, z], 50);
    await settle();
    await grab(file);
    if (!CHOWKS.includes(place)) continue;
    const board = VIEW.props.find((p) => p.x === x && p.z === z && p.spot).spot;
    const far = 8 / Math.hypot(x - board.x, z - board.z);
    look(
      [board.x + (x - board.x) * far, y + 2.2, board.z + (z - board.z) * far],
      [board.x, G.w.height(board.x, board.z) + 1.6, board.z],
      55,
    );
    await settle();
    await grab(`${file}-board`);
  }
  G.camera = camera;
  return MORE_PLACES.length;
}
