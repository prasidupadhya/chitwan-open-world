// The map and Khoj share search terms. Keep the original names for routes, jobs and saved discoveries.
import { LANDMARKS } from "../gameplay/missions.js";
import { MORE_PLACES } from "../world/morePlaces.js";

const SAURAHA_GATE = ["Sauraha Gate", "सौराहा गेट"]; // both arches on the way there; the nearer one comes first
const localNames = {
  "Narayani Bridge": ["नारायणी पुल"],
  Pulchowk: ["पुलचोक", "Pul Chok"],
  "Narayani River Park": ["नारायणी किनार", "नारायणी रिभर पार्क"],
  "Narayani Buddha Statue": ["नारायणी बुद्ध मूर्ति", "बुद्ध मूर्ति", "लोकमान चौतारी", "Lokman Chautari"],
  "Harihar Temple": ["हरिहर मन्दिर"],
  "Ganeshsthan Mandir": ["गणेशस्थान मन्दिर"],
  "Lions Chowk": ["लायन्स चोक", "Lions Chok"],
  "KL Mall": ["केएल मल"],
  "Bhat-Bhateni": ["भाटभटेनी", "Bhatbhateni", "Bhat Bhateni"],
  "CG Landmark": ["सीजी ल्यान्डमार्क", "सिजी ल्यान्डमार्क"],
  "Birendra Multiple Campus": ["वीरेन्द्र बहुमुखी क्याम्पस", "वीरेन्द्र क्याम्पस"],
  Chaubiskothi: ["चौबिसकोठी", "चौबीसकोठी", "२४ कोठी", "24 Kothi"],
  "Bharatpur Airport": ["भरतपुर विमानस्थल", "भरतपुर एयरपोर्ट"],
  "Bharatpur Hospital": ["भरतपुर अस्पताल"],
  "College of Medical Sciences": ["कलेज अफ मेडिकल साइन्सेस", "पुरानो मेडिकल कलेज"],
  "Hakim Chowk": ["हाकिम चोक", "Hakim Chok"],
  "Central Bus Terminal": ["केन्द्रीय बस टर्मिनल", "भरतपुर बसपार्क"],
  "BP Koirala Cancer Hospital": ["बीपी कोइराला क्यान्सर अस्पताल"],
  "Pokhara Bus Park": ["पोखरा बसपार्क"],
  "Chitrasari Park Gate": ["चित्रसारी गेट", "चितवन राष्ट्रिय निकुञ्ज प्रवेशद्वार", "Chitrasari Gate", ...SAURAHA_GATE],
  "National Park Arch, Tandi": ["राष्ट्रिय निकुञ्ज गेट टाँडी", ...SAURAHA_GATE],
  Sauraha: ["सौराहा"],
  "Park Gate, Sauraha": ["सौराहा निकुञ्ज प्रवेशद्वार"],
  "Elephant Breeding Centre": ["हात्ती प्रजनन केन्द्र"],
  "Tharu Cultural Museum": ["थारू सांस्कृतिक संग्रहालय", "थारु सांस्कृतिक संग्रहालय"],
  "Sauraha Watchtower": ["सौराहा मचान", "सौराहा भ्यू टावर"],
  "Shahid Chowk": ["शहीद चोक", "सहिद चोक", "Sahid Chok"],
  Belchowk: ["बेलचोक", "Bel Chok"],
  "Munal Chowk": ["मुनाल चोक", "Munal Chok"],
  "Hulak Chowk": ["हुलाक चोक", "Hulak Chok"],
  "Paras Bus Park Chowk": ["पारस बसपार्क चोक", "Paras Buspark"],
  "Aaptari Chowk": ["आँपटारी चोक", "Aanptari Chowk", "Aptari Chok"],
  "Bhimsen Temple": ["भीमसेन मन्दिर", "Bhimsen Mandir"],
  "Hatti Chowk, Sauraha": ["हात्ती चोक", "Hatti Chok", "Elephant Chowk"],
  "Saptagandaki Multiple Campus": ["सप्तगण्डकी क्याम्पस"],
  "Chitwan Medical College": ["चितवन मेडिकल कलेज", "CMC"],
  "Chitwan District Court": ["चितवन जिल्ला अदालत", "जिल्ला अदालत"],
  "District Administration Office": ["जिल्ला प्रशासन कार्यालय", "CDO Office"],
  "Harihar Mandir, Tandi": ["हरिहर मन्दिर टाँडी"],
  "Ratnanagar Tandi": ["रत्ननगर टाँडी", "टाँडी", "टांडी", "Tandi"],
};

// Accept Pul Chowk and चौबिस कोठी without matching "spa" across the words in "Bus Park".
const compact = (text) => text.replace(/\s+/g, "");
const fold = (text) =>
  text
    .normalize()
    .toLowerCase()
    .replace(/cho(c?k)\b/g, "chowk");
const terms = new Map();
for (const [name] of [...LANDMARKS, ...MORE_PLACES]) {
  const names = [name, ...(localNames[name] || [])].map(fold);
  terms.set(name, { names, keys: names.map(compact) });
}

export function searchPlaces(spots, query, player, limit) {
  const text = fold(query.trim());
  if (!text) return [];
  const key = compact(text);
  const matches = [];
  for (const spot of spots) {
    const [name, x, z, description, nepali] = spot;
    const label = fold(name);
    const landmark = terms.get(name) || (nepali && { names: [nepali], keys: [compact(nepali)] });
    // Enter selects the first result. Even beside the park gate, "Sauraha" means the village.
    let rank;
    if (label === text || landmark?.keys.includes(key)) rank = 0;
    else if (landmark && (landmark.names.some((s) => s.includes(text)) || landmark.keys.some((s) => s.startsWith(key))))
      rank = 1;
    else if (label.startsWith(text)) rank = 2;
    else if (label.includes(text)) rank = 3;
    else if (description.toLowerCase().includes(text)) rank = 4;
    else continue;
    matches.push({ spot, rank, distance: Math.hypot(x - player.x, z - player.z) });
  }
  matches.sort((a, b) => a.rank - b.rank || a.distance - b.distance);
  return matches.slice(0, limit).map((match) => match.spot);
}
