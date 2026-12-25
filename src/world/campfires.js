// Winter fires by the roadside. Built from a real log fire studied frame by frame (docs/campfire.md):
// many thin upright sheets, each with its own root on the wood, height and timing; low swell, neck, tip that breaks off; the whole place breathes with the light.
import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { makePed } from "../people/cast.js";
import { posePerson } from "../people/poses.js";
import { NOISE } from "../render/filmLook.js";
import { night } from "../render/sharedUniforms.js";
import { extraU } from "./streetLamps.js";
import { TAU, clamp, hyp, lerp, rngOf } from "./world.js";

export const fireU = {
  uFire: { value: new THREE.Vector4(0, -999, 0, 0) },
  uFireC: { value: new THREE.Color(1, 0.42, 0.12) },
  uOcc: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) },
};
Object.assign(extraU, fireU);
const C = THREE.ShaderChunk; // every lit surface feels the nearest fire: warm on the side that faces it, with the long moving shadows of whoever stands around it
C.lights_pars_begin += "\nuniform vec4 uFire; uniform vec3 uFireC; uniform vec4 uOcc[6];";
C.lights_fragment_end += `
if(uFire.w>.01){ vec3 fw=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz, fd=uFire.xyz-fw; float f2=dot(fd,fd); if(f2<196.){ float fl=sqrt(f2); vec3 fn=normalize((vec4(normal,0.)*viewMatrix).xyz),fv=fd/fl; float nl=max(dot(fn,fv),0.)*.85+.15*max(0.,.5+.5*dot(fn,fv)), sh=1.; for(int i=0;i<6;i++){ vec4 o=uOcc[i]; if(o.w<=0.) break; vec2 a=fw.xz-uFire.xz,b=o.xy-uFire.xz; float la=length(a),t=dot(a,b)/max(la*la,1e-4); if(t>.02&&t<1.&&la>.5){ vec2 q=b-a*t; float hy=mix(uFire.y,fw.y,t); float pe=o.z*.5+(la-la*t)*.09; sh*=1.-(1.-smoothstep(o.z-pe,o.z+pe,length(q)))*(1.-smoothstep(o.w-.12,o.w+.12,hy))*smoothstep(0.,.3,la-la*t); } } reflectedLight.directDiffuse+=diffuseColor.rgb*uFireC*(uFire.w*nl*sh/(f2+.9)*(1.-smoothstep(120.,196.,f2))); } }`;
const TONE = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";
const N1 = 13,
  N2 = 11,
  NS = N1 + N2; // tall sheets and small licks
