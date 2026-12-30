// The bazaar: ten kinds of shop you can look into, two-language signs, side signs, striped awnings and the goods that stand on the pavement.
import { TAU } from "./world.js";
export const KIND = [
    "kirana",
    "kapada",
    "mobile",
    "khaja",
    "farmesi",
    "falful",
    "hardware",
    "parlour",
    "gahana",
    "jutta",
  ],
  FIRST = 16; // cells 16-25 of the wall sheet
export const fonts = () =>
  Promise.all(
    ["700 40px Mukta", "600 40px Mukta", "40px 'Yatra One'"].flatMap((f) => [
      document.fonts.load(f, "क"),
      document.fonts.load(f, "A"),
    ]),
  ).catch(() => {});
// invented shops with everyday names, only where the map gives none: Nepali, English, kind
export const NAMES = [
  ["किराना पसल", "Kirana Pasal", 0],
  ["अन्नपूर्ण मोबाइल सेन्टर", "Annapurna Mobile Center", 2],
  ["नारायणी फर्मेसी", "Narayani Pharmacy", 4],
  ["चिया नास्ता घर", "Chiya Nasta Ghar", 3],
  ["गणेश कपडा पसल", "Ganesh Cloth House", 1],
  ["सगरमाथा हार्डवेयर", "Sagarmatha Hardware", 6],
  ["बुद्ध ज्वेलर्स", "Buddha Jewellers", 8],
  ["लक्ष्मी सुन चाँदी पसल", "Laxmi Gold & Silver", 8],
  ["चितवन ब्याट्री हाउस", "Chitwan Battery House", 6],
  ["राप्ती स्टेशनरी", "Rapti Stationery", 0],
  ["हिमाल इलेक्ट्रोनिक्स", "Himal Electronics", 2],
  ["माछापुच्छ्रे बर्तन भण्डार", "Machhapuchhre Utensils", 6],
  ["सौराहा फलफूल", "Sauraha Fruits", 5],
  ["श्री कृष्ण मिठाई भण्डार", "Shree Krishna Sweets", 3],
  ["पशुपति ट्रेडर्स", "Pashupati Traders", 0],
  ["गौरीशंकर जुत्ता पसल", "Gaurishankar Shoes", 9],
  ["मनकामना खाजा घर", "Manakamana Khaja Ghar", 3],
  ["एभरेस्ट कम्प्युटर", "Everest Computers", 2],
  ["जानकी टेलर्स", "Janaki Tailors", 1],
  ["देवघाट फलफूल पसल", "Devghat Fruit Shop", 5],
  ["अमृत डेरी", "Amrit Dairy", 0],
  ["पूर्णिमा ब्युटी पार्लर", "Purnima Beauty Parlour", 7],
  ["शान्ति चश्मा पसल", "Shanti Opticals", 4],
  ["दीपज्योति बिजुली पसल", "Deepjyoti Electric", 6],
  ["ताजा तरकारी पसल", "Taja Vegetables", 5],
  ["तारा भाँडा पसल", "Tara Utensils", 6],
  ["गैंडा जुत्ता सेन्टर", "Gainda Shoe Center", 9],
  ["हरियाली कृषि सामग्री", "Hariyali Agro", 6],
  ["सिद्धार्थ पेन्ट्स", "Siddhartha Paints", 6],
  ["मोमो र चाउमिन कर्नर", "Momo & Chowmein Corner", 3],
  ["विद्या पुस्तक भण्डार", "Vidya Book House", 0],
  ["महालक्ष्मी किराना", "Mahalaxmi Kirana", 0],
  ["ग्रीन भ्याली फेन्सी", "Green Valley Fancy", 1],
  ["स्वस्तिक हेयर कटिङ", "Swastik Hair Cutting", 7],
  ["कल्पना कस्मेटिक्स", "Kalpana Cosmetics", 7],
  ["न्यू रोड फेन्सी स्टोर", "New Road Fancy Store", 1],
];
// An office, a bank or a school: a plain glass front without goods, because the name does not say what they sell.
export const OFFICE = 10;
// The first line that fits a name decides, so shoes come before clothes and a cafe in a mall stays a cafe.
const WORD = [
  [/जुत्ता|shoe|footwear|sandal/i, 9],
  [/ज्वेलर|सुन ?चाँदी|jewel|gold|sun ?chadi|gahana|गहना/i, 8],
  [
    /bank|बैंक|co-?op|सहकारी|sahakari|financ|bittiya|insurance|बीमा|saving|credit|travel|tours?\b|school|college|campus|academy|montessori|educat|consult|institute|training|विद्यालय|office|कार्यालय|visa|abroad|engineering|construction|developers|builders|club|church|mandir|मन्दिर|gym|fitness|radio|media|police|ngo|association|hostel/i,
    OFFICE,
  ],
  [
    /फर्मेसी|औषधि|अस्पताल|क्लिनिक|pharm|clinic|medic|dental|health|hospital|optic|eye|चश्मा|ayurved|diagnostic|polyclinic/i,
    4,
  ],
  [
    /खाजा|चिया|होटल|मोमो|मिठाई|भोजनालय|रेस्टु|cafe|café|coffee|restaurant|restro|resturant|hotel|mo:?mo|food|kitchen|baker|sweets|misthanna|bhojan|lodge|khaja|sekuwa|tandoori|biryani|pizza|burger|cake|\btea\b|chiya|\bbar\b|thakali|bhansa|guest house|resort|banquet|party palace|dhido/i,
    3,
  ],
  [/ब्युटी|हेयर|कस्मेटिक|salon|saloon|beauty|hair|cosmetic|parlou?r|tattoo|\bspa\b/i, 7],
  [
    /कपडा|टेलर|फेन्सी|वस्त्रालय|cloth|fashion|tailor|boutique|wear|garment|fancy|vastralaya|bastralaya|collection|outfit|shirting|kapada|saree|\bsari\b/i,
    1,
  ],
  [/मोबाइल|कम्प्युटर|इलेक्ट्रो|mobile|electronic|computer|digital|communication|telecom|photo|studio|cyber|\btech/i, 2],
  [/फलफूल|तरकारी|fruit|vegetable|falful|tarkari/i, 5],
  [
    /हार्डवेयर|भाँडा|पेन्ट|hardware|paint|electric|auto|motor|bike|tyre|furniture|steel|cement|workshop|tiles|plastic|alumin|udhyog|udyog|industr|glass|krishi|agro/i,
    6,
  ],
  [
    /किराना|पसल|स्टोर|भण्डार|kirana|store|\bmart\b|pasal|bhandar|shop\b|general|suppliers|traders|trading|enterprises|dairy|stationer|pustak|books?\b|emporium/i,
    0,
  ],
];
export const kindOf = (name) => WORD.find(([words]) => words.test(name))?.[1] ?? OFFICE;

