// What tells you that this is the Terai: ragged sal crowns and tall grass against the haze, and the warm glow of Sauraha and the roadside dhabas in the distance.
import * as THREE from "three";
import { HAZE } from "../render/fog.js";
import { night, power } from "../render/sharedUniforms.js";
import { TAU, hyp, rngOf } from "./world.js";

const REACH = 2350; // metres: up to here the near world is drawn
const FROM = 420;
const CELLS_A_STEP = 60;
// name of the sign, x, z, width of the glow in metres
const LIGHTS = [
  ["SAURAHA", 6477, 12404, 460],
  ["", 8297, 7373, 380], // Tandi
  ["", -470, -960, 420], // Narayanghat
  ["", 445, 770, 420], // Bharatpur
  ["ढाबा", -350, -1235, 90],
  ["ढाबा", 240, 90, 90],
  ["ढाबा", 1010, 720, 90],
  ["ढाबा", 830, 1920, 90],
  ["ढाबा", 3900, 4300, 90],
  ["ढाबा", 6420, 11900, 90],
  ["ढाबा", 8200, 7300, 90],
];

/** Which outline stands on a kind of ground (CLS in world.js): 0 trees, 1 tall grass, -1 nothing. */
export const outlineOn = (kind) => (kind === 1 || kind === 2 ? 0 : kind === 3 || kind === 8 ? 1 : -1);

const picture = (w, h, draw) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"));
  return new THREE.CanvasTexture(c);
};

// above: a row of sal trees, tall and narrow with a few dead tops. below: elephant grass with its plumes
const outlines = () =>
  picture(512, 256, (g) => {
    const r = rngOf(77);
    g.fillStyle = "#fff";
    for (let i = 0; i < 26; i++) {
      const x = 24 + r() * 464,
        top = 14 + r() * 44,
        w = 11 + r() * 13;
      g.fillRect(x - 1.5, top + 6, 3, 124 - top);
      for (let k = 0; k < 26; k++) {
        const q = r();
        g.beginPath();
        g.ellipse(x + (r() - 0.5) * w * (1.1 + q), top + q * 62, 3 + r() * 6, 3 + r() * 4, r() * 3, 0, TAU);
        g.fill();
      }
    }
    for (let i = 0; i < 90; i++) g.fillRect(8 + r() * 490, 74 + r() * 22, 4 + r() * 12, 60); // undergrowth
    g.clearRect(0, 128, 512, 128);
    g.strokeStyle = "#fff";
    for (let i = 0; i < 620; i++) {
      const x = 14 + r() * 484,
        h = 46 + r() * 62,
        bend = (r() - 0.35) * 22;
      g.lineWidth = 0.9 + r() * 1.3;
      g.beginPath();
      g.moveTo(x, 256);
      g.quadraticCurveTo(x, 256 - h * 0.6, x + bend, 256 - h);
      g.stroke();
      if (i % 3) continue;
      g.beginPath();
      g.ellipse(x + bend, 256 - h, 1.6, 6 + r() * 4, bend * 0.03, 0, TAU);
      g.fill();
    }
  });