const FLAME_V = `attribute vec4 aP,aQ; uniform float t,uPul,uH; uniform vec2 uWind; varying vec2 vP; varying vec4 vS; varying float vF; ${NOISE}
void main(){ float sd=aQ.x; vec3 o=(modelMatrix*vec4(aP.xyz,1.)).xyz; float k=length(modelMatrix[1].xyz); vec2 cd=normalize(cameraPosition.xz-o.xz); vec3 rt=vec3(cd.y,0.,-cd.x); float slow=wn(vec2(t*1.3+sd*13.,sd*5.)),mid=wn(vec2(t*9.5+sd*7.,sd*3.+9.)); float h=aP.w*uH*(.32+.62*slow+.6*mid)*(.55+.6*uPul), w=aQ.y*(.85+.3*slow); vec2 u=position.xy; vP=vec2(u.x*1.9,u.y*1.12); vS=vec4(sd,h,w,aQ.z); vF=aQ.w; vec3 p=o+rt*(vP.x*w*k)+vec3(0.,vP.y*h*k,0.); float ly=vP.y*vP.y*h; p.xz+=uWind*ly*k*.55; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const FLAME_F = `uniform float t,uK; varying vec2 vP; varying vec4 vS; varying float vF; ${NOISE}
void main(){ float x=vP.x,y=vP.y,sd=vS.x*37.,h=vS.y; if(y>1.1) discard; float rise=pow(max(y,0.),.72);            // hot gas speeds up as it climbs
  float T=t*vS.w*3.3, ph=T*.3+sd;                                                                        // each tongue keeps its own time
  float sway=(wn(vec2(sd,rise*1.7-T*1.5))-.5)*1.5*y+(wn(vec2(sd+9.,rise*4.6-T*3.3))-.5)*.62*pow(y,.8); // the sheet bends more the higher it gets
  float X=x-sway; X+=(wn(vec2(X*2.3+sd,rise*5.5-T*4.4))-.5)*.52*smoothstep(.05,.7,y);
  float puff=fract(rise*.92-ph+.35*wn(vec2(T*.7,sd))), bul=smoothstep(0.,.42,puff)*(1.-smoothstep(.62,1.,puff)); // a swell that climbs, with a neck behind it
  float fat=smoothstep(.1,.16,vS.z), body=mix(mix(.4,.72,fat),1.,smoothstep(0.,.24,y))*pow(max(1.-y*.93,0.),mix(.62,.4,fat)), W=body*mix(1.,mix(-.24,1.42,bul),smoothstep(.08,mix(.6,.42,fat),y));
  float split=smoothstep(.3,1.,y)*(wn(vec2(X*4.6+sd*2.,rise*2.4-T*2.6))-.42)*1.15, d=abs(X)/max(W,.02)+max(split,0.)+(wn(vec2(X*8.+sd,rise*7.-T*5.2))-.5)*.62*smoothstep(.06,.55,y)+(wn(vec2(X*19.+sd,rise*15.-T*9.))-.5)*.24*smoothstep(.2,.8,y);
  float e=1.-smoothstep(mix(.74,.5,y),1.,d); if(e<.004||W<.02) discard;
  float st=mix(.3,.46,fat)+mix(1.05,.8,fat)*pow(wn(vec2(X*7.5+sd*3.,rise*1.9-T*3.1)),1.5), rim=smoothstep(.25,.95,d)*.45, foot=smoothstep(-.01,.1,y), top=1.-smoothstep(.72,1.06,y);
  float a=e*(st+rim)*foot*mix(1.,top,.62)*vF; float gap=smoothstep(.24,.5,wn(vec2(X*4.2+sd*5.,rise*1.5-T*1.9))+.34*(1.-smoothstep(.1,.5,y))); a*=mix(1.,gap,.9); vec3 c=mix(vec3(1.5,.5,0.),vec3(1.35,.215,0.),smoothstep(.12,.9,d*.55+y*.7)); c=mix(c,vec3(3.6,1.62,.12),(1.-smoothstep(.02,.62,y))*(1.-smoothstep(0.,.62,d)));
  gl_FragColor=vec4(c*a*uK,min(a*.7,.7));${TONE}}`;
const SPARK_V = `attribute vec4 aP; attribute float k; uniform float t; uniform vec2 uWind; varying float vA; ${NOISE}
vec3 at(float a,float L,float c){ float s=aP.w; vec2 r=vec2(wh(vec2(s,c)),wh(vec2(c,s+3.)))-.5; float y=.12+a*(1.05+1.5*wh(vec2(s+5.,c)))-a*a*.16; vec2 sw=vec2(sin(a*5.+s*9.+c),cos(a*4.3+s*7.+c))*.09*a+vec2(sin(a*13.+s*31.),cos(a*11.+s*17.))*.02; return vec3(r.x*.34,y,r.y*.34)+vec3(sw.x+r.x*a*.42,0.,sw.y+r.y*a*.42)+vec3(uWind.x,0.,uWind.y)*a*a*.62; }
void main(){ float P=1.1+2.7*wh(vec2(aP.w,1.)), q=t/P+wh(vec2(aP.w,2.))*9., c=floor(q),L=.55+1.5*wh(vec2(aP.w,c)),a=fract(q)*P; float on=step(wh(vec2(c,aP.w+8.)),.62)*step(a,L); vA=on*pow(max(1.-a/L,0.),.7)*(.6+.4*sin(t*40.+aP.w*60.)); vec3 p=at(max(a-k*.045,0.),L,c); vec4 m=viewMatrix*modelMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; }`;
const LOG = (m) => {
  m.onBeforeCompile = (s) => {
    s.uniforms.t = FT;
    s.uniforms.uPul = FP;
    s.uniforms.uKg = FG;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vL;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvL=(modelMatrix*vec4(position,1.)).xyz-vec3(modelMatrix[3].x,modelMatrix[3].y,modelMatrix[3].z)+vec3(uv*vec2(1.7,.6),0.);",
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vL; uniform float t,uPul,uKg; ${NOISE}`)
      .replace(
        "#include <map_fragment>",
        "#include <map_fragment>\nfloat bn=wn(vMapUv*vec2(9.,5.))*.6+wn(vMapUv*vec2(23.,13.))*.4; float ch=vColor.r; diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.95,.8,.66),vec3(.03,.026,.024)+vec3(.13)*smoothstep(.72,.9,bn),ch);",
      )
      .replace("#include <color_fragment>", "")
      .replace(
        "#include <emissivemap_fragment>",
        "vec2 cq=vMapUv*vec2(15.,8.); float ck=1.-smoothstep(.0,.055,abs(wn(cq+wn(cq*2.3)*.8)-.5)); ck=max(ck*.9,smoothstep(.66,.86,wn(vMapUv*vec2(8.,6.)+4.)*.8+.2*wn(cq*3.))); float gl=smoothstep(.35,.8,wn(vMapUv*3.+t*.11)*.55+ch*.62)*(.75+.25*wn(vMapUv*7.-t*.6)); totalEmissiveRadiance=vec3(1.,.13,.012)*(ck*5.2+.55*bn*bn)*gl*ch*uKg*(.7+.3*uPul);",
      );
  };
  m.customProgramCacheKey = () => "log";
  return m;
};
const FT = { value: 0 },
  FP = { value: 1 },
  FG = { value: 1 },
  UW = { value: new THREE.Vector2() };