/** What the front of a shop that you can enter looks like from the street. */
export const FRONT = { eat: 3, clothes: 1, cars: OFFICE, bikes: OFFICE };

// Which board hangs beside which kind of shop. No board fits fruit, hardware, jewellery, shoes, groceries or an office.
const BOARD = { 1: 5, 2: 2, 3: 3, 4: 1, 7: 4 };
export const boardOf = (kind, name = "") => (/lodge|लज/i.test(name) ? 7 : /hotel|होटल/i.test(name) ? 0 : BOARD[kind]);

// ---------- what you see inside: drawn on a 100 x 100 square, the opening is x 6-94, y 24-100 ----------
export function shopArt(q, n, k, r) {
  const R = (x, y, w, h, c) => {
      q.fillStyle = c;
      q.fillRect(x, y, w, h);
    },
    O = (x, y, a, b, c) => {
      q.fillStyle = c;
      q.beginPath();
      q.ellipse(x, y, a, b, 0, 0, 7);
      q.fill();
    },
    pick = (a) => a[(r() * a.length) | 0],
    bright = ["#c9302c", "#e9a820", "#1f7a4d", "#e8e2d2", "#2359a8", "#e2622b", "#7b2f7d", "#f0cf3c", "#17899a"];
  if (n) {
    const g = q.createLinearGradient(0, 24, 0, 100);
    g.addColorStop(
      0,
      ["#ffe2ad", "#fff0d8", "#eaf4ff", "#ffdca0", "#f1fbff", "#ffe6b0", "#ffe2b4", "#ffe3ea", "#ffdf98", "#fff0d8"][k],
    );
    g.addColorStop(1, "#5c4830");
    R(6, 24, 88, 76, "#000");
    q.fillStyle = g;
    q.fillRect(6, 24, 88, 76);
    return;
  }
  const wall = (a, b, y = 66) => {
      R(6, 24, 88, y - 24, a);
      R(6, y, 88, 100 - y, b);
    },
    tube = () => {
      R(30, 25.5, 40, 1.3, "#fffdf2");
    },
    shelf = (y, c = "#8c7355") => {
      R(8, y, 84, 1.5, c);
      R(8, y + 1.5, 84, 0.9, "rgba(0,0,0,.35)");
    };
  const packs = (y, hmin, hmax, cols, run = 5) => {
    for (let x = 9; x < 89;) {
      const w = 2.6 + r() * 3,
        h = hmin + r() * (hmax - hmin),
        c = pick(cols),
        c2 = pick(["#ffffff", "#ffe9a8", "#222"]),
        m = (2 + r() * run) | 0;
      for (let i = 0; i < m && x < 90; i++) {
        R(x, y - h, w - 0.35, h, c);
        R(x, y - h * 0.68, w - 0.35, h * 0.26, c2);
        R(x, y - h, 0.5, h, "rgba(255,255,255,.28)");
        x += w;
      }
      x += 0.5 + r();
    }
  };
  const glass = (y, c) => {
    R(9, y, 82, 100 - y, c);
    R(9, y, 82, 1.6, "#d9dcdc");
    R(11, y + 3, 78, 9, "rgba(200,225,235,.55)");
    q.fillStyle = "rgba(255,255,255,.35)";
    q.beginPath();
    q.moveTo(20, y + 3);
    q.lineTo(34, y + 3);
    q.lineTo(27, y + 12);
    q.lineTo(13, y + 12);
    q.fill();
  };
  if (k === 0) {
    wall("#4a3b2b", "#3a2e22");
    for (let s = 0; s < 4; s++) {
      packs(42 + s * 12, 6, 10.5, bright);
      shelf(42 + s * 12);
    }
    for (let x = 9; x < 92; x += 5.2) {
      const c = pick(bright),
        L = (3 + r() * 4) | 0;
      for (let i = 0; i < L; i++) {
        R(x, 25 + i * 3.4, 3.6, 3, c);
        R(x + 0.5, 26 + i * 3.4, 2.6, 0.9, "#fff");
      }
    }
    for (let i = 0; i < 5; i++) {
      const x = 15 + i * 17;
      O(x, 97, 8.4, 9, "#b79a6b");
      O(x, 89.5, 7.4, 2.8, "#d8c096");
      O(x, 89.2, 6.2, 2.2, ["#f4f0e2", "#d9912b", "#7d3f1d", "#e7cf62", "#efe7d0"][i]);
    }
  } else if (k === 1) {
    wall("#e9e1d2", "#d8ccb8");
    tube();
    R(8, 30, 84, 0.8, "#9aa0a3");
    for (let x = 11; x < 90; x += 6.2) {
      const c = pick([
          "#a3243b",
          "#1c4e80",
          "#d99a2b",
          "#2d6a4f",
          "#e6d5c3",
          "#5b2a6e",
          "#c8553d",
          "#2b2d42",
          "#e07a9b",
          "#7a9e7e",
        ]),
        h = 21 + r() * 9;
      q.fillStyle = c;
      q.beginPath();
      q.moveTo(x + 2.7, 31);
      q.lineTo(x + 6.4, 34.5);
      q.lineTo(x + 5.6, 40);
      q.lineTo(x + 5.4, 31 + h);
      q.lineTo(x, 31 + h);
      q.lineTo(x - 0.2, 40);
      q.lineTo(x - 1, 34.5);
      q.fill();
      R(x + 2.4, 33, 0.7, h - 3, "rgba(255,255,255,.35)");
      R(x + 4.3, 35, 1, h - 4.5, "rgba(0,0,0,.18)");
    }
    for (let s = 0; s < 3; s++) {
      for (let x = 9; x < 88; x += 9.5)
        for (let i = 0; i < 4; i++)
          R(
            x,
            74 + s * 11.5 - i * 1.9 - 1.8,
            8.4,
            1.6,
            pick(["#a3243b", "#1c4e80", "#e6c069", "#2d6a4f", "#efe6d8", "#c8553d", "#7f8fa9"]),
          );
      shelf(74 + s * 11.5, "#b9a789");
    }
  } else if (k === 2) {
    wall("#f2f5f7", "#dfe5e8");
    tube();
    for (let i = 0; i < 4; i++) {
      const x = 10 + i * 20.6,
        c = pick(["#0f4c97", "#e2482d", "#0b8f6a", "#6a2c91", "#f0a51c"]);
      R(x, 30, 18, 25, c);
      R(x + 5, 33, 8, 15, "#10151a");
      R(x + 5.7, 34, 6.6, 12.6, pick(["#7fd1ff", "#ffd37a", "#b7f0c8"]));
      R(x + 2, 50, 14, 1.4, "#fff");
      R(x + 4, 52.4, 10, 0.9, "rgba(255,255,255,.7)");
    }
    for (let s = 0; s < 2; s++) {
      for (let x = 10; x < 88; x += 5.4) {
        R(x, 60 + s * 9, 4, 7, pick(["#f7f7f7", "#dfe9f5", "#f8e3c9"]));
        R(x + 1, 61 + s * 9, 2, 4, "#20262c");
      }
      shelf(67.4 + s * 9, "#c4cbcf");
    }
    glass(82, "#c5ccd0");
  } else if (k === 3) {
    wall("#f3e7c4", "#3f8f7a", 62);
    tube();
    R(10, 29, 24, 24, "#27453a");
    for (let i = 0; i < 8; i++)
      (R(12, 32 + i * 2.5, 13 + r() * 5, 0.9, "#f5f2e6"), R(29, 32 + i * 2.5, 3, 0.9, "#ffd968"));
    R(40, 30, 13, 18, "#fff");
    R(40, 30, 13, 8, "#c0392b");
    for (let i = 0; i < 12; i++) R(41.3 + (i % 4) * 3, 40 + (i >> 2) * 2.5, 1.8, 1.4, "#777");
    R(60, 58, 31, 42, "#7b4a2a");
    R(59, 56.5, 33, 2, "#caa777");
    for (let i = 0; i < 4; i++) {
      R(64, 53 - i * 4.4, 11, 4, "#c3c9cc");
      R(64, 53 - i * 4.4, 11, 0.8, "#f1f4f5");
    }
    O(69.5, 36, 5, 1.6, "#9aa1a4");
    O(82, 53, 5, 4, "#b9bfc2");
    R(9, 76, 42, 2.4, "#b88752");
    for (const x of [12, 46]) R(x, 78, 2, 20, "#6d4a2c");
    for (const x of [14, 28, 41]) {
      R(x, 86, 7, 1.8, "#c0282a");
      R(x + 0.6, 88, 1, 12, "#8b1c1f");
      R(x + 5.2, 88, 1, 12, "#8b1c1f");
    }
    for (const x of [18, 33]) {
      R(x, 71.5, 3.2, 4.5, "#c88a3a");
      R(x, 71.5, 3.2, 1, "#f4efe2");
    }
  } else if (k === 4) {
    wall("#f4f8f7", "#e3ecea");
    tube();
    for (let s = 0; s < 5; s++) {
      packs(40 + s * 9, 4, 6.8, ["#ffffff", "#dbe9f6", "#cfe8d8", "#f6d7d0", "#2a74b8", "#2f9e6e", "#f3f0e2"], 7);
      shelf(40 + s * 9, "#cfd6d6");
    }
    R(44, 26, 12, 12, "#fff");
    R(48.6, 27, 2.8, 10, "#149a4e");
    R(45, 30.6, 10, 2.8, "#149a4e");
    glass(81, "#d7e2e2");
  } else if (k === 5) {
    wall("#5a4630", "#6b5238", 40);
    for (let i = 0; i < 6; i++) {
      const x = 13 + i * 15;
      q.strokeStyle = "#e7c22f";
      q.lineWidth = 1.6;
      for (let j = 0; j < 9; j++) {
        q.beginPath();
        q.arc(x + ((j % 3) - 1) * 2.6, 27 + ((j / 3) | 0) * 4, 3.2, 0.6, 2.6);
        q.stroke();
      }
    }
    for (let s = 0; s < 4; s++)
      for (let c = 0; c < 4; c++) {
        const x = 8 + c * 21.3,
          y = 46 + s * 14,
          col = pick([
            ["#f28c1e", 1.9],
            ["#c8202a", 1.7],
            ["#e94e2b", 1.5],
            ["#f3e9d2", 3],
            ["#4f8f2e", 2.2],
            ["#8dbb3a", 1.8],
            ["#6b2f63", 2],
            ["#d9b23a", 1.8],
            ["#e6712a", 1.2],
          ]);
        R(x, y - 4, 20, 12, "#8a6a42");
        R(x, y + 3, 20, 5, "#a98455");
        for (let i = 0; i < 46; i++) {
          const a = x + 1.5 + r() * 17,
            b = y - 4 + r() * 6.5;
          O(a, b, col[1], col[1], col[0]);
          O(a - col[1] * 0.3, b - col[1] * 0.35, col[1] * 0.35, col[1] * 0.3, "rgba(255,255,255,.4)");
        }
      }
  } else if (k === 6) {
    wall("#6d6a62", "#57534b");
    tube();
    for (let s = 0; s < 3; s++) {
      for (let x = 11; x < 88;) {
        const w = 6 + r() * 5,
          h = 6 + r() * 4,
          c = pick(["#c9ced1", "#c62f2a", "#2867b2", "#e6b422", "#dfe3e4", "#2f8a57"]);
        R(x, 46 + s * 13 - h, w, h, c);
        O(x + w / 2, 46 + s * 13 - h, w / 2, 1.1, "rgba(255,255,255,.45)");
        R(x + w * 0.75, 46 + s * 13 - h, w * 0.16, h, "rgba(0,0,0,.2)");
        x += w + 1;
      }
      shelf(46 + s * 13, "#7f7466");
    }
    for (let i = 0; i < 8; i++) {
      q.strokeStyle = pick(["#e6b422", "#1b1b1b", "#2867b2", "#d5d8d9"]);
      q.lineWidth = 1.3;
      q.beginPath();
      q.arc(13 + i * 11, 29, 3.4, 0, 7);
      q.stroke();
    }
    for (let i = 0; i < 6; i++) {
      R(12 + i * 13, 84, 10, 16, pick(["#c62f2a", "#2867b2", "#2f8a57", "#e6b422"]));
      O(17 + i * 13, 84, 5, 1.6, "#20201f");
    }
  } else if (k === 7) {
    wall("#f1c9d2", "#c9738a", 70);
    tube();
    for (const x of [11, 39, 67]) {
      R(x, 32, 22, 28, "#f8f3ee");
      const g = q.createLinearGradient(x, 32, x + 22, 60);
      g.addColorStop(0, "#d7e6ec");
      g.addColorStop(1, "#7e97a2");
      q.fillStyle = g;
      q.fillRect(x + 1.4, 33.4, 19.2, 25.2);
      R(x + 7, 68, 9, 12, "#26262a");
      R(x + 5, 78, 13, 4, "#26262a");
      R(x + 10.5, 82, 2, 14, "#b9bfc2");
    }
    packs(66, 2.5, 4.6, ["#fff", "#e35d86", "#f5c04a", "#7a4fa3", "#1f1f24"]);
    shelf(66, "#e8d8cf");
  } else if (k === 8) {
    wall("#6e1420", "#54101a");
    R(6, 24, 88, 4, "#d9a53a");
    for (let y = 0; y < 3; y++)
      for (let x = 0; x < 6; x++) {
        const a = 13.5 + x * 14.6,
          b = 34 + y * 15;
        O(a, b, 5.6, 6, "#8f1f2e");
        q.strokeStyle = "#ffcf52";
        q.lineWidth = 1.2;
        q.beginPath();
        q.arc(a, b - 2, 4, 0.2, 2.95);
        q.stroke();
        O(a, b + 2.8, 1.5, 1.7, "#ffe08a");
      }
    glass(80, "#a87b2f");
    for (let i = 0; i < 16; i++) O(14 + i * 4.9, 87, 1.5, 1.3, "#ffd766");
  } else {
    wall("#efe9dd", "#d6cab6");
    tube();
    for (let s = 0; s < 5; s++) {
      for (let x = 9.5; x < 87; x += 7) {
        const c = pick(["#20201f", "#7a4a26", "#c9302c", "#f3f3f1", "#25508c", "#d98fa6", "#c79a5c"]);
        q.fillStyle = c;
        q.beginPath();
        q.moveTo(x, 40 + s * 12);
        q.lineTo(x, 36 + s * 12);
        q.quadraticCurveTo(x + 2, 35 + s * 12, x + 3, 37 + s * 12);
        q.quadraticCurveTo(x + 6, 37.6 + s * 12, x + 6.2, 40 + s * 12);
        q.fill();
        R(x, 39.6 + s * 12, 6.2, 0.9, "#e9e4d8");
      }
      shelf(40.6 + s * 12, "#c9b795");
    }
  }
}
export const shutterAd = (q, k) => {
  const [bg, fg, a, b] = [
    ["#b5231c", "#ffe27a", "गैंडा चिया", "GAINDA TEA"],
    ["#0d4f8b", "#ffffff", "सालघारी पेन्ट", "SALGHARI PAINT"],
  ][k];
  q.fillStyle = bg;
  q.globalAlpha = 0.82;
  q.fillRect(9, 38, 82, 46);
  q.fillStyle = fg;
  q.globalAlpha = 0.9;
  q.textAlign = "center";
  q.textBaseline = "middle";
  q.font = "17px 'Yatra One',Mukta,sans-serif";
  q.fillText(a, 50, 55, 76);
  q.font = "700 9px Mukta,sans-serif";
  q.fillText(b, 50, 73, 70);
  q.globalAlpha = 0.16;
  q.fillStyle = "#000";
  for (let y = 0; y < 25; y++) q.fillRect(7, 27 + y * 3, 86, 0.8);
  q.globalAlpha = 1;
};

