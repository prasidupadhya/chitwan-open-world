// More chowks and landmarks, for the map, the search and the signs in the street. Unlike LANDMARKS they pay nothing and no job uses them.
// Positions are junctions and buildings of public/map (OpenStreetMap).

/** Name, metres east, metres south, description. */
export const CHOWKS = [
  ["Shahid Chowk", -297, -736, "Martyrs' junction on the six-lane road through Narayanghat."],
  ["Belchowk", -672, -179, "Roundabout on the western side of Narayanghat."],
  ["Synergy Chowk", 679, -39, "Junction on the Birendra Campus road."],
  ["Dhungana Chowk", 879, -6, "Neighbourhood junction east of Birendra Campus."],
  ["Bishal Chowk", 1432, -420, "Junction on the highway in ward 11."],
  ["Munal Chowk", 1898, 1466, "Neighbourhood junction in the east of Bharatpur."],
  ["Thani Chowk", 1225, 1658, "Neighbourhood junction north of the bypass."],
  ["Hulak Chowk", 1245, 1125, "Junction beside the District Post Office."],
  ["Naurange Chowk", 2562, 1146, "Junction in the eastern outskirts of Bharatpur."],
  ["Katahar Chowk", -65, 1370, "Neighbourhood junction west of the airport."],
  ["Paras Bus Park Chowk", 1187, 1950, "Where the bypass meets the road to the bus terminal."],
  ["Aaptari Chowk", 1431, -2492, "The northern roundabout, where the road to Mugling and Kathmandu begins."],
  ["Bhaktini Chowk", 8217, 8333, "Junction on the road from Tandi to Sauraha."],
  ["Hatti Chowk, Sauraha", 6507, 11953, "The elephant junction on the way into Sauraha."],
];

export const SIGHTS = [
  ["Bhimsen Temple", -118, -1090, "Temple in the old bazaar of Narayanghat."],
  ["Saptagandaki Multiple Campus", 810, 535, "Community campus near the hospitals."],
  ["Chitwan Medical College", 452, 304, "Teaching hospital on the highway."],
  ["Chitwan District Court", 1179, 840, "The court of the district."],
  ["District Administration Office", 1135, 1786, "Citizenship papers and passports start here."],
  [
    "National Park Arch, Tandi",
    7242,
    6943,
    "The yellow welcome arch where the western road to Sauraha leaves the highway.",
  ],
  ["Harihar Mandir, Tandi", 7602, 7110, "Temple on the western edge of Tandi."],
];

export const MORE_PLACES = [...CHOWKS, ...SIGHTS];

/** The kinds of public/map/places.json and what the search calls them. */
export const PLACE_KINDS = { chowk: "Junction", area: "Neighbourhood" };
