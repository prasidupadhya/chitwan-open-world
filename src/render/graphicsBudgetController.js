// One place decides how the world looks: the quality preset, how wet everything is, and the storm. Weather tells it what falls from the sky,
// the picture and the effects only ask it. It owns every texture, pass and mesh of these effects and gives all of them back when the preset changes.
import * as THREE from "three";
import { clamp, lerp } from "../world/world.js";
import { setLacquer, stripPaint } from "../vehicles/vehicleParts.js";
import { WheelSpray } from "../vehicles/wheelSpray.js";
import { Lightning } from "../world/lightning.js";
import { TeraiHorizon } from "../world/teraiHorizon.js";
import { dampU } from "./dampSurfaces.js";
import { dofU } from "./depthOfField.js";
import { EveningSky } from "./eveningSky.js";
import { Mirror, wetU } from "./filmLook.js";
import { gradeU, makeLut } from "./grading.js";
import { Rain } from "./particles.js";
import { LEVELS, PRESET_OF, QualityPreset, budgetOf } from "./qualityPresets.js";
import { useShaders } from "./shaderVariant.js";
import { night } from "./sharedUniforms.js";
import { shine } from "./shiny.js";
import { Windscreen } from "./windscreen.js";

export { QualityPreset };

/** The air of the valley: how much haze the evening and the rain add (share of light lost per metre). */
export const humidHaze = (dark, wetness, rain) =>
  0.8e-4 * wetness + 1.6e-4 * dark * (0.4 + 0.6 * wetness) + 1.5e-4 * rain;

export class GraphicsBudgetController {
  /** `deep`: see engine/device.js. */
  constructor(level, touch = false, deep = true) {
    this.touch = touch;
    this.deep = deep;
    this.owned = new Set();
    this.setLevel(level);
    this.cloud = 0;
    this.bolt = 0;
    this.dofOn = true;
    this.sky = null;
    this.mirror = null;
  }

  /** Another preset. What the old one owned must be gone (dispose) before the scene is built again with the new numbers. */
  setLevel(level) {
    if (this.owned.size) throw Error("dispose() first");
    this.level = level in LEVELS ? level : "medium";
    if (!this.deep && PRESET_OF[this.level] !== QualityPreset.Low) this.level = "low";
    // the game lowers some of q when the computer is too slow
    Object.assign(this, budgetOf(this.level, this.touch));
    useShaders({ share: this.q.lens || 1, clouds: !!this.q.pbr });
  }

  /** 0 dry to 1 soaked. The same number is in every shader. */
  get wetness() {
    return wetU.uWet.value;
  }
  set wetness(value) {
    wetU.uWet.value = clamp(value, 0, 1);
  }
  get rain() {
    return wetU.uRain.value;
  }
  set rain(value) {
    wetU.uRain.value = clamp(value, 0, 1);
  }
  /** 0 calm to 1 the middle of a thunderstorm. */
  get storm() {
    return this.rain * this.cloud;
  }

  own(thing) {
    this.owned.add(thing);
    return thing;
  }
  drop(thing) {
    if (this.owned.delete(thing)) thing.dispose();
  }

  /** A mesh, with its shape and its material. */
  ownMesh(mesh) {
    this.own({
      dispose() {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
      },
    });
    return mesh;
  }

  /** The parts that belong to the scene. */
  async attach(view) {
    this.view = view;
    this.sky = this.own(new EveningSky(view.renderer));
    Object.assign(view.skyU, this.sky.u);
    if (this.fx.grade) this.own(makeLut());
    this.lightning = this.own(new Lightning(view.bg));
    this.horizon = this.own(new TeraiHorizon(view, this.fx));
    this.streaks = this.own(new Rain(view.scene, this.fx.rain));
    this.windscreen = this.own(new Windscreen(this.fx.glass));
    this.spray = this.own(new WheelSpray(this, view.scene));
    this.own({ dispose: stripPaint });
    setLacquer(this.fx.coat, 0);
    if (this.deep) await this.sky.load();
  }

  /** What the weather is doing. A flash only counts half when you asked for calm pictures. */
  weather({ wet, rain, cloud, flash }, hold) {
    if (!hold) {
      this.wetness = wet;
      this.rain = rain;
    }
    this.cloud = cloud;
    this.bolt = Math.min(flash / 0.22, this.view.reducedMotion ? 0.25 : 1);
  }

  strike(kilometres) {
    if (!this.view.indoor) this.lightning.strike(this.view.cam.position, kilometres * 1000);
  }

  /** One step of the game: everything that falls, flies and wipes. */
  play(dt, g) {
    const { view } = this,
      inside = !!g.places.room;
    this.spray.step(dt, g);
    const colour = (this.colour ||= new THREE.Color())
      .copy(view.skyU.hor.value)
      .multiplyScalar(1.5)
      .addScalar(0.09 * night.value); // lamps make the streaks visible at night
    this.streaks.step(dt, inside ? 0 : this.rain, view.cam.position, colour, g.head);
    this.windscreen.step(dt, this, g.p.veh, inside ? null : g.seat);
    this.focus(dt, g);
  }

  /** `shown`: metres to what a menu shows. */
  focus(dt, g, shown) {
    const u = dofU.uDof.value,
      p = g.p,
      aim = p.aim > 0 && p.weapon > 1,
      close = p.talk || p.pose || (g.viewN === 3 && (p.veh || p.mount)),
      want = !this.dofOn || g.seat || aim || (g.viewN === 2 && !close) ? 0 : close ? 1 : p.veh || p.mount ? 0.5 : 0.28,
      k = 1 - Math.exp(-dt * 5),
      o = p.veh?.m.position || p.mesh.position;
    u.x = lerp(u.x, shown || clamp(this.view.cam.position.distanceTo(o), 1.2, 60), k);
    u.y = lerp(u.y, (shown && this.dofOn ? 0.8 : want) * this.fx.dof, k);
    if (u.y < 0.01 && !want) u.y = 0;
  }

  /** Once for each picture, before the sky and the haze are used. */
  step(x, z) {
    const { view } = this,
      { wetness, rain, storm } = this,
      dark = night.value;
    dampU.uDamp.value = view.indoor ? 0 : wetness;
    view.scene.fog.near = (view.clearAir ?? view.scene.fog.near) + humidHaze(dark, wetness, rain);
    gradeU.uLut.value = view.indoor ? 0 : this.fx.grade * dark * lerp(0.55, 1, wetness);
    setLacquer(this.fx.coat, wetness);
    this.lightning.step(this.bolt);
    this.horizon.step(x, z, storm);
  }

  /** Puddles and rivers, for a real mirror. Low has none: there puddles show the colours of the sky. */
  reflect(y) {
    const wanted = this.fx.planar && !this.view.indoor && (this.wetness > 0.12 || this.view.mirW != null);
    if (!wanted) return void (wetU.uMirY.value.y = 0);
    this.mirror ||= this.own(new Mirror(this.view, this.fx.planar));
    this.mirror.step(y);
  }

  /** Too slow: the mirror goes, and puddles show the sky again. */
  noMirror() {
    this.fx = { ...this.fx, planar: null };
    if (this.mirror) this.drop(this.mirror);
    this.mirror = null;
  }

  dispose() {
    for (const thing of this.owned) thing.dispose();
    this.owned.clear();
    this.mirror = this.sky = this.colour = null;
    shine(null);
    gradeU.uLut.value = 0;
    gradeU.tLut.value = null;
  }
}
