// Animals. Each body is one smooth skin lofted through measured cross-sections and bent by bones.
// Gaits follow Alexander's dynamic similarity: Froude number = v^2 / (g x leg length) sets stride length, how long a foot stays down, and when walk becomes trot or gallop.

import { creature } from "./skin.js";
import { defs } from "./species.js";

const cache = {};

export const makeAnimal = (k) => (cache[k] ||= creature({ n: k, ...defs[k]() }))();