// four strips: a soft glow, "SAURAHA", "ढाबा", nothing
const signs = () =>
  picture(256, 256, (g) => {
    const glow = g.createRadialGradient(128, 64, 0, 128, 64, 62);
    for (let i = 0; i <= 8; i++) glow.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 2.4 * 0.8})`);
    g.setTransform(2, 0, 0, 1, -128, 0);
    g.fillStyle = glow;
    g.fillRect(0, 0, 256, 128);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#fff";
    g.font = "700 44px Mukta,sans-serif";
    g.fillText("SAURAHA", 128, 162, 230);
    g.fillText("ढाबा", 128, 226, 230);
  });

const quad = (names, count) => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  for (const name of names)
    g.setAttribute(
      name,
      new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage),
    );
  g.instanceCount = 0;
  return g;
};

export class TeraiHorizon {
  constructor(view, { crowns }) {
    this.view = view;
    this.gap = crowns;
    this.side = Math.ceil(REACH / crowns);
    this.max = 420;
    this.x = this.z = 1e9;
    this.cell = -1;
    const { skyU } = view;
    this.outlineT = outlines();
    this.signT = signs();
    this.trees = new THREE.Mesh(
      quad(["aP", "aQ"], this.max),
      new THREE.ShaderMaterial({
        fog: false,
        side: THREE.DoubleSide,
        uniforms: {
          tO: { value: this.outlineT },
          hor: skyU.hor,
          top: skyU.top,
          sunC: skyU.sunC,
          fogK: skyU.fogK,
          uNight: night,
        },
        // aP: place and width, aQ: height, trees or grass, seed
        vertexShader: `attribute vec4 aP,aQ; varying vec2 vUv; varying float vD,vY,vS,vK;
void main(){ vec3 o=(modelMatrix*vec4(aP.xyz,1.)).xyz; vec2 d=normalize(cameraPosition.xz-o.xz); vUv=vec2(aQ.z>.5?position.x+.5:.5-position.x,(position.y+(aQ.y>.5?0.:1.))*.5); vS=aQ.z; vK=aQ.y;
  float far=distance(cameraPosition,o),grow=smoothstep(${FROM}.,${FROM + 120}.,far)*smoothstep(${REACH}.,${REACH - 200}.,far); vec3 p=o+vec3(d.y,0.,-d.x)*position.x*aP.w; p.y+=position.y*aQ.x*grow-1.; vD=distance(cameraPosition,p); vY=p.y; gl_Position=grow>0.?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.); }`,
        fragmentShader: `uniform sampler2D tO; uniform vec3 hor,top,sunC; uniform vec2 fogK; uniform float uNight; varying vec2 vUv; varying float vD,vY,vS,vK; ${HAZE}
