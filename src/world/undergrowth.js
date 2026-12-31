// What grows and lies between the trees: grass, bushes and stones. Every tuft works out its own place, size and kind on the graphics
// card, so nothing is counted out while you move.

import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { clock } from "../render/sharedUniforms.js";
import { TER } from "./terrain.js";
import { Plant, cutouts } from "./trees.js";
import { rngOf } from "./world.js";

const V = THREE.Vector3;
const HEAD = `#include <common>
attribute vec4 iA; uniform float t; uniform vec2 uC,uCam; uniform vec3 uO,uAn[6]; uniform int uLay[9]; uniform vec4 uPush,uP; uniform sampler2D tP; varying vec3 vT; varying float vUy; ${TER}`;
// The place of this tuft (wrel) in a square of R metres that goes with you, and c, the kind of ground there (CLS in world.js).
const PLACE = (
  R,
) => `const float R=${R.toFixed(1)}; vec2 b=iA.xy*R, wrel=b+R*floor((uC-b)/R+.5); vec2 off=wrel-uC; float dc=length(off); vec2 lp=uO.xy+off; ivec2 ri=ivec2(floor(lp/8192.)); int L=uLay[(ri.y+1)*3+ri.x+1]; vec2 q=lp-vec2(ri)*8192.; float S=0.,H=0.,hy=0.; vT=vec3(1.); float cell=0.; vec3 objectNormal=normal;
if(L>=0&&dc<R*.5){ vec2 j=(vec2(vno(q*.11),vno(q*.11+40.))-.5)*20.+(vec2(vno(q*.9),vno(q*.9+7.))-.5)*4.; float c=floor(kAt(ivec2((q+j)/16.+.5),L)/10.); vec3 sat=textureLod(tC,vec3(q/8192.,float(L)),1.).rgb; float n=vno(q*.21),e=iA.z;`;
// Nothing on roads, floors and canals; low where the camera looks through and where an animal stands.
const CLEAR = `vec2 pu=(wrel-uP.xy)/uP.z; if(max(abs(pu.x),abs(pu.y))<.5){ vec4 pw=textureLod(tP,pu+.5,0.); if(pw.g>.34||pw.r>.1) H=0.; } H*=fd; float tall=H; { vec2 pa=wrel-uCam.xy,ba=uPush.xy-uCam.xy; float hh=clamp(dot(pa,ba)/max(dot(ba,ba),.01),0.,1.),sd=length(pa-ba*hh); H*=mix(.16,1.,smoothstep(.9,2.6,sd)); } for(int i=0;i<6;i++){ float ad=distance(wrel,uAn[i].xy); H*=mix(.12,1.,smoothstep(uAn[i].z*.75,uAn[i].z*1.35,ad)); } S*=mix(.4,1.,H/max(tall,.01)); if(H>.02) hy=hTri(q,L); }`;
const TURN = "float an=iA.w*6.283,ca=cos(an),sa=sin(an); mat2 turn=mat2(ca,-sa,sa,ca);";
const PUT =
  "vec3 transformed=H<=.02?vec3(0.,-9999.,0.):vec3(wrel.x-modelMatrix[3].x+xz.x,hy-modelMatrix[3].y-.05+up,wrel.y-modelMatrix[3].z+xz.y);";
const ONE_SIDE = "vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal; float faceDirection=1.;";
const SHINE_THROUGH = `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{ float back=pow(max(dot(-normalize(vViewPosition),directionalLights[0].direction),0.),3.); reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*back*.35*uy; }
#endif`;

