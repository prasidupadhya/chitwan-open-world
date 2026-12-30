// Rain on glass: drops that gather and run, and wipers that clear them. On the windows of every car, and on the windscreen in front of you.
import * as THREE from "three";
import { NOISE, wetU } from "./filmLook.js";
import { clamp } from "../world/world.js";

const SWEEP = 1.1; // seconds for the blade to go up and come back

/** Seconds from one wipe to the next. 0: the wipers are off. */
export const wiperPause = (rain) => (rain < 0.04 ? 0 : 3.6 - 2.45 * clamp(rain / 0.7, 0, 1));

/** Where the blade is, 0 (resting) to 1 (fully up), `phase` seconds after it started. */
export const bladeAt = (phase) => (phase < SWEEP ? 0.5 - 0.5 * Math.cos((phase / SWEEP) * Math.PI * 2) : 0);

export const glassU = {
  uGlass: { value: new THREE.Vector4(0, 0, 1, 0) }, // how wet the glass is, rain, seconds between two wipes, wipers on or off
  uWipe: { value: 0 }, // seconds since the blade started
  uSeen: { value: null }, // the last picture, for the small upside-down view inside a drop
  uSeenOn: { value: 0 },
  uTurned: { value: new THREE.Vector2(1, 1) }, // size of the picture that is being drawn
  uClk: wetU.uClk,
  uSkT: wetU.uSkT,
  uSkH: wetU.uSkH,
};

// p in metres on the glass, for a windscreen from -.72 to .72 and from 0 to .62
const GLASS = (
  layers,
) => `uniform vec4 uGlass; uniform float uWipe,uSeenOn; uniform sampler2D uSeen; uniform vec2 uTurned;
float blade=0.;
float wipedBy(vec2 p,vec2 o){ vec2 d=p-o; float r=length(d),a=atan(d.y,d.x),th=(a-.1)/2.3; if(r<.09||r>.66||th<0.||th>1.) return 99.;
  float s1=${SWEEP.toFixed(2)}*acos(1.-2.*th)/6.2831853,s2=${SWEEP.toFixed(2)}-s1,P=uGlass.z,e=min(uWipe>=s1?uWipe-s1:uWipe-s1+P,uWipe>=s2?uWipe-s2:uWipe-s2+P),now=uWipe<${SWEEP.toFixed(2)}?.5-.5*cos(6.2831853*uWipe/${SWEEP.toFixed(2)}):0.;
  blade=max(blade,1.-smoothstep(.007,.013,abs(th-now)*2.3*r)); return e; }
float wiped(vec2 p){ return min(wipedBy(p,vec2(-.5,-.05)),wipedBy(p,vec2(.12,-.05)))+(1.-uGlass.w)*99.; }
vec3 bead(vec2 p,float n,float age,float seed){ vec2 g=p*n,i=floor(g); float a=wh(i+seed),b=wh(i*1.7+seed+3.1),R=.12+.3*a*a; vec2 d=(fract(g)-.5-(vec2(b,wh(i+seed+9.))-.5)*(1.-2.*R)*.9)/R; float l=length(d),on=step(b,uGlass.x*.85)*smoothstep(a*3.2,a*3.2+.12,age*(.4+uGlass.y)); return l<1.?vec3(d,on*smoothstep(1.,.8,l)):vec3(0.); }
vec3 runs(vec2 p,float age){ float i=floor(p.x*13.),h=wh(vec2(i,4.)); vec2 g=vec2(fract(p.x*13.)-.5+.22*sin(p.y*9.+h*20.),fract(p.y*1.1+uClk*(.12+.3*h)+h*7.)); float w=.16*smoothstep(1.,.0,g.y)*step(h,uGlass.y*.7),l=abs(g.x)/max(w,.001); return l<1.?vec3(g.x/max(w,.001),0.,step(.6,age)*(1.-l*l)*smoothstep(0.,.05,g.y)):vec3(0.); }
// xy: the way the water is tilted, z: how much of the glass it covers
vec3 rainOn(vec2 p,float age){ vec3 b=bead(p,26.,age,1.); ${layers > 1 ? "vec3 c=bead(p,58.,age,17.),r=runs(p,age); if(c.z>b.z) b=c; if(r.z>b.z) b=r;" : ""} return b; }
vec3 through(vec3 b){ if(uSeenOn>.5) return textureLod(uSeen,clamp(gl_FragCoord.xy/uTurned-b.xy*.16,.01,.99),1.).rgb*1.1; float up=clamp(.5-b.y*.5,0.,1.); return mix(uSkH*.55,mix(uSkH,uSkT,.4)*1.25,up); }`;

