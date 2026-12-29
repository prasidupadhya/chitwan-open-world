// Prints everything that is said in the game as JSON, for record.py.
import { ORDERS } from "../../src/gameplay/dishes.js";
import { L, O, Q, Y } from "../../src/people/lines.js";

console.log(JSON.stringify({ L, Y, Q, O, ORDERS }));
