// What a blow does to a person. Someone in the street has 60 health, a police officer 90.
const PUNCH = 4,
  KICK = 5,
  BLADE = 20, // the third cut kills
  BULLET = 45; // the second bullet kills

export const BLEEDS_AT = 5, // the punch that makes a nose bleed
  OUT_AT = 9, // the punch that knocks somebody out for a while
  COLLAPSES_AT = { blade: 20, gun: 44 }, // with so little health left a cut or a bullet brings somebody down for good
  BLEEDS_FOR = 6; // seconds until they are dead

export const fistDamage = (kick) => (kick ? KICK : PUNCH);
export const bladeDamage = () => BLADE;
/** A leg takes one bullet more, a head none. */
export const bulletDamage = (zone) => BULLET * (zone === "head" ? 3 : zone === "leg" ? 0.55 : 1);

/** Counts a punch: does it draw blood, does it end the fight? */
export function punched(person) {
  person.blows = (person.blows || 0) + 1;
  return { bleeds: person.blows >= BLEEDS_AT, out: person.blows % OUT_AT === 0 };
}
