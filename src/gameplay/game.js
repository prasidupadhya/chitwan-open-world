// The game: you, everybody around you, and one step of time. The parts are in the files that are joined at the end.
import * as THREE from "three";
import { makeAnimal } from "../animals/makeAnimal.js";
import { Birds } from "../animals/birds.js";

import { Fauna } from "../animals/wildlife.js";
import { audio } from "../audio/audio.js";
import { Guns } from "./ballistics.js";
import { Camera } from "./camera.js";
import { Effects } from "./effects.js";
import { Fighting } from "./fighting.js";
import { Places } from "./interiors.js";
import { Park } from "./nationalPark.js";
import { Papers } from "./paperRound.js";
import { Player } from "./player.js";
import { Police } from "./police.js";
import { Events } from "./streetEvents.js";
import { Stalls } from "./streetFood.js";
import { CloseCalls } from "./closeCalls.js";
import { Rides } from "./rides.js";
import { Today } from "./today.js";
import { TrafficPolice } from "./trafficPolice.js";
import { dartRifle, khukuri, pistol, rangerRifle, sheath } from "./weapons.js";
import { makeCop, makeHero } from "../people/cast.js";
import { Pal } from "../people/companion.js";
import { Talk } from "../people/conversation.js";
import { M as motion } from "../people/motion.js";
import { posePerson } from "../people/poses.js";
import { Townspeople } from "../people/townspeople.js";
import { awake } from "../people/whoIsOut.js";
import { lights, night } from "../render/sharedUniforms.js";
import { Phone } from "../ui/phone.js";
import { Boat, Wake } from "../vehicles/boats.js";
import { parkedBikes } from "../vehicles/distantVehicles.js";
import { Drive } from "../vehicles/driving.js";
import { Blobs, Skids } from "../vehicles/groundMarks.js";
import { Traffic } from "../vehicles/traffic.js";
import { Flights } from "../world/airport.js";
import { Fires } from "../world/campfires.js";
import { Home } from "../world/home.js";
import { SIG } from "../world/landmarkSites.js";
import { Nav } from "../world/navigation.js";
import { Beams } from "../world/streetLamps.js";
import { clamp, hyp, lerp } from "../world/world.js";

const R = Math.random;

export const UMW = THREE.Object3D.prototype.updateMatrixWorld,
  LAZY = function (f) {
    if (!this.still) UMW.call(this, f);
  };

export class Game {
  constructor(w, view, ui) {
    Object.assign(this, {
      w,
      view,
      ui,
      scene: view.actors,
      time: 9.2,
      day: 120,
      t: 0,
      vehicles: [],
      peds: [],
      cops: [],
      animals: [],
      fx: [],
      drops: [],
      shake: 0,
      near: [],
      calls: [],
      kills: 0,
      how: "",
      input: { x: 0, y: 0, keys: {} },
    });
    const P = (this.p = {
      x: -479.9,
      z: -1014.5,
      y: 0,
      vy: 0,
      yaw: 3.73,
      hp: 100,
      stam: 100,
      money: 150000,
      heat: 0,
      seen: 0,
      mode: "foot",
      weapon: 0,
      ammo: 0,
      darts: 12,
      sw: 0,
      cd: 0,
      anim: 0,
      sp: 0,
      kx: 0,
      kz: 0,
      inv: 0,
      arrest: 0,
      mesh: makeHero(),
    });
    P.y = w.surface(P.x, P.z);
    this.scene.add(P.mesh);
    this.camYaw = 0.59;
    this.camPitch = 0.16;
    this.camD = 3.7;
    this.lookT = 0;
    this.camPos = new THREE.Vector3();
    this.faunaInit();
    this.birds = new Birds(this.scene);
    this.makeFx();
    this.skids = new Skids(this.scene);
    parkedBikes(view, w);
    view.always(() => {
      this.blobs = view.gfx.own(new Blobs(this.scene, view.gfx.fx.blobs));
      this.beams = view.gfx.own(new Beams(this.scene, view.gfx.fx.cones));
      this.home?.redress();
    });
    this.wake = new Wake(this.scene);
    view.foamC = this.wake.uL;
    view.statue = (kind = "rhino") => {
      const M = new THREE.MeshStandardMaterial({ color: 0x55504a, roughness: 0.55 }),
        mk = (s) => {
          const o = makeAnimal(kind);
          o.traverse((q) => {
            if (q.isMesh) {
              q.material = M;
              q.castShadow = true;
            }
          });
          o.scale.multiplyScalar(s);
          return o;
        };
      return [mk(1), mk(0.45)];
    };
    this.nav = new Nav(w, this.scene);
    this.torch = false;
    this.flat = [0, 0];
    this.head = new THREE.SpotLight(0xfff0cf, 0, 70, 0.55, 0.6, 1.1);
    this.scene.add(this.head, this.head.target);
    const gun = (this.gunM = pistol()),
      rifle = (this.rifleM = dartRifle()),
      r4 = (this.r4M = rangerRifle()),
      kh = (this.khukuri = khukuri()),
      HB = P.mesh.userData.B;
    for (const m of [gun, rifle, r4, kh]) {
      m.position.set(0, -0.262, 0.018);
      HB.fR.add(m);
      m.visible = false;
    }
    gun.rotation.x = Math.PI / 2;
    rifle.rotation.x = r4.rotation.x = Math.PI / 2 - 0.12;
    kh.rotation.x = 0.12; // forearm points down -y, so a gun at 90 degrees points along the arm
    const sh = (this.sheathM = sheath());
    sh.position.set(-0.12, 0.06, -0.112);
    sh.rotation.set(1.25, 0.9, 0);
    HB.hip.add(sh);
    const c = w.checkpoint;
    c.y ??= lerp(w.bridge.deck[0], w.bridge.deck[1], c.d / w.bridge.len);
    for (const s of [-3, 3]) {
      const m = makeCop();
      m.position.set(c.x - c.dx * 2.2 - c.dz * s, c.y, c.z - c.dz * 2.2 + c.dx * s);
      m.rotation.y = Math.atan2(-c.dx, -c.dz);
      posePerson(m, "idle", 0, 0);
      this.scene.add(m);
    }
    this.places = new Places(this, view.wardrobe);
    this.places.dress(this.places.wear);
    this.events = new Events(this);
    this.stalls = new Stalls(this);
    this.patrol = new TrafficPolice(this);
    this.today = new Today(this, view.today);
    this.rides = new Rides(this);
    this.close = new CloseCalls(this);
    this.fires = new Fires(this);
    this.papers = new Papers(this);
    this.flights = new Flights(this);
    this.park = new Park(this);
    this.talk = new Talk(this);
    this.phone = new Phone(this, view.phone);
    if (w.home) {
      this.home = new Home(this, view.garage);
      const s = this.home.start();
      Object.assign(P, { x: s.x, z: s.z, yaw: s.yaw, y: w.height(s.x, s.z) });
      this.camYaw = s.yaw + Math.PI;
    }
    this.spawnParked();
    this.populate(true);
  }