/** Rain on the side windows and the windscreen of a car, seen from outside. Needs the attribute aW: place on the windscreen, or x < -5. */
/** Rain on the windows of vehicles. `material.userData.layers`: layers of drops, it can change with the graphics setting. */
export function rainyWindows(material) {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey;
  material.onBeforeCompile = (s, r) => {
    before.call(material, s, r);
    Object.assign(s.uniforms, glassU);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aW; varying vec2 vW; varying vec3 vG;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvW=aW; vG=position;");
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec2 vW; varying vec3 vG; uniform float uClk; uniform vec3 uSkT,uSkH; ${NOISE}${GLASS(material.userData.layers)}`,
      )
      .replace(
        "#include <opaque_fragment>",
        "#include <opaque_fragment>\nif(uGlass.x>.02){ bool front=vW.x>-5.; vec2 p=front?vW*vec2(.72,.62):vG.zy; vec3 b=rainOn(p,front?wiped(p):99.); float far=1.-smoothstep(6.,16.,length(vViewPosition)); vec3 c=through(b)+.5*uSkH*smoothstep(.55,.9,dot(b.xy,vec2(-.4,.8))); gl_FragColor.rgb=mix(gl_FragColor.rgb,c,b.z*far*.7); gl_FragColor.a=max(gl_FragColor.a,b.z*far*.7); if(front) gl_FragColor=mix(gl_FragColor,vec4(.004,.004,.004,1.),blade*far); }",
      );
  };
  material.customProgramCacheKey = () => `${key.call(material)}rain${material.userData.layers}`;
  return material;
}

const ROOFED = new Set(["hatch", "sedan", "suv", "ev", "police", "micro", "bus", "truck"]);

export class Windscreen {
  constructor(layers) {
    this.phase = 0;
    this.m = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 1.25),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.SrcAlphaFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.OneFactor, // more than 1 in alpha: never smeared over time (see particles.js)
        blendDstAlpha: THREE.OneFactor,
        uniforms: glassU,
        vertexShader:
          "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: `varying vec2 vUv; uniform float uClk; uniform vec3 uSkT,uSkH; ${NOISE}${GLASS(layers)}
void main(){ vec2 p=vec2(.78-vUv.x*1.56,vUv.y*.78); float age=wiped(p); vec3 b=rainOn(p,age); float film=uGlass.x*(.04+.1*smoothstep(.0,3.,age))*(.6+.4*wn(p*30.)); vec3 c=through(b)+.6*uSkH*smoothstep(.5,.9,dot(b.xy,vec2(-.4,.8))); float a=max(b.z*.82,film); c=mix(uSkH*.6,c,step(film,b.z*.82)); a=max(a,blade); c=mix(c,vec3(.004),blade); if(a<.004) discard; gl_FragColor=vec4(c,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
      }),
    );
    this.m.frustumCulled = false;
    this.m.renderOrder = 8;
    this.m.visible = false;
    this.m.onBeforeRender = (R) => {
      const target = R.getRenderTarget();
      if (target) glassU.uTurned.value.set(target.width, target.height);
      else R.getDrawingBufferSize(glassU.uTurned.value);
    };
  }

  /** `seat`: where the eye is in the vehicle, when you look from the inside. */
  step(dt, { rain, wetness }, v, seat) {
    const pause = wiperPause(rain);
    // the blade always finishes its way back before it stops
    if (pause || this.phase < SWEEP) this.phase += dt;
    if (pause && this.phase >= pause) this.phase %= pause;
    glassU.uGlass.value.set(
      clamp(rain * 1.5 + (wetness - 0.55) * 0.6, 0, 1),
      rain,
      Math.max(pause, SWEEP),
      pause ? 1 : 0,
    );
    glassU.uWipe.value = this.phase;
    const { m } = this;
    m.visible = !!seat && !!v && ROOFED.has(v.k) && glassU.uGlass.value.x > 0.02;
    if (!m.visible) return void (m.parent && m.removeFromParent());
    if (m.parent !== v.m) v.m.add(m);
    m.position.set(0, seat.y - 0.02, seat.z + 0.72);
    m.rotation.set(-0.42, 0, 0);
  }

  dispose() {
    this.m.removeFromParent();
    this.m.geometry.dispose();
    this.m.material.dispose();
    glassU.uSeen.value = null;
    glassU.uSeenOn.value = 0;
  }
}
