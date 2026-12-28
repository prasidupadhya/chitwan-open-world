// Clothes, their prices, and what the shops keep in stock.

// every outfit is a whole body made for that person: s = Saurav, r = Richa, each [body, name]
export const HEROES = {
  saurav: { n: "Saurav", dev: "सौरव", d: "Bharatpur boy. Rides everything with an engine, knows every chowk." },
  richa: { n: "Richa", dev: "रिचा", d: "Grew up by the Narayani. Sharp eyes, sharper answers." },
};

const FITS = [
  { id: "red", p: 0, s: ["s_red", "Red striped tee and jeans"], r: ["r_fleece", "Navy fleece and grey jeans"] },
  { id: "white", p: 0, s: ["s_white", "White shirt, dark trousers"], r: ["r_tee", "White tee and blue jeans"] },
  { id: "home", p: 0, s: ["s_home", "Grey tee and track pants"], r: ["r_gym", "Black tee and leggings"] },
  { id: "gym", p: 0, s: ["s_gym", "No shirt, blue jeans"] },
  { id: "swim", p: 900, s: ["s_swim", "Swimming shorts"] },
  { id: "tank", p: 1200, s: ["s_tank", "Black vest and cargo trousers"] },
  { id: "nepal", p: 2400, s: ["s_nepal", "Nepal football jersey"], r: ["r_nepal", "Nepal football jersey"] },
  { id: "kurta", p: 3200, s: ["s_kurta", "Blue kurta"], r: ["r_kurta", "Maroon and gold kurta"] },
  { id: "olive", p: 4500, s: ["s_olive", "Olive field jacket, khakis"] },
  { id: "dress", p: 4800, r: ["r_dress", "Green midi dress"] },
  { id: "jacket", p: 6800, s: ["s_jacket", "Black jacket, dark jeans"], r: ["r_jacket", "Brown jacket, dark jeans"] },
  { id: "daura", p: 8500, s: ["s_daura", "Daura suruwal, waistcoat and Dhaka topi"] },
  { id: "sari", p: 9500, r: ["r_sari", "Red silk sari with gold border"] },
  { id: "suit", p: 18500, s: ["s_suit", "Navy wedding suit"] },
];

export const outfits = (who) =>
  FITS.flatMap((f) => {
    const q = f[who === "richa" ? "r" : "s"];
    return q ? [{ id: f.id, p: f.p, n: q[1], f: q[0] }] : [];
  });

export const STOCK = {
  bikes: ["scooter", "bike", "duke"],
  cars: ["hatch", "sedan", "ev", "suv", "micro"],
  tractors: ["tractor", "safari"],
};

export const PRICE = {
  scooter: 190000,
  bike: 290000,
  duke: 620000,
  safari: 260000,
  hatch: 1150000,
  sedan: 1900000,
  ev: 2900000,
  suv: 2400000,
  micro: 2200000,
  tractor: 1300000,
};
