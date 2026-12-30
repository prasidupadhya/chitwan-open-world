// Where the two hand-built places are, for the map as well as for the models (no three.js here: the map also runs in tests).
export const CHOWK = { x: 389, z: 706 };
export const BUDDHA = { x: -223.5, z: -1367.2, yaw: 0.533 };
export const CHITRASARI = { x: 7510.5, z: 10271.6, yaw: 0.89 };
export const PARK_ARCH = { x: 7242, z: 6942.7, yaw: 2.833 }; // over the road that leaves the highway for Sauraha, west of Tandi
export const SAURAHA_RHINO = { x: 6477, z: 12404 };
export const TANDI_RHINO = { x: 8297.5, z: 7373.5 };
export const THARU_MUSEUM = { x: 7811, z: 11870 };
export const RAPTI_GHAT = { x: 6394, z: 12708 };
export const HARIHAR = { x: -127, z: -1316.8 };
export const EBC_SITE = { x: 3400, z: 11806 };
export const CG_LANDMARK = { x: 242, z: 124, yaw: 2.111 };
export const BHAT_BHATENI = { x: 116.5, z: -82.3, yaw: 2.1816 };
export const KL_MALL = { x: -113.7, z: -408.5 };
export const NARAYANI_GANTRY = { x: -506.6, z: -1044, yaw: -2.576 };
export const GANESHSTHAN = { x: 1717.2, z: -1983.8 };
export const BHARATPUR_HOSP = { x: 987, z: 711 };
export const FIELD = [
  [-162, 668],
  [-161, 736],
  [-129, 812],
  [423, 1835],
  [587, 1765],
  [638, 1735],
  [561, 1642],
  [495, 1531],
  [440, 1371],
  [406, 1114],
  [377, 1125],
  [300, 983],
  [342, 964],
  [250, 787],
  [269, 778],
  [280, 697],
  [-21, 633],
  [-114, 645],
];
/** Middle and radius: the houses of the map that a hand-built model replaces. */
const REPLACED = [
  [7808.3, 11870, 12],
  [-127, -1316.8, 8],
  [-113.7, -408.5, 10],
  [1717.2, -1983.8, 6],
  [105.5, -77, 4], // Bhat-Bhateni
  // CG Landmark, the Vivanta tower and the houses in front of them
  [232.3, 130.6, 4],
  [234.2, 152.8, 4],
  [264.5, 121, 3],
  [262, 114, 3],
  [253, 97, 3],
  [263, 101.5, 3],
  [270, 127, 3],
  [276, 137, 4],
];
export const replaced = (x, z) => REPLACED.some(([a, b, r]) => Math.hypot(x - a, z - b) < r);
const inside = (P, x, z) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [a, b] = P[i],
      [p, q] = P[j];
    if (b > z !== q > z && x < ((p - a) * (z - b)) / (q - b) + a) c = !c;
  }
  return c;
};
export const inField = (x, z) => x > -170 && x < 645 && z > 630 && z < 1840 && inside(FIELD, x, z);
const YARD = [
    [300, 983],
    [372, 966],
    [404, 1010],
    [413, 1112],
    [392, 1190],
    [362, 1190],
    [377, 1125],
  ],
  APRON = [
    [222, 1097],
    [314, 1046],
    [351, 1158],
    [279, 1198],
  ];
export const mown = (x, z) => inField(x, z) || inside(YARD, x, z);
export const noPole = (x, z) =>
  inField(x, z) ||
  Math.hypot(x - CHOWK.x, z - CHOWK.z) < 19.5 ||
  Math.hypot(x - BUDDHA.x, z - BUDDHA.z) < 20 ||
  Math.hypot(x - CHITRASARI.x, z - CHITRASARI.z) < 18 ||
  Math.hypot(x - PARK_ARCH.x, z - PARK_ARCH.z) < 9 ||
  Math.hypot(x - SAURAHA_RHINO.x, z - SAURAHA_RHINO.z) < 12 ||
  Math.hypot(x - TANDI_RHINO.x, z - TANDI_RHINO.z) < 9 ||
  Math.hypot(x - THARU_MUSEUM.x, z - THARU_MUSEUM.z) < 18 ||
  Math.hypot(x - RAPTI_GHAT.x, z - RAPTI_GHAT.z) < 16 ||
  Math.hypot(x - HARIHAR.x, z - HARIHAR.z) < 15 ||
  Math.hypot(x - GANESHSTHAN.x, z - GANESHSTHAN.z) < 12 ||
  Math.hypot(x - NARAYANI_GANTRY.x, z - NARAYANI_GANTRY.z) < 12 ||
  Math.hypot(x - (BHARATPUR_HOSP.x + 10), z - (BHARATPUR_HOSP.z + 2)) < 9 ||
  inside(YARD, x, z);