let G0;
export class Fire {
  constructor(view, size = 1, seed = 1) {
    const g = (this.g = new THREE.Group()),
      r = rngOf(seed * 131 + 7),
      a = new Float32Array(NS * 4),
      b = new Float32Array(NS * 4);
    g.scale.setScalar(size);
    this.size = size;
    // logs: two below, two across, one leaning, each burnt towards the middle
    const mat = LOG(
      new THREE.MeshStandardMaterial({
        roughness: 0.95,
        vertexColors: true,
        map: (Fire.bark ||= (() => {
          const t = new THREE.Texture();
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = 4;
          view.loader.img("textures/bark.webp").then((i) => {
            t.image = i;
            t.flipY = false;
            t.needsUpdate = true;
          });
          return t;
        })()),
      }),
    );
    this.mat = mat;
    const L = [
      [0, 0.06, -0.13, 0.06, 0, 0.92, 0.062],
      [0.02, 0.06, 0.14, -0.1, 0, 0.98, 0.07],
      [-0.15, 0.175, 0.01, 1.42, 0.04, 0.84, 0.058],
      [0.17, 0.18, 0, 1.75, -0.05, 0.88, 0.066],
      [0.02, 0.29, 0.02, 0.5, 0.3, 0.8, 0.05],
    ];
    this.roots = [];
    for (const [x, y, z, yw, tl, len, rad] of L) {
      const G = new THREE.CylinderGeometry(rad * (0.9 + r() * 0.1), rad * (1 + r() * 0.12), len, 14, 9).rotateZ(
          Math.PI / 2,
        ),
        p = G.attributes.position,
        c = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const X = p.getX(i),
          Y = p.getY(i),
          Z = p.getZ(i),
          q = Math.atan2(Z, Y),
          w = 1 + 0.07 * Math.sin(q * 3 + X * 9 + seed) + 0.05 * Math.sin(q * 7 - X * 17),
          bend = Math.sin(X * 2.6 + yw) * 0.018;
        p.setXYZ(i, X, Y * w + bend, Z * w);
        const ch = clamp(1.25 - (Math.abs(X) / len) * 2.6, 0, 1);
        c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = ch;
      }
      G.setAttribute("color", new THREE.BufferAttribute(c, 3));
      G.computeVertexNormals();
      const m = new THREE.Mesh(G, mat);
      m.position.set(x, y, z);
      m.rotation.set(0, yw, tl, "YXZ");
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      m.updateMatrix();
      for (const s of [-0.27, -0.09, 0.09, 0.27])
        this.roots.push(new THREE.Vector3(s * len, rad * 0.8, 0).applyMatrix4(m.matrix));
    }
    const bed = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 28).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        polygonOffset: true,
        polygonOffsetFactor: -7,
        polygonOffsetUnits: -20,
        uniforms: { t: FT, uPul: FP, uKg: FG, uD: { value: 1 } },
        vertexShader:
          "varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: `varying vec2 vP; uniform float t,uPul,uKg,uD; ${NOISE}\nvoid main(){ float r=length(vP)/.62,n=wn(vP*9.)*.6+wn(vP*31.)*.4; float a=1.-smoothstep(.45,1.,r+(n-.5)*.5); float g=smoothstep(.62,.12,r+(n-.5)*.35)*smoothstep(.4,.72,wn(vP*26.)+.18); vec3 c=mix(vec3(.05,.045,.04),vec3(.3,.29,.28),smoothstep(.5,.8,n)*smoothstep(.2,.7,r))*uD; c+=vec3(1.,.14,.012)*g*2.2*uKg*(.72+.28*uPul)*(.7+.5*wn(vP*12.+t*.4)); gl_FragColor=vec4(c,a*.92);${TONE}}`,
      }),
    );
    bed.position.y = 0.012;
    bed.renderOrder = 2;
    g.add(bed);
    this.bed = bed;
    for (let i = 0; i < 9; i++) {
      const A = (i / 9) * TAU + r() * 0.4,
        s = 0.06 + r() * 0.04,
        m = new THREE.Mesh(
          (Fire.st ||= new THREE.DodecahedronGeometry(1, 1)),
          (Fire.sm ||= new THREE.MeshStandardMaterial({ color: 0x7c776e, roughness: 0.95 })),
        );
      m.position.set(Math.cos(A) * 0.64, s * 0.3, Math.sin(A) * 0.64);
      m.scale.set(s * 1.3, s * 0.7, s);
      m.rotation.set(r(), r() * 6, r());
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    // flames sit on real places on the wood
    for (let i = 0; i < NS; i++) {
      const big = i < N1,
        q = this.roots[(big ? 4 + i * 5 : i * 7 + 2) % this.roots.length];
      a.set(
        [
          big ? Math.cos(i * 2.4) * 0.33 * Math.sqrt((i + 0.4) / N1) : q.x * 1.08,
          big ? 0.07 + r() * 0.1 : Math.max(0.03, q.y - 0.02),
          big ? Math.sin(i * 2.4) * 0.33 * Math.sqrt((i + 0.4) / N1) : q.z * 1.08,
          big ? (i < 4 ? 1.12 : lerp(0.86, 0.5, i / N1)) * (0.88 + r() * 0.24) : 0.17 + r() * 0.2,
        ],
        i * 4,
      );
      b.set(
        [
          r(),
          big ? (i < 4 ? 0.15 + r() * 0.05 : 0.06 + r() * 0.05) : 0.04 + r() * 0.03,
          big ? 2 + r() * 1.1 : 2.9 + r() * 1.6,
          big ? 0.8 + r() * 0.3 : 0.75,
        ],
        i * 4,
      );
    }
    const G = new THREE.InstancedBufferGeometry(),
      pl = (G0 ||= new THREE.PlaneGeometry(2, 1, 1, 6).translate(0, 0.5, 0));
    G.index = pl.index;
    G.attributes.position = pl.attributes.position;
    G.instanceCount = NS;
    G.setAttribute("aP", new THREE.InstancedBufferAttribute(a, 4));
    G.setAttribute("aQ", new THREE.InstancedBufferAttribute(b, 4));
    this.u = { t: FT, uPul: FP, uWind: UW, uH: { value: 1 }, uK: { value: 1 } };
    const f = (this.f = new THREE.Mesh(
      G,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneFactor,
        /* a bright flame hides what is behind it; alpha adds up, which tells the smoothing to leave it alone */ uniforms:
          this.u,
        vertexShader: FLAME_V,
        fragmentShader: FLAME_F,
      }),
    ));
    f.frustumCulled = false;
    f.renderOrder = 7;
    g.add(f);
    const n = 64,
      sp = new Float32Array(n * 8),
      k = new Float32Array(n * 2),
      z = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const s = r() * 50;
      sp.set([0, 0, 0, s, 0, 0, 0, s], i * 8);
      k[i * 2 + 1] = 1;
    }
    const S = new THREE.BufferGeometry();
    S.setAttribute("position", new THREE.BufferAttribute(z, 3));
    S.setAttribute("aP", new THREE.BufferAttribute(sp, 4));
    S.setAttribute("k", new THREE.BufferAttribute(k, 1));
    const l = new THREE.LineSegments(
      S,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
        uniforms: this.u,
        vertexShader: SPARK_V,
        fragmentShader: `varying float vA; void main(){ if(vA<.01) discard; gl_FragColor=vec4(mix(vec3(1.,.12,.0),vec3(1.,.42,.03),vA)*vA*6.5,1.);${TONE}}`,
      }),
    );
    l.frustumCulled = false;
    l.renderOrder = 8;
    g.add(l);
    this.sp = l;
    const sm = new Float32Array(6 * 4),
      M = new THREE.InstancedBufferGeometry();
    M.index = pl.index;
    M.attributes.position = pl.attributes.position;
    M.instanceCount = 6;
    for (let i = 0; i < 6; i++) sm.set([i / 6, r(), r() * TAU, 0.8 + r() * 0.5], i * 4);
    M.setAttribute("aP", new THREE.InstancedBufferAttribute(sm, 4));
    this.su = { ...this.u, uN: night }; // thin smoke, lit from below
    const s2 = (this.sm = new THREE.Mesh(
      M,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        uniforms: this.su,
        vertexShader:
          "attribute vec4 aP; uniform float t; uniform vec2 uWind; varying vec2 vP; varying float vA,vS; void main(){ float a=fract(t*.085*aP.w+aP.x); vec3 o=(modelMatrix*vec4(0.,.75+a*3.4,0.,1.)).xyz; o.xz+=uWind*a*a*4.5+vec2(sin(a*5.+aP.z),cos(a*4.+aP.z))*.16*a; vec2 cd=normalize(cameraPosition.xz-o.xz); float s=.22+a*.95; vP=vec2(position.x,position.y*2.-1.); vS=aP.y*30.+a*2.; vA=smoothstep(0.,.16,a)*pow(1.-a,1.5); gl_Position=projectionMatrix*viewMatrix*vec4(o+vec3(cd.y,0.,-cd.x)*vP.x*s+vec3(0.,vP.y*s,0.),1.); }",
        fragmentShader: `varying vec2 vP; varying float vA,vS; uniform float uH,uN,uPul; ${NOISE}\nvoid main(){ float n=wn(vP*1.9+vS)*.6+wn(vP*4.7-vS)*.4,a=(1.-smoothstep(.15,1.,length(vP)+(n-.5)*.9))*vA*.2*min(uH,1.); if(a<.004) discard; vec3 c=mix(vec3(.5,.52,.55),vec3(.045,.05,.065),uN)+vec3(.55,.16,.03)*uN*vA*vA*(.5+.6*uPul); gl_FragColor=vec4(c,a);${TONE}}`,
      }),
    ));
    s2.frustumCulled = false;
    s2.renderOrder = 6;
    g.add(s2);
  }
}
export const pulse = (t) => {
  const n = (x, s) => {
    const i = Math.floor(x),
      f = x - i,
      h = (k) => {
        const q = Math.sin(k * 127.1 + s * 311.7) * 43758.5453;
        return q - Math.floor(q);
      };
    return lerp(h(i), h(i + 1), f * f * (3 - 2 * f));
  };
  return 0.56 * n(t * 3.4, 1) + 0.3 * n(t * 7.7, 2) + 0.14 * n(t * 17, 3);
}; // 0-1: slow swells with a small fast tremble
// where people light them in winter: by the tea stalls, at the crossroads near home, along the lanes and riverside of Sauraha
const WHERE = [
  [-516, -899],
  [-146, -1229],
  [244, 96],
  [404, 846],
  [1015, 726],
  [534, -1654],
  [1155, 2104],
  [-352, -1262],
  [320, -640],
  [8300, 7376],
  [8010, 7290],
  [8420, 7560],
  [8180, 7640],
];
export class Fires {
  constructor(g) {
    this.g = g;
    this.list = WHERE.map(([x, z], i) => ({ x0: x, z0: z, i, wait: 1 }));
    this.t = 0;
    this.v = new THREE.Vector2();
  }
  site(S) {
    const { w } = this.g;
    if (!w.ready(S.x0, S.z0)) return;
    S.wait = 0;
    for (let r = 0; r < 110; r += 7)
      for (let a = 0; a < 8; a++) {
        const q = w.nearestRoad(S.x0 + Math.cos(a * 0.785 + S.i) * r, S.z0 + Math.sin(a * 0.785 + S.i) * r, 5);
        if (!q || q.r.bridge) continue;
        for (const s of [1, -1]) {
          const f = q.r.w / 2 + 2.6,
            x = q.x - q.dz * s * f,
            z = q.z + q.dx * s * f;
          if (
            ![
              [0, 0],
              [1.7, 0],
              [-1.7, 0],
              [0, 1.7],
              [0, -1.7],
            ].every(([i, j]) => {
              const X = x + i,
                Z = z + j,
                n = w.nearestRoad(X, Z, 5);
              return (
                !w.buildingAt(X, Z) &&
                !w.canalAt(X, Z, 0.8) &&
                w.zone(X, Z) === "chitwan" &&
                (!n || n.d > n.r.w / 2 + 0.35)
              );
            }) ||
            Math.abs(w.height(x + 1.5, z) - w.height(x - 1.5, z)) > 0.35 ||
            w.pushPosts({ x, z, y: w.height(x, z) }, 1.6) ||
            this.g.stalls?.list.some((l) => hyp(l.x - x, l.z - z) < 4.5)
          )
            continue;
          Object.assign(S, { x, z, y: w.height(x, z), ry: Math.atan2(q.x - x, q.z - z) });
          w.addPost(x, z, 0.62);
          return;
        }
      }
    this.list.splice(this.list.indexOf(S), 1);
  }
  build(S) {
    const F = (S.F = new Fire(this.g.view, 0.95 + ((S.i * 0.37) % 1) * 0.25, S.i + 1));
    F.g.position.set(S.x, S.y, S.z);
    F.g.rotation.y = S.i * 1.9;
    F.bed.material.uniforms.uD.value = 0.5;
    this.g.scene.add(F.g);
    S.people = [];
    const n = 2 + (S.i % 3);
    for (let k = 0; k < n; k++) {
      const m = makePed(S.i * 5 + k + 40),
        A = S.ry + Math.PI + (k - (n - 1) / 2) * 1.12 + 0.2,
        d = 1.28 + (k % 2) * 0.16,
        x = S.x + Math.sin(A) * d,
        z = S.z + Math.cos(A) * d;
      m.position.set(x, this.g.w.height(x, z), z);
      m.rotation.y = A + Math.PI;
      this.g.scene.add(m);
      S.people.push([m, k * 2.7 + S.i, k % 3 === 1 ? "squat" : "warm"]);
      if (k % 3 === 1) {
        const l = new THREE.Mesh(
          new THREE.CylinderGeometry(0.17, 0.19, 0.8, 14).rotateZ(Math.PI / 2),
          (Fire.sit ||= new THREE.MeshStandardMaterial({ map: Fire.bark, roughness: 0.95 })),
        );
        l.position.set(x - Math.sin(A) * 0.02, m.position.y + 0.16, z - Math.cos(A) * 0.02);
        l.rotation.y = A;
        l.castShadow = l.receiveShadow = true;
        this.g.scene.add(l);
      }
    }
  }
  lit() {
    const h = this.g.time;
    return h > 16.9 || h < 9.2;
  } // winter evenings, nights and mornings
  near() {
    const p = this.g.p;
    if (p.mode !== "foot" || p.mount || p.pose || this.g.places.room) return null;
    return this.list.find((S) => S.F && S.on > 0.5 && hyp(p.x - S.x, p.z - S.z) < 2.1) || null;
  }
  prompt() {
    return this.near() && !this.warm ? "Warm your hands" : "";
  }
  use() {
    const S = this.near();
    if (!S || this.warm) return false;
    const p = this.g.p;
    p.yaw = Math.atan2(S.x - p.x, S.z - p.z);
    p.sp = 0;
    p.pose = "stand";
    this.warm = { S, t: 0 };
    return true;
  }
  step(dt) {
    const { g } = this,
      p = g.p;
    this.t += dt;
    FT.value = this.t % 3600;
    const want = this.lit(),
      pu = pulse(this.t);
    FP.value = pu;
    const wx = Math.sin(this.t * 0.23) * 0.22 + Math.sin(this.t * 0.61 + 2) * 0.14 + 0.12,
      wz = Math.cos(this.t * 0.19) * 0.2 + Math.sin(this.t * 0.47) * 0.12;
    UW.value.set(wx, wz);
    let best = null,
      bd = 60;
    for (const S of this.list) {
      const d = hyp(p.x - (S.x ?? S.x0), p.z - (S.z ?? S.z0));
      if (S.wait) {
        if (d < 420 && !(g.tick % 20)) {
          this.site(S);
          break;
        }
        continue;
      }
      if (d < 130 && !S.F && !g.places.room) {
        this.build(S);
        break;
      }
      if (!S.F) continue;
      S.on = clamp((S.on ?? (want ? 1 : 0)) + (want ? dt : -dt) * 0.15, 0, 1);
      const v = d < 150,
        wet = 1 - (g.weather?.rain || 0) * 0.55;
      S.F.g.visible = v;
      S.F.sm.visible = S.F.f.visible = S.F.sp.visible = S.on > 0.02;
      S.F.u.uH.value = S.on * wet * 0.98;
      S.F.u.uK.value = 0.95 * Math.min(1, S.on * 2);
      FG.value = 0.12 + 0.88 * S.on;
      for (const [m, o, k] of S.people) {
        m.visible = v && S.on > 0.3;
        if (d < 45 && m.visible) {
          posePerson(
            m,
            k === "squat" ? "sit" : "idle",
            this.t + o,
            0,
            k === "squat" ? { warm: this.t + o, low: 1 } : { warm: this.t + o },
          );
          if (k === "squat") m.position.y = S.y - 0.2;
        }
      }
      if (S.on > 0.02 && d < bd) {
        bd = d;
        best = S;
      }
    }
    const U = fireU.uFire.value;
    if (best && !g.places.room) {
      const L = (0.62 + 0.76 * pu) * best.on,
        j = Math.sin(this.t * 7.3) * 0.03 + (pu - 0.5) * 0.05;
      U.set(
        best.x + j + wx * 0.12,
        best.y + 0.42 + 0.22 * pu,
        best.z - j + wz * 0.12,
        6 * L * lerp(0.5, 1, night.value),
      );
      const O = fireU.uOcc.value;
      let n = 0;
      for (const [m] of best.people)
        if (m.visible && n < 5) O[n++].set(m.position.x, m.position.z, 0.2, m.position.y + 1.62);
      if (p.mode === "foot" && bd < 9 && n < 6) O[n++].set(p.x, p.z, 0.2, p.y + 1.7);
      for (; n < 6; n++) O[n].w = 0;
    } else U.w = 0;
    if (!(g.tick % 10)) audio.fire?.(best ? clamp(1 - bd / 16, 0, 1) ** 1.5 * best.on : 0);
    const W = this.warm;
    if (W) {
      W.t += dt;
      p.mesh.userData.warm = this.t;
      p.hp = Math.min(100, p.hp + dt * 4);
      p.stam = Math.min(100, p.stam + dt * 20);
      if (
        Math.abs(g.input.x) + Math.abs(g.input.y) > 0.2 ||
        g.input.keys.Space ||
        p.mode !== "foot" ||
        p.down ||
        p.talk ||
        W.S.on < 0.4
      ) {
        this.warm = null;
        p.pose = null;
        p.mesh.userData.warm = 0;
      }
    }
  }
}
