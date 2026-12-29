// The seam you see is the bump you feel: looks straight down on tar joints and measures how far the dark line is from
// the place that the wheels use (world/roadMarks.js).
import { halfOf, hasJoint, jointOf, markAt } from "/src/world/roadMarks.js";

function findJoints(w) {
  const joints = [];
  for (const road of w.roads) {
    if (road.dirt || road.deck || road.p.length > 10 || road.len < 70 || road.w < 5) continue;
    if (Math.hypot(road.mx + 470, road.mz + 900) > 1500) continue;
    const half = halfOf(road);
    for (let c = 2; c < road.len / 17 - 2; c++) {
      if (!hasJoint(c)) continue;
      const at = jointOf(c, half, 0);
      const alone = [-0.4, 0.4].every((d) => Math.abs(markAt(half, at + d, 0)) < 1e-4);
      if (alone && Math.abs(markAt(half, at, 0) - 0.007) < 0.0008) joints.push(w.along(road, at));
    }
  }
  return joints;
}

/** The darkest line of the picture, in pixels from the top, measured in a strip beside the lane paint. */
function darkestLine(context) {
  const { width, height } = context.canvas;
  const strip = context.getImageData((width / 2 + 22) | 0, 0, 40, height).data;
  const lines = Array.from({ length: height }, (_, y) => {
    let sum = 0;
    for (let i = y * 160; i < y * 160 + 160; i += 4) sum += strip[i] + strip[i + 1] + strip[i + 2];
    return sum;
  });
  let darkest = 0;
  let at = 0;
  for (let y = 12; y < height - 12; y++) {
    const around = [-11, -10, -9, -8, 8, 9, 10, 11].reduce((sum, d) => sum + lines[y + d] / 8, 0);
    const dark = 1 - (lines[y - 1] + lines[y] + lines[y + 1]) / 3 / around;
    if (dark > darkest) [darkest, at] = [dark, y];
  }
  return at;
}

export default async function roadMarks({ grab, setting, settle, show, stand }) {
  setting(11, 0);
  const joints = findJoints(G.w);
  const canvas = document.getElementById("c");
  const copy = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const camera = VIEW.cam;
  const centimetresOff = [];
  for (const joint of joints.filter((_, i) => i % 6 === 0).slice(0, 5)) {
    await stand(joint.x - joint.dz * 9, joint.z + joint.dx * 9);
    const ground = G.w.height(joint.x, joint.z);
    G.camera = () => {
      camera.position.set(joint.x, ground + 2.6, joint.z);
      camera.up.set(joint.dx, 0, joint.dz);
      camera.lookAt(joint.x, ground, joint.z);
      camera.fov = 50;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    };
    await settle();
    await grab(`joint-${centimetresOff.length + 1}`);
    show(1);
    copy.canvas.width = canvas.width;
    copy.canvas.height = canvas.height;
    copy.drawImage(canvas, 0, 0);
    const metresHigh = 2 * 2.57 * Math.tan((25 * Math.PI) / 180);
    centimetresOff.push(+((0.5 - darkestLine(copy) / canvas.height) * metresHigh * 100).toFixed(1));
    delete G.camera;
  }
  return { joints: joints.length, centimetresOff };
}