// ---------- signs over the shops: one picture per block of houses ----------
const PAL = [
  ["#a81d17", "#fff", "#ffd34d"],
  ["#0f3f7d", "#fff", "#ffd34d"],
  ["#0a6340", "#fff", "#ffe27a"],
  ["#e6b20e", "#7e1010", "#1b1b1b"],
  ["#f4f1e8", "#a3161a", "#14407c"],
  ["#571c60", "#fff", "#ffc7e0"],
  ["#d9540f", "#fff", "#fff0c2"],
  ["#14181c", "#ffd34d", "#fff"],
  ["#f4f1e8", "#0f3f7d", "#a81d17"],
  ["#0b7285", "#fff", "#ffe27a"],
];
export const SW = 384,
  SH = 104;
export function drawSign(c, y, name, en, h) {
  const [bg, fg, f2] = PAL[h % PAL.length],
    g = c.createLinearGradient(0, y, 0, y + SH);
  g.addColorStop(0, "rgba(255,255,255,.16)");
  g.addColorStop(0.5, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(0,0,0,.22)");
  c.fillStyle = bg;
  c.fillRect(0, y, SW, SH);
  const band = h % 5;
  if (band === 1) {
    c.fillStyle = f2;
    c.fillRect(0, y + SH - 27, SW, 27);
  } else if (band === 2) {
    c.fillStyle = f2;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(78, y);
    c.lineTo(50, y + SH);
    c.lineTo(0, y + SH);
    c.fill();
  } else if (band === 3) {
    c.strokeStyle = f2;
    c.lineWidth = 4;
    c.strokeRect(7, y + 7, SW - 14, SH - 14);
  }
  const x0 = band === 2 ? 82 : 14,
    W = SW - x0 - 14,
    X = x0 + W / 2,
    dev = /[\u0900-\u097f]/.test(name),
    t = (s, f, z, yy, col) => {
      do c.font = f.replace("#", z);
      while (c.measureText(s).width > W && --z > 11);
      c.fillStyle = col;
      c.fillText(s, X, yy);
    };
  c.textAlign = "center";
  c.textBaseline = "middle";
  t(
    name,
    dev && h % 3 ? "#px 'Yatra One',Mukta,sans-serif" : "700 #px Mukta,'Noto Sans Devanagari',sans-serif",
    48,
    y + 38,
    fg,
  );
  t(en, "600 #px Mukta,sans-serif", 20, y + SH - 14, band === 1 ? bg : f2);
  if (band === 2) {
    c.fillStyle = bg;
    c.beginPath();
    c.arc(31, y + SH / 2, 20, 0, 7);
    c.fill();
    c.fillStyle = f2;
    c.font = "700 26px Mukta,sans-serif";
    c.fillText(en[0], 31, y + SH / 2 + 3);
  }
  c.fillStyle = g;
  c.fillRect(0, y, SW, SH);
  for (let i = 0; i < 5; i++) {
    c.fillStyle = `rgba(60,45,25,${0.05 + ((h * (i + 3)) % 7) * 0.012})`;
    c.fillRect((h * (i * 37 + 11)) % SW, y, 3 + i, SH * (0.3 + ((h >> i) & 3) * 0.2));
  }
}
export const EN = ["Bharatpur, Chitwan", "भरतपुर, चितवन", "Bharatpur Metropolitan", "Chitwan, Nepal"];

// ---------- the pavement sheet: goods (left, 4 x 4) and side signs (right, 4 x 2) ----------
const G4 = (i, j) => {
    const e = 0.004;
    return [i / 8 + e, 1 - (j + 1) / 4 + e, (i + 1) / 8 - e, 1 - j / 4 - e];
  },
  SIDE = (k) => {
    const i = k & 3,
      j = k >> 2;
    return [0.5 + i / 8 + 0.002, 1 - (j + 1) / 2 + 0.004, 0.5 + (i + 1) / 8 - 0.002, 1 - j / 2 - 0.004];
  },
  T = {
    orange: G4(0, 0),
    apple: G4(1, 0),
    tomato: G4(2, 0),
    cauli: G4(3, 0),
    greens: G4(0, 1),
    rice: G4(1, 1),
    dal: G4(2, 1),
    sachet: G4(3, 1),
    cloth: G4(0, 2),
    crate: G4(1, 2),
    white: G4(2, 2),
    sack: G4(3, 2),
    cloth2: G4(0, 3),
    weave: G4(1, 3),
    menu: G4(2, 3),
    shoes: G4(3, 3),
  };
export function paveSheet(rnd) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const q = c.getContext("2d"),
    r = rnd,
    cell = (i, j, f) => {
      q.save();
      q.translate(i * 128, j * 128);
      q.beginPath();
      q.rect(0, 0, 128, 128);
      q.clip();
      f();
      q.restore();
    },
    R = (x, y, w, h, k) => {
      q.fillStyle = k;
      q.fillRect(x, y, w, h);
    },
    heap = (bg, col, s, n) => {
      R(0, 0, 128, 128, bg);
      for (let i = 0; i < n; i++) {
        const x = r() * 128,
          y = r() * 128,
          a = s * (0.8 + r() * 0.4);
        q.fillStyle = col[(r() * col.length) | 0];
        q.beginPath();
        q.arc(x, y, a, 0, 7);
        q.fill();
        q.fillStyle = "rgba(255,255,255,.32)";
        q.beginPath();
        q.arc(x - a * 0.3, y - a * 0.35, a * 0.35, 0, 7);
        q.fill();
        q.strokeStyle = "rgba(40,20,0,.3)";
        q.lineWidth = 1;
        q.beginPath();
        q.arc(x, y, a, 0.3, 2.6);
        q.stroke();
      }
    };
  cell(0, 0, () => heap("#8a4a0c", ["#f28c1e", "#f6a12f", "#e87a12"], 12, 190));
  cell(1, 0, () => heap("#5c0d10", ["#c8202a", "#d8433a", "#a9161f", "#d9a441"], 11, 200));
  cell(2, 0, () => heap("#6b160c", ["#e0402a", "#ef5b33", "#cf2f1f"], 9, 280));
  cell(3, 0, () => heap("#46702a", ["#f3ecd6", "#fbf6e6", "#7fa544", "#5f8a34"], 15, 110));
  cell(0, 1, () => {
    R(0, 0, 128, 128, "#28481a");
    for (let i = 0; i < 380; i++) {
      q.strokeStyle = ["#4f8f2e", "#73ab3c", "#3c7324", "#9cc75a"][(r() * 4) | 0];
      q.lineWidth = 2 + r() * 4;
      const x = r() * 128,
        y = r() * 128;
      q.beginPath();
      q.moveTo(x, y);
      q.lineTo(x + (r() - 0.5) * 26, y - 6 - r() * 20);
      q.stroke();
    }
  });
  const grain = (a, b) => {
    R(0, 0, 128, 128, a);
    for (let i = 0; i < 1500; i++) R(r() * 128, r() * 128, 2.4, 1.4, b[(r() * b.length) | 0]);
  };
  cell(1, 1, () => grain("#e6e0cc", ["#fbf8ec", "#cfc7ad", "#f3eedc"]));
  cell(2, 1, () => grain("#c77f22", ["#e39a35", "#a9661a", "#f0b455"]));
  cell(3, 1, () => {
    const C = ["#c9302c", "#e9a820", "#1f7a4d", "#2359a8", "#e2622b", "#7b2f7d", "#17899a", "#f0cf3c"];
    for (let x = 0; x < 6; x++) {
      const k = C[(r() * 8) | 0],
        L = (5 + r() * 4) | 0;
      for (let y = 0; y < L; y++) {
        R(x * 21.3 + 2, y * 15, 17, 14, k);
        R(x * 21.3 + 4, y * 15 + 4, 13, 4, "#fff");
        R(x * 21.3 + 2, y * 15, 2, 14, "rgba(255,255,255,.35)");
      }
    }
  });
  const wear = (C) => {
    for (let x = 0; x < 6; x++) {
      const X = x * 21.3 + 10.6,
        k = C[(r() * C.length) | 0],
        h = 82 + r() * 40;
      q.fillStyle = k;
      q.beginPath();
      q.moveTo(X - 3, 3);
      q.lineTo(X + 3, 3);
      q.lineTo(X + 11, 15);
      q.lineTo(X + 9, 36);
      q.lineTo(X + 7.5, h);
      q.lineTo(X - 7.5, h);
      q.lineTo(X - 9, 36);
      q.lineTo(X - 11, 15);
      q.fill();
      R(X - 0.6, 8, 1.4, h - 12, "rgba(255,255,255,.4)");
      R(X + 4, 20, 2.4, h - 22, "rgba(0,0,0,.16)");
      R(X - 6, h - 9, 12, 3, "rgba(255,220,120,.7)");
    }
  };
  cell(0, 2, () => wear(["#a3243b", "#1c4e80", "#d99a2b", "#2d6a4f", "#5b2a6e", "#c8553d"]));
  cell(0, 3, () => wear(["#e6d5c3", "#2b2d42", "#e07a9b", "#7a9e7e", "#b23a48", "#f0c14b"]));
  cell(1, 2, () => {
    R(0, 0, 128, 128, "#33261a");
    for (let y = 0; y < 4; y++) {
      R(0, y * 32 + 2, 128, 25, ["#a8834f", "#b58f5b", "#9c7743", "#ae8752"][y]);
      for (let i = 0; i < 7; i++) R(r() * 90, y * 32 + 4 + r() * 21, 20 + r() * 40, 1, "rgba(70,42,15,.35)");
    }
    R(4, 0, 12, 128, "rgba(120,86,46,.95)");
    R(112, 0, 12, 128, "rgba(120,86,46,.95)");
  });
  cell(2, 2, () => R(0, 0, 128, 128, "#fff"));
  cell(3, 2, () => {
    R(0, 0, 128, 128, "#d9d2bd");
    for (let i = 0; i < 128; i += 3) {
      R(i, 0, 1, 128, "rgba(120,100,70,.18)");
      R(0, i, 128, 1, "rgba(120,100,70,.18)");
    }
    q.fillStyle = "#a3161a";
    q.textAlign = "center";
    q.font = "24px 'Yatra One',Mukta";
    q.fillText("चामल", 64, 62);
    q.font = "700 17px Mukta";
    q.fillText("RICE 25 KG", 64, 86);
    q.strokeStyle = "#a3161a";
    q.lineWidth = 3;
    q.strokeRect(18, 30, 92, 68);
  });
  cell(1, 3, () => {
    R(0, 0, 128, 128, "#a98a57");
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) R(x * 8 + (y & 1) * 4, y * 8, 6, 6, (x + y) & 1 ? "#c4a26a" : "#8e7142");
  });
  cell(2, 3, () => {
    R(0, 0, 128, 128, "#6b4a2b");
    R(6, 6, 116, 116, "#24332d");
    q.fillStyle = "#ffe27a";
    q.textAlign = "center";
    q.font = "22px 'Yatra One',Mukta";
    q.fillText("आजको खाजा", 64, 32);
    q.font = "600 14px Mukta";
    q.fillStyle = "#f4f1e4";
    ["मःमः  120", "चाउमिन  110", "समोसा  30", "चिया  25", "थुक्पा  130"].forEach((s, i) =>
      q.fillText(s, 64, 52 + i * 15),
    );
  });
  cell(3, 3, () => {
    R(0, 0, 128, 128, "#d8cbb2");
    for (let y = 0; y < 4; y++) {
      R(0, y * 32 + 28, 128, 4, "#a98d62");
      for (let x = 0; x < 4; x++) {
        q.fillStyle = ["#20201f", "#7a4a26", "#c9302c", "#f3f3f1", "#25508c", "#c79a5c"][(r() * 6) | 0];
        q.beginPath();
        q.ellipse(x * 32 + 16, y * 32 + 22, 12, 6, 0, 0, 7);
        q.fill();
        q.beginPath();
        q.ellipse(x * 32 + 9, y * 32 + 16, 5, 7, 0, 0, 7);
        q.fill();
      }
    }
  });
  [
    ["#a81d17", "#fff", "होटल", "HOTEL"],
    ["#0a7a48", "#fff", "औषधि", "PHARMACY"],
    ["#0f3f7d", "#ffd34d", "मोबाइल", "MOBILE"],
    ["#e6b20e", "#7e1010", "खाजा", "KHAJA"],
    ["#571c60", "#ffd0e4", "पार्लर", "PARLOUR"],
    ["#f4f1e8", "#a3161a", "कपडा", "FASHION"],
    ["#14181c", "#ffd34d", "फोटोकपी", "PHOTOCOPY"],
    ["#d9540f", "#fff", "लज", "LODGE"],
  ].forEach(([bg, fg, a, b], k) => {
    const x = 512 + (k & 3) * 128,
      y = (k >> 2) * 256;
    R(x, y, 128, 256, bg);
    q.strokeStyle = fg;
    q.lineWidth = 5;
    q.strokeRect(x + 9, y + 9, 110, 238);
    q.fillStyle = fg;
    q.textAlign = "center";
    q.textBaseline = "middle";
    q.font = "38px 'Yatra One',Mukta";
    q.fillText(a, x + 64, y + 70, 100);
    q.save();
    q.translate(x + 64, y + 168);
    q.rotate(-Math.PI / 2);
    q.font = "700 32px Mukta";
    q.fillText(b, 0, 2, 122);
    q.restore();
  });
  return c;
}

