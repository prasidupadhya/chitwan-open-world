// Invented people, posts, videos, news and pages on the phone.

export const PEOPLE = {
  richa: ["richa.np", "Richa", "p_richa"],
  saurav: ["saurav_btp", "Saurav", "p_saurav"],
  asmita: ["asmita.grg", "Asmita Gurung", "p_asmita"],
  bikash: ["bikash_lifts", "Bikash Shrestha", "p_bikash"],
  puja: ["puja.tharu", "Puja Chaudhary", "p_puja"],
  nabin: ["nabin_rides", "Nabin Thapa", "p_nabin"],
  nisha: ["nisha.wears", "Nisha Shrestha", "p_nisha"],
  momo: ["momo_didi", "Momo Didi, Narayanghat", "p_momo"],
  park: ["wild.sauraha", "Wild Sauraha", "rhino"],
  club: ["narayani_fc", "Narayani Football Club", "p_nepal"],
};

export const POSTS = [
  ["asmita", "sunset", "Narayani evenings never miss.", 1843, "2 h", ["nabin: that light!", "puja: take me next time"]],
  [
    "bikash",
    "gym",
    "Leg day was yesterday. Today is river day.",
    967,
    "3 h",
    ["nisha: put a shirt on, we get it", "saurav: how many momo a day, dai?"],
  ],
  [
    "park",
    "rhino",
    "Rule one: she always has the right of way.",
    12480,
    "5 h",
    ["asmita: I counted three on my way home", "momo: one came for my cabbage"],
  ],
  [
    "nisha",
    "sari",
    "Cousin's wedding. The blouse took three fittings, the photo took forty.",
    3210,
    "6 h",
    ["asmita: worth it", "puja: that red!"],
  ],
  [
    "nabin",
    "bike",
    "New chain, new tyres, same bad decisions.",
    1522,
    "8 h",
    ["bikash: race tonight?", "nabin: what race"],
  ],
  [
    "momo",
    "stall",
    "Jhol momo from 4 pm until the pot is empty.",
    2260,
    "9 h",
    ["saurav: save me a plate", "nisha: the red achar is dangerous"],
  ],
  [
    "puja",
    "tharu",
    "Stick dance practice in Sauraha. Shins survived.",
    4105,
    "1 d",
    ["park: see you at the museum!", "asmita: teach me"],
  ],
  ["nisha", "street", "Lions Chowk, golden hour, no filter.", 1398, "1 d", ["bikash: my scooter is in this"]],
  ["club", "swim", "Recovery session, Narayani style.", 640, "2 d", ["nabin: coach said ice bath, river said warm"]],
  ["park", "elephant", "Bath time at Sauraha. Everyone gets wet.", 8870, "2 d", ["puja: the little one!"]],
];

export const VIDEOS = [
  ["v_bike", "Narayanghat to Sauraha on a 150, full ride", "nabin", "48K views", "3 days ago"],
  ["v_rhino", "Rhino walks through town. Nobody honks.", "park", "1.2M views", "1 week ago"],
  ["v_jet", "Jet ski on the Narayani, first try", "asmita", "91K views", "5 days ago"],
  ["v_dance", "How a Chitwan street wakes up", "nisha", "22K views", "yesterday"],
  ["v_night", "Six lanes, midnight, no names", "bikash", "310K views", "2 weeks ago"],
];

export const FEED = [
  [
    "Bharatpur Buy, Sell, Swap",
    "p_nabin",
    "Selling one red scooter, only used to go downhill. Serious buyers. Not you, Bikash.",
    "bike",
  ],
  [
    "Hari Bahadur Thapa",
    "p_hari",
    "In 2034 B.S. we crossed this river by boat. Now my grandson crosses it by jet ski and calls it leg day.",
    null,
  ],
  [
    "Sauraha Village Notice",
    "elephant",
    "The elephant is not lost. The elephant is visiting. Please stop calling.",
    "elephant",
  ],
  [
    "Momo Didi, Narayanghat",
    "p_momo",
    "To the person who asked for momo without the skin: we have thought about it, and no.",
    "stall",
  ],
  ["Asmita Gurung", "p_asmita", "Does anyone else slow down at Chaubiskothi just in case of rhino?", null],
];

export const NEWS = [
  [
    "Rhino holds up traffic at Chaubiskothi for eleven minutes",
    "Witnesses say the animal looked both ways before crossing. Traffic police called it the best behaved road user of the week.",
    "rhino",
  ],
  [
    "River park stays open late as evenings warm up",
    "Families, joggers and one man with four dogs have made the Narayani promenade the busiest place in town after six.",
    "sunset",
  ],
  [
    "Unknown rider sets a new time on the six-lane road",
    "Police would like to speak to the rider. The rider, our sources say, would rather not.",
    "v_night_p",
  ],
  ["Tharu stick dance draws a full house in Sauraha", "Two sticks were broken and no fingers.", "tharu"],
];

export const WIKI = {
  rhino: [
    "Greater one-horned rhinoceros",
    "Up to 2,200 kg and 1.85 m at the shoulder. It can run at more than 40 km/h, so climb something. The park counted 694 of them in 2021.",
    "rhino",
  ],
  tiger: [
    "Bengal tiger",
    "Hunts alone, mostly at night, by getting close and then very fast. The park counted 128 adults in 2022. Do not run: walk back slowly, facing it.",
    "tiger",
  ],
  elephant: [
    "Asian elephant",
    "About 3 tonnes. Government elephants live at the breeding centre near Sauraha. They like bananas and dislike surprises.",
    "elephant",
  ],
  momo: [
    "Momo",
    "Steamed dumplings served with tomato and timur achar. In a bowl of sesame soup they are jhol momo. Ten is a plate. Two plates is lunch.",
    "stall",
  ],
  taas: ["Taas", "Spiced mutton fried on an iron pan and eaten with bhuja, puffed rice. Chitwan's own dish.", "stall"],
  narayani: [
    "Narayani River",
    "One of Nepal's largest rivers. It carries water from the Himalaya past Narayanghat to the plains, with gharials in the quiet parts.",
    "sunset",
  ],
  sauraha: [
    "Sauraha",
    "The safari village on the bank of the Rapti, about 18 km by road from Narayanghat. Jeeps, canoes, elephants, and sunsets.",
    "elephant",
  ],
};

export const REPLY = [
  [/hi|hello|namaste|hey/i, ["Namaste! Where are you?", "Hey! I was just thinking about momo."]],
  [/momo|food|eat|hungry|taas/i, ["You had me at momo. Ten minutes.", "Momo Didi, 4 pm. I'm not sharing my achar."]],
  [/bike|ride|race/i, ["Bring a helmet this time.", "Six-lane, after dark. You didn't hear it from me."]],
  [/river|swim|jet/i, ["River park steps in half an hour?", "Only if you drive the jet ski and I scream."]],
  [
    /love|cute|beautiful|handsome|sexy/i,
    ["Haha! Say that again in front of my mother.", "Smooth. Did you practise that on Bikash?"],
  ],
  [/police|star|trouble/i, ["What did you do NOW?", "Turn your location off and eat something."]],
  [/bye|later/i, ["Bye! Drive like your grandmother is watching.", "Later!"]],
  [/\?/, ["Good question. Ask Khoj.", "Hmm. Yes. Probably. No."]],
  [
    /./,
    [
      "Haha",
      "Seriously?",
      "I'm at Lions Chowk, it's packed.",
      "Send a photo or it didn't happen.",
      "OK, tell me everything tonight.",
    ],
  ],
];
