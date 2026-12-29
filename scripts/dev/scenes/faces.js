// The feelings that a face can show, on Saurav and Richa. Add other people to the list.
import { detail, makeFolk } from "/src/people/bodies.js";
import { face } from "/src/people/face.js";
import { posePerson } from "/src/people/poses.js";

const PEOPLE = ["s_red", "r_fleece"];
const FEELINGS = ["calm", "glad", "angry", "sad", "afraid", "surprised"];
const DISTANCE = 0.9;

export default async function faces({ grab, setting, show, stand }) {
  setting(10, 0);
  const [x, z] = G.w.home.at(2, 17);
  await stand(x + 40, z);
  const camera = VIEW.cam;
  for (const who of PEOPLE) {
    const person = makeFolk(who);
    detail(person, false);
    person.position.set(x, G.w.home.y + 0.02, z);
    G.scene.add(person);
    await new Promise((resolve) => setTimeout(resolve, 1500)); // the clothes arrive
    for (const feeling of FEELINGS) {
      const state = person.userData;
      Object.assign(state, { base: feeling, look: null, ex: 0, ey: 0, et: 99 });
      posePerson(person, "idle", 1, 0);
      for (let i = 0; i < 60; i++) {
        state.bk = 3; // no blinking
        face(person, 1 / 30);
      }
      person.updateMatrixWorld(true);
      const eyes = state.B.eL.getWorldPosition(camera.position.clone());
      G.camera = () => {
        camera.position.set(eyes.x, eyes.y, eyes.z + DISTANCE);
        camera.lookAt(eyes.x, eyes.y - 0.035, eyes.z);
        camera.fov = 26;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
      };
      show(4);
      await grab(`${who}-${feeling}`);
    }
    person.removeFromParent();
  }
}