// ---------- goods in front of one shop. S: at(t, o) world place, h(x, z) ground, u along the wall, n out of the wall, room to the road ----------
export function goods(G, S, k, t0, t1, r) {
  const an = Math.atan2(S.u[1], S.u[0]),
    W = [1, 1, 1],
    y0 = S.y,
    pt = (t, y, o) => {
      const [x, z] = S.at(t, o);
      return [x, y, z];
    },
    box = (t, y, o, w, h, d, c, uv = T.white, a = 0) => {
      const [x, z] = S.at(t, o);
      G.box(x, y, z, w, h, d, an + a, uv, c);
    },
    gy = (t, o) => {
      const [x, z] = S.at(t, o);
      return Math.max(S.h(x, z), S.h(x, z));
    },
    solid = [],
    nn = [S.n[0], 0, S.n[1]];
  const drum = (t, y, o, R0, R1, h, c, uv = T.white, top = null, tc = W, m = 8) => {
    const [x, z] = S.at(t, o);
    for (let i = 0; i < m; i++) {
      const a = (i / m) * TAU,
        b = ((i + 1) / m) * TAU,
        P = (g, yy, R) => [x + Math.cos(g) * R, yy, z + Math.sin(g) * R],
        d = (a + b) / 2,
        f =
          uv === T.white
            ? uv
            : [uv[0] + ((uv[2] - uv[0]) * (i % 4)) / 4, uv[1], uv[0] + ((uv[2] - uv[0]) * ((i % 4) + 1)) / 4, uv[3]];
      G.quad(P(b, y, R0), P(a, y, R0), P(a, y + h, R1), P(b, y + h, R1), [Math.cos(d), 0.1, Math.sin(d)], f, c);
    }
    const uv2 = top || T.white;
    const e = [0, 1, 0],
      s = R1 * 0.92;
    G.quad(
      [x - s, y + h, z + s * 0.4],
      [x + s * 0.4, y + h, z + s],
      [x + s, y + h, z - s * 0.4],
      [x - s * 0.4, y + h, z - s],
      e,
      uv2,
      top ? tc : c,
    );
  };
  const crate = (t, o, y, uv, w = 0.52, d = 0.4) => {
    box(t, y, o, w, 0.2, d, [0.95, 0.9, 0.85], T.crate);
    const P = (a, b, h) => pt(t + (a * w) / 2, y + h, o + (b * d) / 2);
    G.quad(
      P(-0.96, 0.96, 0.21),
      P(0.96, 0.96, 0.21),
      P(0.96, -0.96, 0.33),
      P(-0.96, -0.96, 0.33),
      [S.n[0] * 0.35, 0.93, S.n[1] * 0.35],
      uv,
      W,
    );
    G.quad(P(-0.96, 0.97, 0.1), P(0.96, 0.97, 0.1), P(0.96, 0.97, 0.21), P(-0.96, 0.97, 0.21), nn, uv, [0.8, 0.8, 0.8]);
  };
  const stool = (t, o, c) => {
      const y = gy(t, o);
      box(t, y + 0.4, o, 0.3, 0.04, 0.3, c);
      for (const a of [-0.11, 0.11]) for (const b of [-0.11, 0.11]) box(t + a, y, o + b, 0.035, 0.4, 0.035, c);
    },
    L = t1 - t0,
    m = (t0 + t1) / 2;
  if (k === 5) {
    for (let row = 0; row < 3; row++)
      for (let t = t0 + 0.35; t < t1 - 0.2; t += 0.56) {
        const o = 0.28 + row * 0.42,
          y = gy(t, o) + 0.62 - row * 0.24;
        box(t, gy(t, o), o, 0.5, 0.62 - row * 0.24, 0.36, [0.45, 0.36, 0.26], T.crate);
        crate(t, o, y, [T.orange, T.apple, T.tomato, T.cauli, T.greens][(r() * 5) | 0]);
      }
    solid.push([m, 0.65, L / 2, 0.62]);
  } else if (k === 0) {
    for (let i = 0, t = t0 + 0.4; i < 4 && t < t1 - 0.3; i++, t += 0.6) {
      const y = gy(t, 0.45);
      drum(
        t,
        y,
        0.45,
        0.25,
        0.23,
        0.5,
        [0.86, 0.8, 0.66],
        T.weave,
        [T.rice, T.dal, T.rice, T.dal][i],
        i > 1 ? [0.75, 0.6, 0.45] : W,
      );
    }
    if (r() < 0.7)
      for (let i = 0; i < 3; i++)
        box(t1 - 0.4, gy(t1 - 0.4, 0.35) + i * 0.15, 0.38, 0.6, 0.145, 0.42, W, T.sack, (r() - 0.5) * 0.1);
    G.quad(
      pt(t0 + 0.2, y0 + 1.75, 0.16),
      pt(t1 - 0.2, y0 + 1.75, 0.16),
      pt(t1 - 0.2, y0 + 2.45, 0.16),
      pt(t0 + 0.2, y0 + 2.45, 0.16),
      nn,
      T.sachet,
      W,
      0.1,
    );
    solid.push([m, 0.45, L / 2, 0.3]);
  } else if (k === 1) {
    const y = gy(m, 0.7),
      w = Math.min(L - 0.3, 2.2);
    for (const s of [-1, 1]) box(m + (s * w) / 2, y, 0.7, 0.04, 1.62, 0.04, [0.7, 0.72, 0.74]);
    box(m, y + 1.6, 0.7, w, 0.035, 0.035, [0.8, 0.82, 0.84]);
    G.quad(
      pt(m - w / 2, y + 0.55, 0.7),
      pt(m + w / 2, y + 0.55, 0.7),
      pt(m + w / 2, y + 1.6, 0.7),
      pt(m - w / 2, y + 1.6, 0.7),
      nn,
      T.cloth,
      W,
    );
    G.quad(
      pt(t0 + 0.15, y0 + 1.5, 0.14),
      pt(t0 + 1.35, y0 + 1.5, 0.14),
      pt(t0 + 1.35, y0 + 2.5, 0.14),
      pt(t0 + 0.15, y0 + 2.5, 0.14),
      nn,
      T.cloth2,
      W,
      0.1,
    );
    solid.push([m, 0.7, w / 2, 0.14]);
  } else if (k === 3) {
    stool(t0 + 0.45, 0.55, [0.72, 0.1, 0.1]);
    stool(t0 + 0.95, 0.8, [0.1, 0.25, 0.6]);
    if (r() < 0.6) stool(t0 + 1.4, 0.5, [0.72, 0.1, 0.1]);
    {
      const t = t1 - 0.35,
        y = gy(t, 0.35);
      drum(t, y, 0.35, 0.17, 0.17, 0.52, [0.66, 0.1, 0.07]);
      drum(t, y + 0.52, 0.35, 0.13, 0.06, 0.1, [0.6, 0.1, 0.07]);
      box(t, y + 0.6, 0.35, 0.05, 0.1, 0.05, [0.5, 0.42, 0.2]);
    }
    {
      const t = t1 - 0.95,
        y = gy(t, 0.75);
      G.quad(
        pt(t - 0.3, y, 0.85),
        pt(t + 0.3, y, 0.85),
        pt(t + 0.3, y + 0.85, 0.62),
        pt(t - 0.3, y + 0.85, 0.62),
        [S.n[0] * 0.95, 0.3, S.n[1] * 0.95],
        T.menu,
        W,
        0.15,
      );
      box(t, y, 0.5, 0.5, 0.04, 0.04, [0.4, 0.27, 0.15]);
    }
    solid.push([t0 + 0.7, 0.65, 0.45, 0.3], [t1 - 0.5, 0.5, 0.4, 0.3]);
  } else if (k === 6) {
    for (let i = 0, t = t0 + 0.35; t < t1 - 0.3; i++, t += 0.5) {
      const c = [
          [0.75, 0.12, 0.1],
          [0.12, 0.33, 0.68],
          [0.12, 0.5, 0.3],
          [0.9, 0.66, 0.1],
        ][i & 3],
        n = (2 + r() * 4) | 0,
        y = gy(t, 0.4);
      for (let j = 0; j < n; j++) drum(t, y + j * 0.1, 0.4, 0.13, 0.17, 0.26, c);
    }
    for (let i = 0; i < 4; i++) box(t0 + 0.15 + i * 0.05, y0, 0.16, 0.035, 2.1, 0.035, [0.85, 0.86, 0.88]);
    solid.push([m, 0.4, L / 2, 0.2]);
  } else if (k === 9) {
    const w = Math.min(L - 0.3, 2),
      y = gy(m, 0.5);
    G.quad(
      pt(m - w / 2, y + 0.1, 0.85),
      pt(m + w / 2, y + 0.1, 0.85),
      pt(m + w / 2, y + 1.15, 0.3),
      pt(m - w / 2, y + 1.15, 0.3),
      [S.n[0] * 0.88, 0.46, S.n[1] * 0.88],
      T.shoes,
      W,
    );
    for (const s of [-1, 1]) box(m + (s * w) / 2, y, 0.32, 0.05, 1.15, 0.05, [0.5, 0.36, 0.2]);
    solid.push([m, 0.55, w / 2, 0.32]);
  } else if (r() < 0.6) {
    const t = t0 + 0.3,
      y = gy(t, 0.4);
    drum(t, y, 0.4, 0.15, 0.2, 0.3, [0.62, 0.3, 0.18]);
    G.box(...pt(t, y + 0.3, 0.4), 0.34, 0.34, 0.34, an + 0.6, T.greens, W);
    solid.push([t, 0.4, 0.15, 0.2]);
    if (k === 2 || k === 4)
      for (let i = 0; i < 4; i++)
        drum(
          t1 - 0.3 - (i & 1) * 0.34,
          gy(t1 - 0.3, 0.35) + (i >> 1) * 0.42,
          0.35,
          0.145,
          0.145,
          0.38,
          [0.35, 0.6, 0.85],
        );
  }
  return solid;
}
export function awning(G, P, l, y, out, nn, c, r) {
  // stripes, a slope and a scalloped edge
  const n = Math.max(4, Math.round(l / 0.42)),
    W = [0.93, 0.91, 0.86],
    up = [nn[0] * 0.45, 0.89, nn[2] * 0.45],
    y1 = y,
    y0 = y - 0.1 - out * 0.42;
  for (let i = 0; i < n; i++) {
    const a = 0.1 + ((l - 0.2) * i) / n,
      b = 0.1 + ((l - 0.2) * (i + 1)) / n,
      k = i & 1 ? W : c,
      d = k.map((v) => v * 0.55);
    G.quad(P(a, y0, out), P(b, y0, out), P(b, y1, 0.04), P(a, y1, 0.04), up, T.white, k, 0.06);
    G.quad(
      P(b, y0 - 0.01, out),
      P(a, y0 - 0.01, out),
      P(a, y1 - 0.03, 0.04),
      P(b, y1 - 0.03, 0.04),
      [0, -1, 0],
      T.white,
      d,
    );
    G.quad(P(a, y0 - 0.2, out), P(b, y0 - 0.2, out), P(b, y0, out), P(a, y0, out), nn, T.white, k, 0.06);
  }
  for (const t of [0.14, l - 0.14])
    G.quad(
      P(t, y0 - 0.02, out),
      P(t + 0.03, y0 - 0.02, out),
      P(t + 0.03, y0 - 0.3, 0.04),
      P(t, y0 - 0.3, 0.04),
      [0, 1, 0],
      T.white,
      [0.4, 0.4, 0.42],
    );
}
export function sideSign(G, p, y, u, nn, k) {
  // hangs at a right angle to the wall
  const uv = SIDE(k),
    W = [1, 1, 1],
    w = 0.62,
    h = 1.24,
    P = (o, q, s) => [p[0] + nn[0] * o + u[0] * s, y + q, p[2] + nn[2] * o + u[1] * s],
    a = 0.28,
    b = a + w;
  G.quad(P(a, 0, 0.05), P(b, 0, 0.05), P(b, h, 0.05), P(a, h, 0.05), [u[0], 0, u[1]], uv, W, 0.5);
  G.quad(P(b, 0, -0.05), P(a, 0, -0.05), P(a, h, -0.05), P(b, h, -0.05), [-u[0], 0, -u[1]], uv, W, 0.5);
  G.quad(P(b, 0, 0.05), P(b, 0, -0.05), P(b, h, -0.05), P(b, h, 0.05), nn, T.white, [0.3, 0.3, 0.32]);
  for (const q of [0.15, h - 0.15])
    G.quad(
      P(0, q, 0.015),
      P(a, q, 0.015),
      P(a, q + 0.04, -0.015),
      P(0, q + 0.04, -0.015),
      [u[0], 0, u[1]],
      T.white,
      [0.25, 0.25, 0.27],
    );
}