/** Two crossed cards, one metre tall. */
function tuft() {
  const p = [],
    u = [],
    ix = [];
  for (const [x, z] of [
    [0.5, 0],
    [0, 0.5],
  ]) {
    const b = p.length / 3;
    p.push(-x, 0, -z, x, 0, z, x, 0.5, z, -x, 0.5, -z, x, 1, z, -x, 1, -z);
    u.push(0, 0, 1, 0, 1, 0.5, 0, 0.5, 1, 1, 0, 1);
    ix.push(b, b + 1, b + 2, b, b + 2, b + 3, b + 3, b + 2, b + 4, b + 3, b + 4, b + 5);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(
      p.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2));
  g.setIndex(ix);
  return g;
}
/** A bush, one metre tall: boughs round a dome, dark underneath. */
function bush() {
  const P = new Plant(),
    r = rngOf(61);
  for (let i = 0; i < 18; i++) {
    const a = i * 2.399,
      h = (i + 0.5) / 18,
      out = Math.sqrt(1 - h * h * 0.9) * (0.36 + r() * 0.2),
      p = new V(Math.cos(a) * out, 0.14 + h * 0.62, Math.sin(a) * out),
      n = new V(p.x, p.y, p.z).normalize(),
      face = new V(r() - 0.5, r() - 0.5, r() - 0.5).addScaledVector(n, 0.7).normalize(),
      x = new V().crossVectors(face, new V(r() - 0.5, 1, r() - 0.5)).normalize(),
      s = 0.36 + r() * 0.12;
    P.card(p, x, new V().crossVectors(face, x), s, s, 0, 0.3 + 0.42 * h + r() * 0.22, n);
  }
  return P.geo();
}
/** A stone that a river has rounded, one metre across. */
function stone() {
  const g = new THREE.IcosahedronGeometry(0.5, 2);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  const m = mergeVertices(g),
    p = m.attributes.position,
    v = new V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const d = 1 + 0.16 * Math.sin(v.x * 7 + 1) * Math.sin(v.z * 6 + v.y * 5) + 0.1 * Math.sin(v.y * 11 + v.x * 4);
    p.setXYZ(i, v.x * d, v.y * d * 0.62, v.z * d * 0.82);
  }
  m.computeVertexNormals();
  return m;
}