export const noTree = (x, z) =>
  Math.hypot(x - CHOWK.x, z - CHOWK.z) < 26 ||
  Math.hypot(x - BUDDHA.x, z - BUDDHA.z) < 22 ||
  Math.hypot(x - CHITRASARI.x, z - CHITRASARI.z) < 16 ||
  Math.hypot(x - PARK_ARCH.x, z - PARK_ARCH.z) < 10 ||
  Math.hypot(x - SAURAHA_RHINO.x, z - SAURAHA_RHINO.z) < 12 ||
  Math.hypot(x - TANDI_RHINO.x, z - TANDI_RHINO.z) < 10 ||
  Math.hypot(x - THARU_MUSEUM.x, z - THARU_MUSEUM.z) < 18 ||
  Math.hypot(x - RAPTI_GHAT.x, z - RAPTI_GHAT.z) < 18 ||
  Math.hypot(x - HARIHAR.x, z - HARIHAR.z) < 16 ||
  Math.hypot(x - EBC_SITE.x, z - EBC_SITE.z) < 28 ||
  Math.hypot(x - GANESHSTHAN.x, z - GANESHSTHAN.z) < 10 ||
  inside(APRON, x, z) ||
  inside(
    [
      [312, 1006],
      [372, 988],
      [404, 980],
      [431, 1010],
      [437, 1118],
      [372, 1124],
      [334, 1096],
    ],
    x,
    z,
  ) ||
  (inField(x, z) && Math.abs((x + 76.3) * 0.8778 - (z - 696.2) * 0.479) < 45);
const ring = (x, z, r) =>
  Array.from({ length: 24 }, (_, i) => [x + Math.cos((i / 24) * 6.2832) * r, z + Math.sin((i / 24) * 6.2832) * r]);
export const PAVED = [
  [
    [226, 1097],
    [314, 1050],
    [347.5, 1158],
    [279, 1194],
  ],
  [
    [258, 1150],
    [228, 1161],
    [204, 1171],
    [176, 1188],
    [172, 1200],
    [186, 1194],
    [206, 1181],
    [230, 1171],
    [260, 1160],
  ],
  [
    [318, 1012],
    [366, 994],
    [386, 1036],
    [352, 1060],
  ],
  ring(389, 706, 18.2),
  ring(BUDDHA.x, BUDDHA.z, 18),
  ring(THARU_MUSEUM.x, THARU_MUSEUM.z, 16),
  ring(CHITRASARI.x, CHITRASARI.z, 15),
  ring(HARIHAR.x, HARIHAR.z, 14),
  ring(EBC_SITE.x, EBC_SITE.z, 26),
  ring(GANESHSTHAN.x, GANESHSTHAN.z, 10),
  [
    [363, 1054],
    [380, 1043],
    [394, 1041],
    [396, 1060],
    [395, 1088],
    [389, 1100],
    [381, 1099],
    [371, 1083],
    [363, 1066],
  ],
]; // floors where nothing may grow
// Trees and open ground round the junction, read off the 0.5 m satellite picture: a belt along the highway and the airport road, groves behind, green fields between.
export const GREEN = [
  [
    [-60, 585],
    [120, 560],
    [330, 540],
    [374, 540],
    [374, 692],
    [345, 688],
    [240, 662],
    [100, 640],
    [0, 620],
  ],
  [
    [222, 405],
    [305, 405],
    [305, 488],
    [232, 495],
  ],
  [
    [125, 435],
    [222, 430],
    [222, 550],
    [135, 560],
  ],
];
export const isGreen = (x, z) => x > -70 && x < 376 && z > 400 && z < 694 && GREEN.some((P) => inside(P, x, z));
let S_ = 7;
const rnd = () => (S_ = (S_ * 16807) % 2147483647) / 2147483647,
  row = (a, b, n, w, s) =>
    Array.from({ length: n }, (_, i) => {
      const f = (i + rnd()) / n;
      return [
        a[0] + (b[0] - a[0]) * f + (rnd() - 0.5) * w,
        a[1] + (b[1] - a[1]) * f + (rnd() - 0.5) * w,
        s * (0.7 + rnd() * 0.55),
      ];
    });
export const TREES = [
  ...row([30, 607], [345, 684], 74, 7, 7.5),
  ...row([349, 672], [332, 400], 96, 24, 16.5),
  ...row([330, 676], [318, 600], 22, 16, 17),
  ...row([318, 640], [312, 555], 14, 10, 12),
  ...row([110, 575], [290, 545], 62, 30, 12.5),
  ...row([215, 495], [330, 480], 26, 14, 11),
  ...row([120, 420], [120, 560], 34, 20, 12),
  ...row([222, 400], [235, 545], 30, 14, 12),
  ...row([125, 480], [225, 468], 22, 10, 12),
  ...row([-50, 470], [110, 520], 90, 90, 13),
  ...row([20, 420], [200, 405], 60, 50, 13),
  // the old forest behind and beside CG Landmark, and the big trees at the campus corner
  ...row([252, 172], [292, 158], 16, 12, 15),
  ...row([205, 196], [288, 186], 44, 26, 14),
  ...row([130, 232], [215, 214], 46, 34, 14),
  ...row([124, 260], [140, 360], 40, 44, 14),
  ...row([326, 88], [350, 40], 12, 18, 14),
];
// Traffic lights: 0 green, 1 amber, 2 red. Way 0 is the highway, way 1 the airport road.
export const SIG = { t: 0 };
export const signal = (way) => {
  const c = (SIG.t + (way ? 22 : 0)) % 44;
  return c < 18 ? 0 : c < 21 ? 1 : 2;
};
