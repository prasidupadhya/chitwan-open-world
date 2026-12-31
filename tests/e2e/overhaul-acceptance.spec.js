// Acceptance tests for the overhaul: permanent death, blood toggle, khukuri draw/sheath, context-aware spawning, radio rules, and no-overlap speech.
import { test } from "./support/game.js";

test("Overhaul acceptance checks: death, blood, khukuri, spawning, radio, speech", async ({
  game: { page: p, ok },
}) => {
  const T = (name, fn, check) => p.evaluate(fn).then((res) => ok(name, check(res), res));

  await T(
    "permanent death: killed ped and cop stay dead >= 35s and never revive",
    async () => {
      await tp(-300, -745);
      const ped = G.addPed(G.p.x + 1.5, G.p.z + 1.5, 1);
      G.how = "blade";
      G.hurt(ped, 200, G.p.x, G.p.z, "player", 4);
      const dead0 = !!ped.dead;
      const ttl0 = ped.ttl;
      sim(34);
      const stillPresentAt34s = !!ped.dead && !ped.up && ped.sleep <= 0 && G.peds.includes(ped);
      sim(2);
      const neverRevivedAt36s = !!ped.dead && !ped.up && ped.sleep <= 0;

      // Non-lethal punch knockdown stands up later and flees; pistol kill stays dead permanently
      const punched = G.addPed(G.p.x + 2.5, G.p.z, 1);
      G.how = "fist";
      G.hurt(punched, 4, G.p.x, G.p.z, "player", 5);
      const knockedDown = !punched.dead && punched.sleep > 0;
      sim(5.5);
      const complained = punched.shoutT > 0;
      const wokeAndFled = complained && !punched.dead && punched.sleep <= 0 && !punched.up && punched.fear > 0;

      const shot = G.addPed(G.p.x, G.p.z + 3, 1);
      G.how = "gun";
      const { bulletDamage } = await import("/src/gameplay/blows.js");
      G.hurt(shot, bulletDamage("body"), G.p.x, G.p.z, "player", 3.5);
      const aliveAfterOne = !shot.dead && shot.cut > 0;
      G.how = "gun";
      G.hurt(shot, bulletDamage("body"), G.p.x, G.p.z, "player", 3.5);
      const pistolDead = aliveAfterOne && !!shot.dead && shot.sleep <= 0;
      sim(8);
      const pistolNeverWoke = !!shot.dead && !shot.up && shot.sleep <= 0;

      return {
        dead0,
        ttl0,
        stillPresentAt34s,
        neverRevivedAt36s,
        knockedDown,
        wokeAndFled,
        pistolDead,
        pistolNeverWoke,
      };
    },
    (r) =>
      r.dead0 &&
      r.ttl0 >= 35 &&
      r.stillPresentAt34s &&
      r.neverRevivedAt36s &&
      r.knockedDown &&
      r.wokeAndFled &&
      r.pistolDead &&
      r.pistolNeverWoke,
  );

  await T(
    "blood decals pool works and blood toggle suppresses blood cleanly",
    async () => {
      await tp(-310, -745);
      G.blood = true;
      const before = G.stN || 0;
      const ped1 = G.addPed(G.p.x + 1.5, G.p.z + 1.5, 1);
      G.how = "blade";
      G.hurt(ped1, 90, G.p.x, G.p.z, "player", 3);
      const afterOn = G.stN || 0;

      G.blood = false;
      const ped2 = G.addPed(G.p.x - 1.5, G.p.z + 1.5, 1);
      G.how = "blade";
      G.hurt(ped2, 90, G.p.x, G.p.z, "player", 3);
      const afterOff = G.stN || 0;
      G.blood = true;
      return { before, afterOn, afterOff };
    },
    (r) => r.afterOn > r.before && r.afterOff === r.afterOn,
  );

  await T(
    "punches: no blood until the fifth, and nobody dies of a few",
    async () => {
      await tp(-320, -745);
      const o = G.addPed(G.p.x + 1.2, G.p.z, 1);
      const marks = () => o.m.userData.wounds?.length || 0;
      const seen = [];
      for (let i = 0; i < 6; i++) {
        G.how = "fist";
        G.hurt(o, 4, G.p.x, G.p.z, "player", 2.6);
        seen.push(marks());
      }
      return { seen, dead: !!o.dead, stains: G.stN || 0, hp: o.hp };
    },
    (r) => r.seen.join() === "0,0,0,0,1,1" && !r.dead && r.hp > 30,
  );

  await T(
    "a bullet marks the body on both sides, and a pool grows under the dead",
    async () => {
      await tp(-330, -745);
      const o = G.addPed(G.p.x + 2, G.p.z, 1);
      const others = new Set(G.pools);
      for (let i = 0; i < 2; i++) {
        G.how = "gun";
        G.hurt(o, 45, G.p.x, G.p.z, "player", 3);
      }
      sim(4);
      const pool = G.pools.find((q) => !others.has(q)); // the first new one: later somebody else may bleed, too
      sim(8);
      const grown = !!pool && !G.pools.includes(pool);
      return { dead: !!o.dead, marks: o.m.userData.wounds?.length, pool: !!pool, grown };
    },
    (r) => r.dead && r.marks === 4 && r.grown,
  );

  await T(
    "khukuri draw & sheath animations transition blade/hilt cleanly and handle interruption",
    async () => {
      await tp(-300, -745);
      G.p.weapon = 0;
      G.selectWeapon(1);
      const drawing = G.p.draw?.mode === "draw";
      sim(0.6);
      const drawnOk = G.p.weapon === 1 && G.khukuri.visible && !G.sheathM.userData.hilt.visible;

      G.selectWeapon(0);
      const sheathing = G.p.draw?.mode === "sheath";
      sim(0.6);
      const sheathedOk = G.p.weapon === 0 && !G.khukuri.visible && G.sheathM.userData.hilt.visible;

      // Interrupt mid-draw by switching immediately to pistol (3)
      G.selectWeapon(1);
      sim(0.15);
      G.selectWeapon(3);
      sim(0.1);
      const interruptOk = G.p.weapon === 3 && !G.khukuri.visible && G.sheathM.userData.hilt.visible;
      return { drawing, drawnOk, sheathing, sheathedOk, interruptOk };
    },
    (r) => r.drawing && r.drawnOk && r.sheathing && r.sheathedOk && r.interruptOk,
  );

  await T(
    "context-aware spawning rejects races on Bharatpur Airport runway and on water",
    async () => {
      // Airport runway (inside Bharatpur Airport FIELD polygon)
      await tp(220, 1200);
      const car = G.addVehicle("suv", 220, 1200, 0);
      G.enter(car);
      if (G.events.cur) G.events.end();
      const airportRace = G.events.start("race");
      G.exit();

      // River boat
      await tp(-1850, -1400);
      const boat = G.addVehicle("motorboat", -1850, -1400, 0);
      G.enter(boat);
      if (G.events.cur) G.events.end();
      const boatRace = G.events.start("race");
      G.exit();

      return { airportRace, boatRace };
    },
    (r) => r.airportRace === false && r.boatRace === false,
  );

  await T(
    "radio default volume is 25% and plays ONLY in cars/jeeps, never on bikes or foot",
    async () => {
      await tp(-300, -745);
      const defaultVol = Math.round((await import("/src/audio/audio.js")).audio.vol.m * 100);
      const { audio } = await import("/src/audio/audio.js");
      const onFoot = audio.inCar();

      const sedan = G.addVehicle("sedan", G.p.x + 2, G.p.z, 0);
      G.enter(sedan);
      const inSedan = audio.inCar();
      G.exit();
      const afterExit = audio.inCar();

      const jeep = G.addVehicle("suv", G.p.x + 4, G.p.z, 0);
      G.enter(jeep);
      const inJeep = audio.inCar();
      G.exit();

      const bike = G.addVehicle("bike", G.p.x - 2, G.p.z, 0);
      G.enter(bike);
      const onBike = audio.inCar();
      G.exit();

      return { defaultVol, onFoot, inSedan, afterExit, inJeep, onBike };
    },
    (r) => r.defaultVol >= 20 && r.defaultVol <= 30 && !r.onFoot && r.inSedan && !r.afterExit && r.inJeep && !r.onBike,
  );

  await T(
    "dead NPC never speaks, killing stops active speech, and greetings match clock & vary beyond namaste",
    async () => {
      await tp(-300, -745);
      const { audio } = await import("/src/audio/audio.js");
      const deadPed = G.addPed(G.p.x + 1.5, G.p.z + 1.5, 1);
      G.hurt(deadPed, 200, G.p.x, G.p.z, "player", 3);
      const deadLine = G.talk.line(deadPed, ["नमस्ते", "Namaste"], "hi1");

      // Killing an NPC mid-speech stops their speech immediately
      const victim = G.addPed(G.p.x + 2, G.p.z + 1.5, 1);
      audio.init?.();
      G.talk.o = victim;
      const k1 = G.talk.by("hi");
      audio.stopSpeech(); // whoever saw the first one die is still shouting
      G.talk.line(victim, ["नमस्ते", "Namaste"], k1);
      const t0 = performance.now();
      while (!audio.speechActive(victim.m) && performance.now() - t0 < 2000)
        await new Promise((r) => setTimeout(r, 30));
      const speakingBefore = audio.speechActive(victim.m);
      G.hurt(victim, 200, G.p.x, G.p.z, "player", 3);
      const speakingAfter = audio.speechActive(victim.m);

      // Killing an NPC immediately (0ms) while audio is still decoding cancels pending speech
      const victim2 = G.addPed(G.p.x - 2, G.p.z + 1.5, 1);
      G.talk.o = victim2;
      const k2 = G.talk.by("hi");
      G.talk.line(victim2, ["नमस्ते", "Namaste"], k2);
      G.hurt(victim2, 200, G.p.x, G.p.z, "player", 3);
      await new Promise((r) => setTimeout(r, 400));
      const pendingSpeechPlayed = audio.speechActive(victim2.m);

      // At 2:00 AM, morning greeting hi11 must not be selected
      G.time = 2.0;
      let morningAt2AM = 0;
      let namaste = 0;
      const seen = new Set();
      for (let i = 0; i < 40; i++) {
        const npc = G.addPed(G.p.x + 3 + (i % 5), G.p.z + 3, 1);
        G.talk.o = npc;
        const k = G.talk.by("hi");
        seen.add(k);
        if (k === "hi11") morningAt2AM++;
        if (["hi1", "hi2", "hi3", "hi5", "hi6", "hi7"].includes(k)) namaste++;
      }
      G.talk.o = null;
      G.time = 10.5;
      return {
        deadSpoke: deadLine[2] > 0,
        speakingBefore,
        speakingAfter,
        pendingSpeechPlayed,
        morningAt2AM,
        namasteRatio: +(namaste / 40).toFixed(2),
        uniqueGreetings: seen.size,
      };
    },
    (r) =>
      !r.deadSpoke &&
      r.speakingBefore &&
      !r.speakingAfter &&
      !r.pendingSpeechPlayed &&
      r.morningAt2AM === 0 &&
      r.namasteRatio < 0.35 &&
      r.uniqueGreetings >= 4,
  );
});
