// Forest and grass. Species follow the real habitats: sal on the dry ground, kapok, khair and sissoo by the rivers, cured elephant grass on the flood plain.

import * as THREE from "three";
import { clock } from "../render/sharedUniforms.js";
import { PAVED } from "./landmarkSites.js";
import { TER } from "./terrain.js";
import { leafAtlas, tree } from "./trees.js";
import { RG, TAU, hyp, rngOf } from "./world.js";

export const V = THREE.Vector3;

const WIND = "uniform float t; attribute vec4 iA; attribute vec4 iB; ";

export class Nature {
  constructor(view, Q) {
    Object.assign(this, { view, w: view.w, Q, gx: 1e9, gz: 1e9 });
    const S = view.scene,
      pbr = Q.pbr,
      atlas = (this.atlas = leafAtlas(Q.mat === 256 ? 128 : 256));
    this.geos = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => tree(k, Q.leaf || 1));
    const mat = (this.mat = pbr
      ? new THREE.MeshStandardMaterial({
          map: atlas,
          vertexColors: true,
          alphaTest: 0.4,
          side: THREE.DoubleSide,
          roughness: 0.78,
        })
      : new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide }));
    const tBark = { value: null };
    {
      const t = new THREE.Texture();
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.generateMipmaps = true;
      t.anisotropy = 4;
      tBark.value = t;
      view.loader
        .img("textures/bark.webp")
        .then((i) => {
          t.image = i;
          t.flipY = false;
          t.needsUpdate = true;
        })
        .catch(() => {});
    }
    const vert = (s) => {
      s.uniforms.t = clock;
      s.uniforms.tBark = tBark;
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\n" + WIND + "varying vec3 vT,vPo;")
        .replace(
          "#include <beginnormal_vertex>",
          "float ca=cos(iB.x),sa=sin(iB.x); mat3 ro=mat3(ca,0.,-sa,0.,1.,0.,sa,0.,ca); vec3 objectNormal=ro*normal; vT=iB.yzw;",
        )
        .replace(
          "#include <begin_vertex>",
          "vPo=position*iA.w; vec3 transformed=ro*position*iA.w; float bend=position.y*position.y*iA.w*.018,ph=iA.x*.13+iA.z*.11; transformed.xz+=vec2(sin(t*1.1+ph)+.35*sin(t*3.1+ph*2.),cos(t*.9+ph))*bend*.55; transformed.y+=sin(t*4.3+position.x*30.+position.z*26.+ph)*.0022*iA.w*step(.02,length(position.xz)); transformed+=iA.xyz;",
        );
    };
    mat.onBeforeCompile = (s) => {
      vert(s);
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vT,vPo; uniform sampler2D tBark; float bkH=0.;")
        .replace(
          "#include <map_fragment>",
          "vec4 lf=texture2D(map,vMapUv); float bark=step(.75,vMapUv.x)*step(vMapUv.y,.5); { float nd=length(vViewPosition); if(bark<.5&&nd<3.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>smoothstep(1.3,3.,nd)) discard; } /* leaves right at the lens dissolve */ if(bark>.5){ vec3 wn_=abs(normalize(cross(dFdx(vPo),dFdy(vPo))+1e-9)); float mx=smoothstep(.35,.65,wn_.x/(wn_.x+wn_.z+.001)); vec3 b1=texture2D(tBark,vec2(vPo.z*.75,vPo.y*.42)).rgb,b2=texture2D(tBark,vec2(vPo.x*.75,vPo.y*.42)).rgb,bk=mix(b2,b1,mx); bkH=dot(bk,vec3(.4)); lf=vec4(mix(lf.rgb,bk*2.1*(.55+.9*dot(lf.rgb,vec3(.33))),.85),1.); lf.rgb*=mix(vec3(.55,.62,.42),vec3(1.),smoothstep(.0,1.6,vPo.y)); } if(bark<.5){ /* a card seen from its edge is a stripe, not leaves: it thins out as it turns */ vec3 fN=cross(dFdx(vViewPosition),dFdy(vViewPosition)); lf.a*=smoothstep(.05,.36,abs(dot(normalize(fN+1e-9),normalize(vViewPosition)))); } diffuseColor*=vec4(lf.rgb*mix(vT,vec3(1.),bark),lf.a);",
        )
        .replace(
          "#include <normal_fragment_begin>",
          "vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal; float faceDirection=1.; if(bark>.5){ vec3 sp=-vViewPosition,sx=dFdx(sp),sy=dFdy(sp),r1=cross(sy,normal),r2=cross(normal,sx); float dt=dot(sx,r1); vec2 hh=vec2(dFdx(bkH),dFdy(bkH))*.05; normal=normalize(abs(dt)*normal-sign(dt)*(hh.x*r1+hh.y*r2)); }",
        )
        .replace(
          "#include <lights_fragment_end>",
          "#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\n{ vec3 L=directionalLights[0].direction; float back=pow(max(dot(-normalize(vViewPosition),L),0.),3.)+.18*max(-dot(normal,L),0.); reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(.8,1.,.42)*back*.15*(1.-bark); reflectedLight.directSpecular*=mix(.12,1.,bark); reflectedLight.indirectSpecular*=mix(.25,1.,bark); }\n#endif",
        );
    };
    mat.customProgramCacheKey = () => "leaf2";
    const dm = (this.depth = new THREE.MeshDepthMaterial({ map: atlas, alphaTest: 0.4, side: THREE.DoubleSide }));
    dm.onBeforeCompile = (s) => {
      s.uniforms.t = clock;
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\n" + WIND)
        .replace(
          "#include <begin_vertex>",
          "float ca=cos(iB.x),sa=sin(iB.x); mat3 ro=mat3(ca,0.,-sa,0.,1.,0.,sa,0.,ca); vec3 transformed=ro*position*iA.w+iA.xyz;",
        );
    };
    const CAP = Q.trees || 900;
    this.near = this.geos.map((g0) => {
      const g = new THREE.InstancedBufferGeometry();
      for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]);
      g.setIndex(g0.index);
      for (const k of ["iA", "iB"]) {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
        a.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(k, a);
      }
      g.instanceCount = 0;
      const m = new THREE.Mesh(g, mat);
      m.customDepthMaterial = dm;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      S.add(m);
      return m;
    });
    this.bake(view.renderer);
    this.makeFar();
    this.makeGrass();
    this.makePaint();
  }
  bake(R) {
    // photograph every species once; distant trees are these pictures
    const W = 128,
      H = 256,
      rt = (this.imp = new THREE.WebGLRenderTarget(W * 8, H, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        colorSpace: THREE.NoColorSpace,
      })),
      S = new THREE.Scene(),
      m = new THREE.MeshBasicMaterial({ map: this.atlas, vertexColors: true, alphaTest: 0.3, side: THREE.DoubleSide }),
      old = [R.toneMapping, R.autoClear, R.getClearAlpha()],
      cc = R.getClearColor(new THREE.Color());
    R.toneMapping = THREE.NoToneMapping;
    R.setClearColor(0x35431f, 0);
    R.setRenderTarget(rt);
    R.clear();
    R.autoClear = false;
    this.geos.forEach((g, k) => {
      const o = new THREE.Mesh(g, m);
      S.add(o);
      const c = new THREE.OrthographicCamera(-0.5, 0.5, 1.04, -0.02, -3, 3);
      rt.viewport.set(k * W, 0, W, H);
      rt.scissor.set(k * W, 0, W, H);
      rt.scissorTest = true;
      R.setRenderTarget(rt);
      R.render(S, c);
      S.remove(o);
    });
    rt.scissorTest = false;
    rt.viewport.set(0, 0, W * 8, H);
    R.setRenderTarget(null);
    R.toneMapping = old[0];
    R.autoClear = old[1];
    R.setClearColor(cc, old[2]);
    m.dispose();
  }
  makeFar() {
    const n = (this.farMax = this.Q.far || 7000),
      g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.farA = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.farB = new THREE.InstancedBufferAttribute(new Uint8Array(n * 4), 4, true);
    this.farA.setUsage(THREE.DynamicDrawUsage);
    this.farB.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("iA", this.farA);
    g.setAttribute("iC", this.farB);
    g.instanceCount = 0;
    const m = new THREE.MeshLambertMaterial({ map: this.imp.texture, alphaTest: 0.33, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.uniforms.uN = this.uN = { value: this.Q.treeR || 105 };
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec4 iA,iC; varying vec3 vT; varying float vD;")
        .replace("#include <uv_vertex>", "vMapUv=vec2((floor(iC.w*255.+.5)+uv.x*.98+.01)/8.,uv.y*.99);")
        .replace(
          "#include <beginnormal_vertex>",
          "vec3 wc=iA.xyz+modelMatrix[3].xyz; vec2 to=normalize(cameraPosition.xz-wc.xz); vec3 objectNormal=normalize(vec3(to.x*.5+(position.x)*to.y*1.3,.55+position.y*.5,to.y*.5-(position.x)*to.x*1.3)); vT=iC.rgb*(.62+.42*position.y); vD=distance(cameraPosition.xz,wc.xz);",
        )
        .replace(
          "#include <begin_vertex>",
          "vec3 transformed=vec3(to.y*position.x*iA.w,position.y*iA.w*1.04-iA.w*.02,-to.x*position.x*iA.w)+iA.xyz;",
        );
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vT; varying float vD; uniform float uN;")
        .replace(
          "#include <map_fragment>",
          "vec4 lf=texture2D(map,vMapUv); if(vD<uN+10.&&fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5)>(vD-uN)/10.) discard; diffuseColor*=vec4(lf.rgb*vT/max(lf.a,.4),lf.a*1.25);",
        )
        .replace(
          "#include <normal_fragment_begin>",
          "vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal; float faceDirection=1.;",
        );
    };
    m.customProgramCacheKey = () => "imp";
    this.far = new THREE.Mesh(g, m);
    this.far.frustumCulled = false;
    this.view.scene.add(this.far);
  }
  // ---------- grass: every blade works out its own place, height and kind on the graphics card ----------
  makeGrass() {
    const Q = this.Q,
      S = 256,
      c = document.createElement("canvas");
    c.width = S * 8;
    c.height = S * 2;
    const g = c.getContext("2d"),
      r = rngOf(14);
    g.scale(2, 2);
    const blade = (x, w, h, lean, a, b) => {
      const q = g.createLinearGradient(0, S, 0, S - h);
      q.addColorStop(0, a);
      q.addColorStop(1, b);
      g.fillStyle = q;
      g.beginPath();
      g.moveTo(x - w, S);
      g.quadraticCurveTo(x + lean * 0.35 - w * 0.7, S - h * 0.55, x + lean, S - h);
      g.quadraticCurveTo(x + lean * 0.35 + w * 0.7, S - h * 0.55, x + w, S);
      g.fill();
    };
    for (let i = 0; i < 70; i++)
      blade(
        24 + r() * 208,
        1.8 + r() * 1.6,
        90 + r() * 150,
        (r() - 0.5) * 90,
        "rgb(150,150,150)",
        `rgb(${215 + r() * 40},${215 + r() * 40},${200 + r() * 40})`,
      );
    g.save();
    g.translate(S, 0);
    for (let i = 0; i < 62; i++)
      blade(
        20 + r() * 216,
        1.3 + r() * 1.3,
        110 + r() * 125,
        (r() - 0.5) * 120,
        "rgb(140,140,140)",
        "rgb(235,232,215)",
      );
    for (let i = 0; i < 12; i++) {
      const x = 30 + r() * 196,
        l = (r() - 0.5) * 50,
        h = 190 + r() * 46;
      blade(x, 0.9, h, l, "rgb(170,165,150)", "rgb(240,235,220)");
      for (let k = 0; k < 110; k++) {
        const t = k / 110;
        g.strokeStyle = `rgba(255,252,246,${0.7 - t * 0.3})`;
        g.lineWidth = 0.6;
        const X = x + l * (0.78 + t * 0.24),
          Y = S - h * (0.72 + t * 0.3),
          s = (r() < 0.5 ? -1 : 1) * (5.5 * (1 - t) + 1.5) * (0.5 + r() * 0.5);
        g.beginPath();
        g.moveTo(X, Y);
        g.lineTo(X + s, Y - 7);
        g.stroke();
      }
    }
    g.restore(); // plumes of kans grass
    g.save();
    g.translate(S * 2, 0);
    for (let i = 0; i < 30; i++) {
      const x = 20 + r() * 216,
        h = 120 + r() * 110;
      blade(x, 2, h, (r() - 0.5) * 30, "rgb(120,120,120)", "rgb(200,200,190)");
      for (let k = 0; k < 5; k++) {
        g.fillStyle = `rgb(${170 + r() * 50},${175 + r() * 50},${160 + r() * 30})`;
        g.beginPath();
        g.ellipse(x + (r() - 0.5) * 26, S - h * (0.2 + r() * 0.6), 12, 5, r() * 3, 0, 7);
        g.fill();
      }
      for (let k = 0; k < 12; k++) {
        g.fillStyle = "rgb(255,255,255)";
        g.beginPath();
        g.arc(x + (r() - 0.5) * 22, S - h + (r() - 0.3) * 28, 3.2, 0, 7);
        g.fill();
      }
    }
    g.restore(); // mustard in flower
    g.save();
    g.translate(S * 3, 0);
    for (let i = 0; i < 13; i++) {
      const a = -Math.PI / 2 + (i / 12 - 0.5) * 2.7,
        L = 130 + r() * 80,
        x0 = 128,
        y0 = S;
      g.strokeStyle = "rgb(150,150,140)";
      g.lineWidth = 2;
      for (let t = 0; t < 1; t += 0.045) {
        const x = x0 + Math.cos(a) * L * t,
          y = y0 + Math.sin(a) * L * t + t * t * 46,
          w = 26 * (1 - t) + 3;
        g.strokeStyle = `rgb(${170 + t * 70},${175 + t * 70},${165 + t * 50})`;
        g.beginPath();
        g.moveTo(x - Math.sin(a) * w, y + Math.cos(a) * w - 6);
        g.lineTo(x, y);
        g.lineTo(x + Math.sin(a) * w, y - Math.cos(a) * w - 6);
        g.stroke();
      }
    }
    g.restore(); // fern
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 4;
    this.uG = {
      t: clock,
      uC: { value: new THREE.Vector2() },
      uO: { value: new THREE.Vector3() },
      uLay: { value: new Int32Array(9) },
      uPush: { value: new THREE.Vector4(0, 0, 0, 1) },
      uDry: { value: 1 },
      uCam: { value: new THREE.Vector2(1e6, 1e6) },
      uAn: { value: Array.from({ length: 6 }, () => new THREE.Vector3(1e7, 0, 1)) },
    };
    const T = this.view.terrain.u;
    const make = (n, R, cross, far) => {
      const g = new THREE.InstancedBufferGeometry(),
        p = [],
        u = [],
        ix = [];
      for (let k = 0; k < cross; k++) {
        const a = (k / cross) * Math.PI,
          x = Math.cos(a) * 0.5,
          z = Math.sin(a) * 0.5,
          b = p.length / 3;
        p.push(-x, 0, -z, x, 0, z, x, 0.5, z, -x, 0.5, -z, x, 1, z, -x, 1, -z);
        u.push(0, 0, 1, 0, 1, 0.5, 0, 0.5, 1, 1, 0, 1);
        ix.push(b, b + 1, b + 2, b, b + 2, b + 3, b + 3, b + 2, b + 4, b + 3, b + 4, b + 5);
      }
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
      const a = new Float32Array(n * 4),
        rr = rngOf(far ? 91 : 17),
        side = Math.ceil(Math.sqrt(n));
      for (let i = 0; i < n; i++) {
        a[i * 4] = ((i % side) + rr()) / side;
        a[i * 4 + 1] = (((i / side) | 0) + rr()) / side;
        a[i * 4 + 2] = rr();
        a[i * 4 + 3] = rr();
      }
      g.setAttribute("iA", new THREE.InstancedBufferAttribute(a, 4));
      g.instanceCount = n;
      const m = Q.pbr
        ? new THREE.MeshStandardMaterial({ map: tx, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85 })
        : new THREE.MeshLambertMaterial({ map: tx, alphaTest: 0.42, side: THREE.DoubleSide });
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, this.uG, { tNz: T.tNz, tH: T.tH, tC: T.tC, tP: T.tP, uP: T.uP });
        s.vertexShader = s.vertexShader
          .replace(
            "#include <common>",
            `#include <common>\nattribute vec4 iA; uniform float t,uDry; uniform vec2 uC; uniform vec3 uO; uniform int uLay[9]; uniform vec4 uPush,uP; uniform vec2 uCam; uniform vec3 uAn[6]; uniform sampler2D tP; varying vec3 vT; varying float vUy; ${TER}`,
          )
          .replace("#include <uv_vertex>", "")
          .replace(
            "#include <beginnormal_vertex>",
            `const float R=${R.toFixed(1)}; vec2 b=iA.xy*R, wrel=b+R*floor((uC-b)/R+.5); vec2 off=wrel-uC; float dc=length(off); vec2 lp=uO.xy+off; ivec2 ri=ivec2(floor(lp/8192.)); int L=uLay[(ri.y+1)*3+ri.x+1]; vec2 q=lp-vec2(ri)*8192.; float S=0.,H=0.,hy=0.; vT=vec3(1.); float cell=0.; vec3 objectNormal=vec3(0.,1.,0.);
if(L>=0&&dc<R*.5){ vec2 j=(vec2(vno(q*.11),vno(q*.11+40.))-.5)*20.+(vec2(vno(q*.9),vno(q*.9+7.))-.5)*4.; float c=floor(kAt(ivec2((q+j)/16.+.5),L)/10.); vec3 sat=textureLod(tC,vec3(q/8192.,float(L)),1.).rgb; float n=vno(q*.21),e=iA.z; vec3 gr=1.65*mix(vec3(.30,.36,.13),vec3(.52,.48,.24),vno(q*.06)*.7+e*.3);
 if(c==3.){ float ln=smoothstep(.40,.52,vno(q*.022+20.)); H=mix(1.7,3.7,vno(q*.035)*.6+e*.4)*ln; S=H*.46; cell=e<.42?1.:0.; vT=mix(vec3(.66,.54,.30),vec3(.50,.47,.22),vno(q*.02+5.))*(.85+.3*e); if(ln<.1){ H=.12+.2*e; S=.5; cell=0.; vT=vec3(.62,.70,.30); } }
 else if(c==8.){ H=1.2*(.6+e); S=.9; vT=vec3(.34,.42,.16); }
 else if(c==1.||c==2.){ float k=smoothstep(.42,.62,n); H=(.35+.6*e)*k; S=.8*k; cell=e<.55?3.:0.; vT=vec3(.36,.46,.17)*(.8+.5*iA.w); }
 else if(c==0.){ H=(.22+.42*e)*smoothstep(.62,.4,n); S=.55; vT=gr; }
 else if(c==9.){ H=.4+.7*e; S=.8; vT=gr; }
 else if(c==5.){ H=(.1+.22*e)*step(.5,n); S=.45; vT=gr*.9; }
 else if(c==4.){ vec3 p=parcel(q,sat); if(p.y>.8){ if(p.x<.5){ H=.16+.1*e; S=.42; vT=vec3(.70,.60,.36); } else if(p.x<1.5){ H=.75+.35*e; S=.62; cell=2.; vT=vec3(1.); } else if(p.x<2.5){ H=.2+.12*e; S=.5; vT=vec3(.56,.80,.26); } } else if(p.y>.15){ H=.2+.2*e; S=.45; vT=gr; } }
 ${far ? "if(H<.6){H=0.;} S*=2.1; float fd=smoothstep(R*.5,R*.42,dc)*smoothstep(24.,36.,dc);" : "float fd=smoothstep(R*.5,R*.4,dc);"}
 vec2 pu=(wrel-uP.xy)/uP.z; if(max(abs(pu.x),abs(pu.y))<.5){ vec4 pw=textureLod(tP,pu+.5,0.); if(pw.g>.34||pw.r>.1) H=0.; } H*=fd; { vec2 pa=wrel-uCam.xy,ba=uPush.xy-uCam.xy; float hh=clamp(dot(pa,ba)/max(dot(ba,ba),.01),0.,1.),sd=length(pa-ba*hh); H*=mix(.16,1.,smoothstep(.9,2.6,sd)); } for(int i=0;i<6;i++){ float ad=distance(wrel,uAn[i].xy); H*=mix(.12,1.,smoothstep(uAn[i].z*.75,uAn[i].z*1.35,ad)); } if(H>.02) hy=hTri(q,L); }`,
          )
          .replace(
            "#include <begin_vertex>",
            `float an=iA.w*6.283,ca=cos(an),sa=sin(an); vec2 xz=mat2(ca,-sa,sa,ca)*position.xz*S; float k=position.y*position.y; vec2 wd=vec2(sin(t*1.3+wrel.x*.12+wrel.y*.07)+.4*sin(t*3.+wrel.x*.5),cos(t*1.1+wrel.y*.12))*H*.075; vec2 away=wrel-uPush.xy; float pd=length(away),pf=smoothstep(uPush.w+.9,uPush.w*.4,pd); xz+=wd*k+away/max(pd,.05)*pf*k*min(H,1.6)*.85; vec3 transformed=H<=.02?vec3(0.,-9999.,0.):vec3(wrel.x-modelMatrix[3].x+xz.x,hy-modelMatrix[3].y-.05+position.y*H*(1.-pf*.6),wrel.y-modelMatrix[3].z+xz.y); vMapUv=vec2((cell+.02+uv.x*.96)*.25,uv.y); vUy=position.y+cell*10.;`,
          );
        s.fragmentShader = s.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vT; varying float vUy;")
          .replace(
            "#include <map_fragment>",
            "vec4 lf=texture2D(map,vMapUv); float cl=floor(vUy/10.+.02),uy=vUy-cl*10.; vec3 tn=vT; if(cl==2.) tn=lf.r>.93&&uy>.35?vec3(.93,.76,.04):vec3(.34,.44,.14); if(cl==1.&&lf.b>.8&&uy>.62) tn=vec3(.70,.62,.50); diffuseColor*=vec4(lf.rgb*mix(lf.rgb,vec3(1.),.35)*tn*1.3*mix(.6,1.08,uy),lf.a*1.15);",
          )
          .replace(
            "#include <normal_fragment_begin>",
            "vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal; float faceDirection=1.;",
          )
          .replace(
            "#include <lights_fragment_end>",
            "#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\n{ float back=pow(max(dot(-normalize(vViewPosition),directionalLights[0].direction),0.),3.); reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*back*.35*uy; }\n#endif",
          );
      };
      m.customProgramCacheKey = () => "gr" + R;
      const o = new THREE.Mesh(g, m);
      o.frustumCulled = false;
      o.receiveShadow = true;
      this.view.scene.add(o);
      return o;
    };
    this.grass = Q.grass ? [make(Q.grass, 72, 2, 0), make((Q.grass * 0.8) | 0, 230, 2, 1)] : [];
  }
  // ---------- a half-kilometre picture of what lies on the ground here: red canals, green roads and floors, blue satellite brightness ----------
  makePaint() {
    const n = (this.pn = this.Q.paint || 1024),
      c = (this.pc = document.createElement("canvas"));
    c.width = c.height = n;
    this.pg = c.getContext("2d", { alpha: false });
    const t = (this.pt = new THREE.CanvasTexture(c));
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    t.flipY = false;
    this.view.terrain.u.tP.value = t;
    this.px = 1e9;
    this.lum = new Map();
  }
  paint(x, z, force) {
    const S = 512;
    if (!force && hyp(x - this.px, z - this.pz) < 64) return;
    const { w, pg: g, pn: n } = this;
    this.px = x = Math.round(x / 8) * 8;
    this.pz = z = Math.round(z / 8) * 8;
    const k = n / S,
      X = (v) => (v - x + S / 2) * k,
      Z = (v) => (v - z + S / 2) * k;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "#000";
    g.fillRect(0, 0, n, n);
    for (const [q, L] of this.lum) {
      const [i, j] = q.split("_").map(Number),
        a = i * 512 - 2048,
        b = j * 512 - 2560;
      if (hyp(a + 256 - x, b + 256 - z) > 900) {
        this.lum.delete(q);
        continue;
      }
      if (L.img) g.drawImage(L.img, X(a), Z(b), 512 * k + 0.5, 512 * k + 0.5);
    }
    g.globalCompositeOperation = "multiply";
    g.fillStyle = "#00f";
    g.fillRect(0, 0, n, n);
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    g.lineJoin = "round";
    const R = new Set(),
      line = (p) => {
        g.beginPath();
        for (let i = 0; i < p.length; i += 2) g.lineTo(X(p[i]), Z(p[i + 1]));
        g.stroke();
      };
    for (const r of w.roads) if (Math.abs(r.mx - x) < 256 + r.len / 2 && Math.abs(r.mz - z) < 256 + r.len / 2) R.add(r);
    g.globalCompositeOperation = "lighten";
    for (const [e, c] of [
      [4.4, "#004000"],
      [1.6, "#007800"],
      [-0.2, "#00d000"],
    ]) {
      g.strokeStyle = c;
      for (const r of R) {
        if (r.bridge) continue;
        g.lineWidth = Math.max(0.5, r.w + e * (r.kind > 4 ? 0.5 : 1)) * k;
        line(r.p);
      }
    }
    g.fillStyle = "#00c000";
    for (const T of w.tiles.values())
      for (const L of T.chunks.values()) {
        if (Math.abs(L[0].cx - x) > 530 || Math.abs(L[0].cz - z) > 530) continue;
        for (const b of L) {
          g.beginPath();
          for (let i = 0; i < b.p.length; i += 2) g.lineTo(X(b.p[i]), Z(b.p[i + 1]));
          g.fill();
        }
        for (const [a, b, c, d] of w.apron?.get(Math.floor(L[0].cx / 256) + "_" + Math.floor(L[0].cz / 256)) || []) {
          g.strokeStyle = "#00c000";
          g.lineWidth = 1.7 * k;
          line([a, b, c, d]);
        }
      }
    if (w.home) {
      g.beginPath();
      for (const q of [
        [-11.6, -17],
        [8.6, -17],
        [8.6, 24],
        [-11.6, 24],
      ]) {
        const [a, b] = w.home.at(...q);
        g.lineTo(X(a), Z(b));
      }
      g.fill();
    }
    for (const P of PAVED) {
      g.beginPath();
      for (const [a, b] of P) g.lineTo(X(a), Z(b));
      g.fill();
    }
    g.strokeStyle = "#ff0000";
    g.globalCompositeOperation = "lighter";
    g.lineCap = "butt";
    for (const o of w.water) {
      if (!o.box) {
        let a = 1e9,
          b = -1e9,
          c = 1e9,
          d = -1e9;
        for (let i = 0; i < o.p.length; i += 2) {
          a = Math.min(a, o.p[i]);
          b = Math.max(b, o.p[i]);
          c = Math.min(c, o.p[i + 1]);
          d = Math.max(d, o.p[i + 1]);
        }
        o.box = [a, b, c, d];
      }
      const B = o.box;
      if (B[0] > x + 270 || B[1] < x - 270 || B[2] > z + 270 || B[3] < z - 270) continue;
      g.lineWidth = o.hw * 2 * k;
      line(o.p);
    }
    this.pt.needsUpdate = true;
    this.view.terrain.u.uP.value.set(x, z, S, 0);
    this.view.lampMap.draw(x, z, this.view);
    for (let i = Math.floor((x + 2048 - 256) / 512); i <= Math.floor((x + 2048 + 256) / 512); i++)
      for (let j = Math.floor((z + 2560 - 256) / 512); j <= Math.floor((z + 2560 + 256) / 512); j++) {
        const q = i + "_" + j;
        if (i < 0 || j < 0 || i > 7 || j > 9 || this.lum.has(q)) continue;
        const L = {};
        this.lum.set(q, L);
        this.view
          .roofTile(i, j)
          .p.then((im) => {
            L.img = im;
            if (hyp(this.px - x, this.pz - z) < 300) this.paint(this.px, this.pz, true);
          })
          .catch(() => {});
      }
  }
  update(x, z, dt) {
    const { w, Q } = this,
      T = this.view.terrain,
      u = this.uG;
    u.uC.value.set(x, z);
    u.uCam.value.set(this.view.cam.position.x, this.view.cam.position.z);
    u.uPush.value.set(x, z, 0, this.view.pushR || 0.55);
    const i = Math.floor(x / RG),
      j = Math.floor(z / RG);
    u.uO.value.set(x - i * RG, z - j * RG, 0);
    for (let b = 0; b < 3; b++)
      for (let a = 0; a < 3; a++) u.uLay.value[b * 3 + a] = T.layer(i + a - 1, -(j + b - 1) - 1);
    this.paint(x, z, this.view.repaint);
    this.view.repaint = 0;
    if (hyp(x - this.gx, z - this.gz) < 20 && !this.dirty) return;
    this.gx = x;
    this.gz = z;
    this.dirty = 0;
    const O = (this.O ||= new THREE.Vector3());
    O.set(Math.round(x / 64) * 64, 0, Math.round(z / 64) * 64);
    for (const m of [...this.near, this.far]) m.position.copy(O);
    const Rn = Q.treeR || 105,
      Rf = Q.treeF || 440,
      cnt = this.near.map(() => 0),
      A = this.farA.array,
      C = this.farB.array,
      a0 = Math.floor((x - Rf) / 32),
      a1 = Math.floor((x + Rf) / 32),
      b0 = Math.floor((z - Rf) / 32),
      b1 = Math.floor((z + Rf) / 32);
    let nf = 0;
    const t0 = performance.now();
    let late = 0;
    const cells = [];
    for (let a = a0; a <= a1; a++)
      for (let b = b0; b <= b1; b++) {
        const d = hyp(a * 32 + 16 - x, b * 32 + 16 - z);
        if (d < Rf + 16) cells.push([d, a, b]);
      }
    cells.sort((p, q) => p[0] - q[0]);
    for (const [d, a, b] of cells) {
      if (!this.rush && !(++late & 31) && performance.now() - t0 > 5) {
        this.dirty = 1;
        if (d > Rn + 30 && nf > 0 && late > 400) break;
      }
      const L = w.forest(a, b),
        keep = d < Rn + 24 ? 1 : d > 260 ? 0.72 : 1;
      for (let q = 0; q < L.length; q++) {
        const t = L[q],
          D = hyp(t.x - x, t.z - z);
        t.y ??= w.height(t.x, t.z);
        const v = 0.8 + ((t.x * 7.3 + t.z * 3.1) & 15) * 0.022,
          r = 0.92 + ((t.x * 3.7) & 7) * 0.03;
        if (D < Rn + 12) {
          const m = this.near[t.k],
            n = cnt[t.k];
          if (n < (Q.trees || 900)) {
            const g = m.geometry.attributes,
              o = n * 4,
              P = g.iA.array,
              B = g.iB.array;
            P[o] = t.x - O.x;
            P[o + 1] = t.y - 0.08;
            P[o + 2] = t.z - O.z;
            P[o + 3] = t.s;
            B[o] = (t.x * 1.7) % TAU;
            B[o + 1] = v * r;
            B[o + 2] = v;
            B[o + 3] = v * 0.95;
            cnt[t.k]++;
          }
        }
        if (D > Rn - 2 && nf < this.farMax && (keep === 1 || ((q * 37) & 63) / 64 < keep)) {
          const o = nf * 4;
          A[o] = t.x - O.x;
          A[o + 1] = t.y - 0.1;
          A[o + 2] = t.z - O.z;
          A[o + 3] = t.s;
          C[o] = Math.min(255, v * r * 215);
          C[o + 1] = v * 215;
          C[o + 2] = v * 205;
          C[o + 3] = t.k;
          nf++;
        }
      }
    }
    this.near.forEach((m, k) => {
      const g = m.geometry;
      g.instanceCount = cnt[k];
      m.visible = cnt[k] > 0;
      for (const q of ["iA", "iB"]) {
        const at = g.attributes[q];
        at.clearUpdateRanges();
        at.addUpdateRange(0, cnt[k] * 4);
        at.needsUpdate = true;
      }
    });
    this.far.geometry.instanceCount = nf;
    for (const at of [this.farA, this.farB]) {
      at.clearUpdateRanges();
      at.addUpdateRange(0, nf * 4);
      at.needsUpdate = true;
    }
    this.stats = { near: cnt.reduce((a, b) => a + b), far: nf };
  }
}