  dist(o) {
    return hyp(o.x - this.p.x, o.z - this.p.z);
  }
  vol(o) {
    audio.from(o);
    return clamp(1 - this.dist(o) / 110, 0, 1) ** 1.6;
  }

  pay(n, why) {
    this.p.money = Math.max(0, this.p.money + n);
    audio.play(n > 0 ? "coin" : "bad");
    this.ui.cash(n, why);
  }

  step(dt) {
    const I_ = this.input;
    if (this.p.talk || this.p.lens) {
      I_.fire = 0;
      if (this.p.talk) {
        I_.x = I_.y = 0;
        I_.keys.Space = I_.keys.ShiftLeft = 0;
      }
    }
    motion.dt = dt;
    this.t += dt;
    SIG.t = this.t;
    this.tick = (this.tick | 0) + 1;
    this.time = (this.time + dt / (this.day || 120)) % 24;
    lights.value = awake(this.time);
    this.weather?.step(dt);
    this.home?.step(dt);
    this.places.step(dt);
    if (this.tick % 3 === 0) this.rest();
    const p = this.p;
    if (this.places.room) {
      this.talk.step(dt);
      this.stepPlayer(dt);
      this.stepFx(dt);
      this.view.gfx.play(dt, this);
      audio.drive(null);
      audio.others([]);
      audio.siren(0);
      if (!(this.tick % 15))
        audio.world(
          {
            rain: this.weather?.rain || 0,
            night: night.value,
            river: 0,
            forest: 0,
            town: 0.4,
            speed: 0,
            indoor: 1,
            high: 0,
            hour: this.time,
          },
          dt * 15,
        );
      return;
    }
    if (this.input.fire && !this.papers.fire()) this.attack();
    this.events.step(dt);
    this.stalls.step(dt);
    this.fires.step(dt);
    this.papers.step(dt);
    this.flights.step(dt);
    this.palStep(dt);
    this.park.step(dt);
    this.wake.step(dt, p.veh?.wy !== undefined ? p.veh : null);
    for (const v of [...this.vehicles]) {
      v.hitT = Math.max(0, (v.hitT || 0) - dt);
      if (v === p.veh || this.dist(v) < 330 || v.path_) this.stepVehicle(v, dt);
      if (v.gone && this.dist(v) > 60) this.removeVehicle(v);
    }
    this.collide(dt);
    this.stepPlayer(dt);
    this.stepShots(dt);
    this.talk.step(dt);
    this.stepAnimals(dt);
    this.birds.step(dt, p, this.w, this.time);
    this.stepPeds(dt);
    this.stepPolice(dt);
    this.patrol.step(dt);
    this.today.step();
    this.rides.step(dt);
    this.close.step(dt);
    this.stepFx(dt);
    if (!(this.tick % 15)) this.populate();
    for (let i = this.drops.length; i--;) {
      const d = this.drops[i];
      d.t -= dt;
      d.m.rotation.y += dt * 2;
      const got = this.dist(d) < 1.8 && p.mode !== "dead";
      if (got) {
        if (d.k === "cash") this.pay(500 + ((R() * 2500) | 0));
        else if (d.k === "gun") {
          p.ammo += 18;
          p.weapon = 3;
          this.ui.toast("Pistol picked up: 18 rounds. Press 4.");
        }
      }
      if (got || d.t < 0) {
        this.scene.remove(d.m);
        this.drops.splice(i, 1);
      }
    }
    if (this.dist({ x: 985, z: 700 }) < 25 && p.mode === "foot") {
      if (p.darts < 12) {
        p.darts = 12;
        this.ui.toast("Darts refilled at Bharatpur Hospital.");
      }
      p.hp = Math.min(100, p.hp + 12 * dt);
    }
    const v = p.veh;
    this.sounds(dt, v);
    this.lights();
    this.view.gfx.play(dt, this);
  }
}

Object.assign(Game.prototype, Player, Fighting, Traffic, Police, Townspeople, Effects);

Object.assign(Game.prototype, Drive, Fauna, Boat, Camera, Pal, Guns);