void main(){ if(texture2D(tO,vUv).a<.42) discard; float up=fract(vUv.y*2.); vec3 c=mix(vec3(.075,.1,.045),vec3(.19,.165,.085),vK)*(.65+.6*vS)*(.55+.75*up); c*=mix(hor*.9+sunC*.35,hor*.7,uNight); c=hazeOf(c,hor,fogK.x,fogK.y,vD,vY,cameraPosition.y); gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
      }),
    );
    this.glow = new THREE.Mesh(
      quad(["aP", "aQ"], LIGHTS.length * 2),
      new THREE.ShaderMaterial({
        fog: false,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { tS: { value: this.signT }, fogK: skyU.fogK, uK: { value: 0 } },
        // aP: place and width, aQ: height, strip of the picture, seed. Beyond 3400 m the light is drawn nearer and smaller, so that it stays in the near world
        vertexShader: `attribute vec4 aP,aQ; uniform vec2 fogK; varying vec2 vUv; varying float vA,vG;
void main(){ vec3 o=(modelMatrix*vec4(aP.xyz,1.)).xyz,e=o-cameraPosition; float far=length(e),k=min(1.,3400./far); o=cameraPosition+e*k; vec2 d=normalize(e.xz); bool sign=aQ.y>.5; 
  vUv=vec2(position.x+.5,sign?(2.-aQ.y+position.y)*.25:.5+position.y*.5); vec3 p=o+vec3(-d.y,0.,d.x)*position.x*aP.w*k; p.y+=(position.y-(sign?0.:.42))*aQ.x*k; vG=sign?1.:0.;
  vA=(sign?smoothstep(60.,130.,far)*smoothstep(1900.,900.,far)*1.6:smoothstep(aP.w*.9,aP.w*2.6,far)*.17)*exp(-far*fogK.x*.22); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
        fragmentShader: `uniform sampler2D tS; uniform float uK; varying vec2 vUv; varying float vA,vG; void main(){ float a=texture2D(tS,vUv).a*vA*uK; if(a<.002) discard; gl_FragColor=vec4(mix(vec3(1.,.5,.17),vec3(.62,.3,.09),vG)*a,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
      }),
    );
    for (const m of [this.trees, this.glow]) {
      m.frustumCulled = false;
      view.scene.add(m);
    }
    this.trees.renderOrder = -2;
    this.glow.renderOrder = 4;
    this.lights();
  }

  lights() {
    const { w } = this.view,
      { aP, aQ } = this.glow.geometry.attributes,
      [, X, Z] = LIGHTS[0];
    this.glow.position.set(X, 0, Z);
    this.glow.updateMatrixWorld();
    let n = 0;
    for (const [name, x, z, wide] of LIGHTS) {
      const y = w.farH(x, z);
      aP.setXYZW(n, x - X, y + 3, z - Z, wide);
      aQ.setXYZW(n++, wide * (wide < 100 ? 0.5 : 0.3), 0, 0, 0);
      if (!name) continue;
      aP.setXYZW(n, x - X, y + 7.5, z - Z, name === "ढाबा" ? 5 : 18);
      aQ.setXYZW(n++, name === "ढाबा" ? 2.2 : 5.4, name === "ढाबा" ? 2 : 1, 0, 0);
    }
    this.glow.geometry.instanceCount = n;
  }

  step(x, z, storm) {
    const lit = night.value * power.value;
    this.glow.visible = lit > 0.03 && !this.view.indoor;
    this.glow.material.uniforms.uK.value = lit * (1 + 0.7 * storm); // wet air shines more
    if (this.cell < 0 && hyp(x - this.x, z - this.z) > this.gap * 1.2) {
      this.x = x;
      this.z = z;
      this.cell = this.count = 0;
      this.next = this.next ? this.next.fill(0) : new Float32Array(this.max * 8);
    }
    if (this.cell >= 0) this.plant();
  }

  // a few squares of the map in each picture, then all outlines change at once
  plant() {
    const { side, gap, next, max } = this,
      { w } = this.view,
      line = side * 2 + 1,
      i0 = Math.round(this.x / gap),
      j0 = Math.round(this.z / gap),
      X = i0 * gap,
      Z = j0 * gap;
    for (let n = 0; n < CELLS_A_STEP && this.cell < line * line; n++, this.cell++) {
      const i = i0 + (this.cell % line) - side,
        j = j0 + ((this.cell / line) | 0) - side,
        h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453,
        a = h - Math.floor(h),
        b = (a * 57.31) % 1,
        x = (i + a * 0.8) * gap,
        z = (j + b * 0.8) * gap,
        d = hyp(x - this.x, z - this.z);
      if (this.count >= max || d < FROM - gap || d > REACH) continue;
      const kind = outlineOn(w.cls(x, z));
      if (kind < 0 || (kind && d > 1300) || w.buildingAt(x, z)) continue;
      const tall = kind ? 4.5 + 2.5 * a : 21 + 9 * a;
      next.set([x - X, w.height(x, z), z - Z, kind ? 46 + 30 * b : 90 + 60 * b, tall, kind, b, 0], this.count++ * 8);
    }
    if (this.cell < line * line) return;
    this.cell = -1;
    const { aP, aQ } = this.trees.geometry.attributes;
    for (let k = 0; k < this.count; k++) {
      for (let c = 0; c < 4; c++) {
        aP.array[k * 4 + c] = next[k * 8 + c];
        aQ.array[k * 4 + c] = next[k * 8 + 4 + c];
      }
    }
    aP.needsUpdate = aQ.needsUpdate = true;
    this.trees.geometry.instanceCount = this.count;
    this.trees.position.set(X, 0, Z);
    this.trees.updateMatrixWorld();
  }

  dispose() {
    for (const m of [this.trees, this.glow]) {
      m.removeFromParent();
      m.geometry.dispose();
      m.material.dispose();
    }
    this.outlineT.dispose();
    this.signT.dispose();
  }
}