/** Makes it all and returns the meshes and the uniforms that have to follow the player: { uniforms, meshes, leaves }. */
export function undergrowth({ view, Q, atlas }) {
  const T = view.terrain.u,
    uniforms = {
      t: clock,
      uC: { value: new THREE.Vector2() },
      uO: { value: new THREE.Vector3() },
      uLay: { value: new Int32Array(9) },
      uPush: { value: new THREE.Vector4(0, 0, 0, 1) },
      uCam: { value: new THREE.Vector2(1e6, 1e6) },
      uAn: { value: Array.from({ length: 6 }, () => new THREE.Vector3(1e7, 0, 1)) },
    };
  const Material = Q.pbr ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial,
    cards = (map) => new Material({ map, alphaTest: 0.42, side: THREE.DoubleSide, ...(Q.pbr && { roughness: 0.85 }) }),
    blades = cards(cutouts(view.assets.grass, Math.min(Q.cut * 2, 512), 4, 1)); // blades, kans with its plumes, mustard, fern
  /** n copies of a shape in a square of R metres. `grow`: GLSL that sets H, S and cell; `put`: the point; `look`: its colour. */
  const make = (name, shape, n, R, material, grow, put, look, shine = "#include <lights_fragment_end>") => {
    const g = new THREE.InstancedBufferGeometry().copy(shape),
      a = new Float32Array(n * 4),
      r = rngOf(17 + R),
      side = Math.ceil(Math.sqrt(n));
    for (let i = 0; i < n; i++) a.set([((i % side) + r()) / side, (((i / side) | 0) + r()) / side, r(), r()], i * 4);
    g.setAttribute("iA", new THREE.InstancedBufferAttribute(a, 4));
    g.instanceCount = n;
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms, { tNz: T.tNz, tH: T.tH, tC: T.tC, tP: T.tP, uP: T.uP });
      s.vertexShader = s.vertexShader
        .replace("#include <common>", name === "stone" ? `${HEAD} varying vec3 vPo;` : HEAD)
        .replace("#include <uv_vertex>", "")
        .replace("#include <beginnormal_vertex>", `${PLACE(R)}\n${grow}\n${CLEAR}`)
        .replace("#include <begin_vertex>", `${TURN} ${put} ${PUT}`);
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\nvarying vec3 vT; varying float vUy; ${name === "stone" ? "varying vec3 vPo; uniform sampler2D tNz;" : ""}`,
        )
        .replace("#include <map_fragment>", look)
        .replace("#include <normal_fragment_begin>", ONE_SIDE)
        .replace("#include <lights_fragment_end>", shine);
    };
    material.customProgramCacheKey = () => name + R;
    const o = new THREE.Mesh(g, material);
    o.frustumCulled = false;
    o.receiveShadow = true;
    view.scene.add(o);
    return o;
  };
  const GRASS = `vec3 gr=1.65*mix(vec3(.30,.36,.13),vec3(.52,.48,.24),vno(q*.06)*.7+e*.3);
 if(c==3.){ float ln=smoothstep(.40,.52,vno(q*.022+20.)); H=mix(1.7,3.7,vno(q*.035)*.6+e*.4)*ln; S=H*.46; cell=e<.3?1.:0.; vT=mix(vec3(.72,.58,.28),vec3(.54,.51,.20),vno(q*.02+5.))*(.85+.3*e); if(ln<.1){ H=.12+.2*e; S=.5; cell=0.; vT=vec3(.62,.70,.30); } }
 else if(c==8.){ H=1.2*(.6+e); S=.9; vT=vec3(.34,.42,.16); }
 else if(c==1.||c==2.){ float k=smoothstep(.42,.62,n); H=(.35+.6*e)*k; S=.8*k; cell=e<.55?3.:0.; vT=vec3(.36,.46,.17)*(.8+.5*iA.w); }
 else if(c==0.){ H=(.22+.42*e)*smoothstep(.62,.4,n); S=.55; vT=gr; }
 else if(c==9.){ H=.4+.7*e; S=.8; vT=gr; }
 else if(c==5.){ H=(.1+.22*e)*step(.5,n); S=.45; vT=gr*.9; }
 else if(c==4.){ vec3 p=parcel(q,sat); if(p.y>.8){ if(p.x<.5){ H=.16+.1*e; S=.42; vT=vec3(.70,.60,.36); } else if(p.x<1.5){ H=.75+.35*e; S=.62; cell=2.; vT=vec3(1.); } else if(p.x<2.5){ H=.2+.12*e; S=.5; vT=vec3(.56,.80,.26); } } else if(p.y>.15){ H=.2+.2*e; S=.45; vT=gr; } }`,
    SWAY = `vec2 xz=turn*position.xz*S; float k=position.y*position.y; vec2 wd=vec2(sin(t*1.3+wrel.x*.12+wrel.y*.07)+.4*sin(t*3.+wrel.x*.5),cos(t*1.1+wrel.y*.12))*H*.075; vec2 away=wrel-uPush.xy; float pd=length(away),pf=smoothstep(uPush.w+.9,uPush.w*.4,pd); xz+=wd*k+away/max(pd,.05)*pf*k*min(H,1.6)*.85; float up=position.y*H*(1.-pf*.6); vMapUv=vec2((cell+.02+uv.x*.96)*.25,uv.y); vUy=position.y+cell*10.;`,
    BLADES =
      "vec4 lf=texture2D(map,vMapUv); float uy=vUy-floor(vUy/10.+.02)*10.,own=smoothstep(.02,.08,max(lf.r,max(lf.g,lf.b))-min(lf.r,min(lf.g,lf.b))); /* grey blades take the green of the place, flowers and plumes keep their colour */ diffuseColor*=vec4(lf.rgb*mix(vT*1.5,vec3(1.12,1.06,.94),own)*mix(.6,1.08,uy),lf.a*1.15);",
    // bushes stand in the wood and at its edge, on scrub and here and there on open land; which leaves they have changes from place to place
    BUSH = `float grove=smoothstep(.45,.7,vno(q*.045+3.)),many=c==1.||c==2.?.62:c==9.?.75:c==0.?.05+.4*grove:c==5.?.08+.1*grove:c==3.?.06:0.; H=step(1.-many,e)*(.55+1.1*fract(e*37.))*(c==1.?1.1:.85); S=H*(1.05+.4*fract(e*91.)); cell=floor(vno(q*.03+50.)*2.2+fract(e*53.)*.8); vT=mix(vec3(.70,.80,.62),vec3(.98,.92,.68),fract(e*17.));
 float fd=smoothstep(R*.5,R*.44,dc);`,
    BOUGH = `objectNormal.xz=turn*objectNormal.xz; vec2 xz=turn*position.xz*S+vec2(sin(t*1.2+wrel.x*.2+position.x*4.),cos(t*1.1+wrel.y*.2))*H*.03*position.y; float up=position.y*H; vMapUv=vec2(uv.x+cell*.25,uv.y); vUy=color.r;`,
    LEAVES = "vec4 lf=texture2D(map,vMapUv); float uy=vUy; diffuseColor*=vec4(lf.rgb*vT*vUy,lf.a);",
    // stones: all over the gravel and the rock, a few in the sand, the odd one in a meadow
    STONES = `float some=c==7.?.9:c==6.?.25+.6*smoothstep(.4,.6,vno(q*.07)):c==10.?.8:c==0.||c==1.||c==9.?.1:0.,big=pow(fract(e*41.),5.); H=step(1.-some,e)*(c==10.?.25+1.3*big:.16+.7*big); S=H; vT=mix(vec3(.24,.23,.21),vec3(.42,.39,.34),fract(e*23.));
 float fd=smoothstep(R*.5,R*.44,dc);`,
    LYING = `objectNormal.xz=turn*objectNormal.xz; vec2 xz=turn*position.xz*S; float up=(position.y+.12)*H; vPo=position*H+wrel.xyx; vUy=smoothstep(-.3,.12,position.y);`,
    ROCK =
      "vec3 pn=abs(normalize(cross(dFdx(vPo),dFdy(vPo))+1e-9)); float gr=mix(texture2D(tNz,vPo.xz*.35).r,texture2D(tNz,vPo.xy*.35).r,step(pn.y,.6)),fine=texture2D(tNz,vPo.xz*2.1+vPo.y).r; diffuseColor.rgb*=vT*(.62+.5*gr+.3*fine)*mix(.4,1.,vUy); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.2,.09),.55*smoothstep(.55,.75,gr)*vUy); /* moss */";
  const shrub = cards(atlas);
  shrub.vertexColors = true;
  const near = tuft();
  const leaves = cards(atlas); // for hedges
  leaves.vertexColors = true;
  leaves.shadowSide = THREE.DoubleSide;
  return {
    uniforms,
    leaves,
    meshes: [
      make(
        "grass",
        near,
        Q.grass,
        72,
        blades,
        `${GRASS}\n float fd=smoothstep(R*.5,R*.4,dc);`,
        SWAY,
        BLADES,
        SHINE_THROUGH,
      ),
      make(
        "grass",
        near,
        (Q.grass * 0.8) | 0,
        230,
        cards(blades.map),
        `${GRASS}\n if(H<.6) H=0.; S*=2.1; float fd=smoothstep(R*.5,R*.42,dc)*smoothstep(24.,36.,dc);`,
        SWAY,
        BLADES,
        SHINE_THROUGH,
      ),
      make("bush", bush(), Math.round(Q.grass / 16), 170, shrub, BUSH, BOUGH, LEAVES, SHINE_THROUGH),
      make(
        "stone",
        stone(),
        Math.round(Q.grass / 24),
        110,
        new Material(Q.pbr ? { roughness: 0.9 } : {}),
        STONES,
        LYING,
        ROCK,
      ),
    ],
  };
}
