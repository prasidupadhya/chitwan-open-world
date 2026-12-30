// Two real skies (HDRI, Poly Haven, CC0): a clear dusk and a storm. They lie over the computed sky and light everything.
// Each is filtered once for every roughness (PMREM). The light of the moment is a mix of them and of the computed sky.
import * as THREE from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { FILE } from "../engine/assets.js";
import { clamp } from "../world/world.js";

const FILES = ["textures/evening-dusk.hdr", "textures/evening-storm.hdr"];
const SUN_IN_PICTURE = (0.6005859 - 0.5) * Math.PI * 2; // where scripts/textures/evening-skies.js found the sun of the dusk
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const light = (c) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;

/** How much of each sky there is: `height` of the sun (its y, 0 on the horizon), clouds and rain from 0 to 1. */
export function skyMix(height, cloud, rain) {
  const storm = smooth(0.45, 1, cloud) * (0.35 + 0.35 * rain);
  const dusk = smooth(-0.22, -0.02, height) * (1 - smooth(0.08, 0.3, height)) * 0.8 * (1 - smooth(0.3, 0.9, cloud));
  return { dusk, storm };
}

// the six sides of a cube: from a place on the side (s, t) to a direction, in the order of the graphics card
const SIDES = [
  [1, 0, 0, 0, 0, -1, 0, -1, 0],
  [-1, 0, 0, 0, 0, 1, 0, -1, 0],
  [0, 1, 0, 1, 0, 0, 0, 0, 1],
  [0, -1, 0, 1, 0, 0, 0, 0, -1],
  [0, 0, 1, 1, 0, 0, 0, -1, 0],
  [0, 0, -1, -1, 0, 0, 0, -1, 0],
].map((side) => new THREE.Matrix3().fromArray(side)); // columns: outwards, along s, along t

export const HDRI = `uniform sampler2D tDusk,tStorm; uniform vec4 uHdr;
vec3 hdri(sampler2D s,vec3 v,float turn){ return min(textureLod(s,vec2(atan(v.z,v.x)/6.2831853+.5+turn,asin(clamp(v.y,.012,1.))/3.1415927+.5),0.).rgb,vec3(4.)); }`;

export class EveningSky {
  constructor(renderer) {
    this.R = renderer;
    this.u = {
      tDusk: { value: null },
      tStorm: { value: null },
      uHdr: { value: new THREE.Vector4() }, // dusk, storm, brightness, turn towards the real sun (share of a circle)
    };
    this.maps = [];
    this.cubes = [];
    this.mix = null;
    this.key = "";
    this.next = null;
    this.quad = new FullScreenQuad(
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        uniforms: {
          tA: { value: null },
          tB: { value: null },
          tC: { value: null },
          uK: { value: new THREE.Vector4() },
          uLod: { value: 0 },
          uSide: { value: new THREE.Matrix3() },
        },
        vertexShader: "varying vec2 at; void main(){ at=uv*2.-1.; gl_Position=vec4(position.xy,0.,1.); }",
        fragmentShader: `varying vec2 at; uniform samplerCube tA,tB,tC; uniform vec4 uK; uniform float uLod; uniform mat3 uSide;
void main(){ vec3 d=uSide*vec3(1.,at),c=vec3(0.); float s=sin(uK.w),k=cos(uK.w); vec3 r=vec3(d.x*k-d.z*s,d.y,d.x*s+d.z*k);
  if(uK.x>0.) c+=uK.x*textureLod(tA,d,uLod).rgb; if(uK.y>0.) c+=uK.y*textureLod(tB,r,uLod).rgb; if(uK.z>0.) c+=uK.z*textureLod(tC,d,uLod).rgb; gl_FragColor=vec4(c,1.); }`,
      }),
    );
  }

  /** Without the pictures (no network) the computed sky stays as it is. */
  async load() {
    try {
      this.maps = await Promise.all(
        FILES.map(async (file) => {
          const answer = await fetch(FILE(file));
          if (!answer.ok) throw Error(file);
          const { data, width, height } = new HDRLoader().parse(await answer.arrayBuffer());
          const map = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
          map.mapping = THREE.EquirectangularReflectionMapping;
          map.minFilter = map.magFilter = THREE.LinearFilter;
          map.wrapS = THREE.RepeatWrapping;
          map.flipY = true;
          map.needsUpdate = true;
          return map;
        }),
      );
    } catch {
      return;
    }
    [this.u.tDusk.value, this.u.tStorm.value] = this.maps;
  }

  /** Filters both pictures. Seconds of work without a graphics card, so not before a picture is needed. */
  filter() {
    if (this.mix || !this.maps.length) return;
    const pmrem = new THREE.PMREMGenerator(this.R);
    this.cubes = this.maps.map((map) => pmrem.fromEquirectangular(map));
    this.mix = pmrem.fromEquirectangular(this.maps[1]);
    pmrem.dispose();
  }

  /**
   * Sets the skies for this moment and mixes the light again if it has changed enough to be seen.
   * `dome` is the filtered light of the computed sky; Low has none and gets the storm picture in its place, which is plain grey.
   */
  step({ sunDir, hor, top }, dome, cloud, rain, still) {
    if (!this.maps.length) return dome;
    const lit = this.mix?.texture ?? dome;
    const { dusk, storm } = skyMix(sunDir.value.y, cloud, rain);
    const turn = SUN_IN_PICTURE - Math.atan2(sunDir.value.z, sunDir.value.x);
    const bright = (light(hor.value) + light(top.value)) / 2;
    if (still) return lit; // a flash of lightning is no reason to filter the sky again
    this.u.uHdr.value.set(dusk, storm, bright, turn / (Math.PI * 2));
    const key = [dusk * 24, dome ? storm * 24 : 24, Math.log2(bright + 1e-3) * 8, turn * 12].map(Math.round).join();
    if (key === this.key && dome === this.dome) return lit;
    this.key = key;
    this.dome = dome;
    const rest = dome ? storm : 1 - dusk;
    this.next = [dome, dome ? 1 - Math.min(1, dusk + rest) : 0, dusk * bright, rest * bright, turn];
    return lit;
  }

  /** Mixes the light if step() has asked for it. Only when a picture is drawn: time also passes without one. */
  draw() {
    this.filter();
    if (this.next) this.blend(...this.next);
    this.next = null;
  }

  blend(dome, a, b, c, turn) {
    const { R, mix, quad } = this;
    const u = quad.material.uniforms;
    u.tA.value = dome || this.cubes[1].texture;
    u.tB.value = this.cubes[0].texture;
    u.tC.value = this.cubes[1].texture;
    u.uK.value.set(a, b, c, turn);
    const target = R.getRenderTarget();
    const clear = R.autoClear;
    R.autoClear = false;
    const levels = mix.texture.mipmaps.length;
    for (let lod = 0; lod < levels; lod++) {
      mix.viewport.set(0, 0, mix.width >> lod, mix.width >> lod);
      u.uLod.value = lod;
      for (let side = 0; side < 6; side++) {
        u.uSide.value.copy(SIDES[side]);
        R.setRenderTarget(mix, side, lod);
        quad.render(R);
      }
    }
    mix.viewport.set(0, 0, mix.width, mix.width);
    R.setRenderTarget(target);
    R.autoClear = clear;
  }

  dispose() {
    for (const thing of [...this.maps, ...this.cubes, this.mix, this.quad.material, this.quad]) thing?.dispose();
    this.maps = [];
    this.cubes = [];
    this.next = null;
    this.mix = this.u.tDusk.value = this.u.tStorm.value = null;
    this.u.uHdr.value.set(0, 0, 0, 0);
  }
}
