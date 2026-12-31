// Sun, sky colours, the hour of the day and the Himalaya on the horizon.

import * as THREE from "three";
import { HDRI } from "../render/eveningSky.js";
import { wetU } from "../render/filmLook.js";
import { HAZE } from "../render/fog.js";
import { reliefMap } from "../render/reliefMap.js";
import { clock, look, night } from "../render/sharedUniforms.js";
import { shine } from "../render/shiny.js";
import { TAU, clamp, lerp } from "./world.js";

const SUN = 5.4;
// one of each colour for the whole game: the sky is mixed again many times a second
const colours = {},
  C = (hex) => (colours[hex] ||= new THREE.Color(hex)),
  MIX = new THREE.Color(),
  AVERAGE = new Float32Array(3),
  bright = (c) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;

export const Sky = {
  // ---------- sky and the real horizon ----------
  makeSky() {
    const u = (this.skyU = {
      uClOn: { value: 0 },
      uClT: { value: null },
      uClM: { value: new THREE.Matrix4() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) },
      top: { value: new THREE.Color("#3b78b8") },
      hor: { value: new THREE.Color("#cfd8dc") },
      sunC: { value: new THREE.Color("#fff1d0") },
      uNight: night,
      t: clock,
      fogK: { value: new THREE.Vector2(1e-4, 180) },
      uMist: { value: 0 },
      uSky: {
        value: (this.skyT = new THREE.DataTexture(
          new Uint16Array(48 * 24 * 4),
          24,
          48,
          THREE.RGBAFormat,
          THREE.HalfFloatType,
        )),
      },
      uTw: { value: 1 },
      uCov: { value: 0 },
      tRelief: { value: this.gfx.own(reliefMap()) },
      uRelief: { value: this.gfx.fx.relief },
    });
    this.skyT.minFilter = this.skyT.magFilter = THREE.LinearFilter;
    const dome = (this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(200000, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: u,
        vertexShader:
          "varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: `varying vec3 d; uniform vec3 sunDir,top,hor,sunC; uniform float uNight,t,uMist,uTw,uCov,uClOn; uniform sampler2D uSky,uClT; uniform highp mat4 uClM; ${HDRI}
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){float a=0.,s=.5;for(int i=0;i<5;i++){a+=s*n(p);p=mat2(1.62,1.18,-1.18,1.62)*p+7.;s*=.5;}return a;}
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.); float mu=max(dot(v,sunDir),0.); vec3 c=mix(hor,top,pow(y,.5)); { float az=length(v.xz)*length(sunDir.xz); az=az>1e-4?acos(clamp(dot(v.xz,sunDir.xz)/az,-1.,1.))/3.14159:.5; vec3 s=texture2D(uSky,vec2(az*(23./24.)+.5/24.,sqrt(y)*(47./48.)+.5/48.)).rgb; c=mix(c,mix(s,hor,.45*exp(-y*16.)),uTw); } // real scattering of sunlight in air (scripts/textures/sky.py)
      if(uHdr.x>.004) c=mix(c,hdri(tDusk,v,uHdr.w)*uHdr.z,uHdr.x*smoothstep(0.,.05,v.y)); // the photographed dusk, turned so that its sun is ours
      float cl=1.-uCov*uCov; c+=sunC*(pow(mu,1800.)*26.+pow(mu,220.)*.55+pow(mu,24.)*.3+pow(mu,5.)*.1)*(1.-uNight)*cl;
      if(v.y>.012){ vec2 p=v.xz/(v.y+.14); vec2 q=p*1.05+vec2(t*.0035,t*.0014); vec4 C3=vec4(0.); float a=0.,k=0.; if(uClOn>0.){ highp vec4 cp=uClM*vec4(v*50000.,0.); C3=textureLod(uClT,cp.xy/max(cp.w,1e-3)*.5+.5,0.)*uClOn; } if(uClOn<1.){ a=fb(q*1.9+fb(q*3.1)*.4); k=smoothstep(mix(.53,.2,uCov),mix(.66,.52,uCov),a)*(1.-uClOn); } vec2 sd=normalize(sunDir.xz+1e-4)*.16; float a2=fb((q+sd*.6)*1.9+fb((q+sd*.6)*3.1)*.4), lit=clamp(.55+(a-a2)*4.2,0.,1.), th=smoothstep(.5,1.,a); vec3 sk=mix(hor,top,.45)*.8; vec3 cc=mix(sk*(1.-.25*th),mix(vec3(1.),sunC,.75)*(.55+.75*max(hor.r,.15)),lit*(1.-.55*th)*cl+.12)*mix(vec3(1.),vec3(.1,.115,.16),uNight)+sunC*(pow(mu,9.)*.9*(1.-th)+pow(mu,60.)*1.4*(1.-k))*(1.-uNight)*cl; c=mix(c,cc,k*mix(.86,.97,uCov)*smoothstep(.01,.16,v.y)); if(C3.a>0.) k=max(k,C3.a); float ci=smoothstep(.52,.9,fb(vec2(p.x*.5+p.y*.22,p.y*2.1)*.7+3.))*.25; c=mix(c,vec3(1.)*mix(1.,.08,uNight),ci*(1.-k)*cl*smoothstep(.05,.4,v.y)); vec2 gp=v.xz/(v.y+.4)*210.,g=floor(gp); float sr=h(g+3.),tw=.75+.25*sin(t*(2.+sr*5.)+sr*40.); c+=step(.9965,h(g))*uNight*(1.-k)*smoothstep(.42,.05,length(fract(gp)-.5-(vec2(h(g+1.),h(g+2.))-.5)*.3))*mix(vec3(1.,.86,.7),vec3(.8,.9,1.),h(g+5.))*(.25+1.1*sr*sr*sr)*tw; float m=dot(v,normalize(vec3(-.35,.62,.45))); c+=uNight*(smoothstep(.99955,.9997,m)*vec3(1.,.97,.88)*(.75+.25*n(v.xz*160.))+pow(max(m,0.),260.)*.18); c=c*(1.-C3.a)+C3.rgb; }
      if(uHdr.y>.004) c=mix(c,hdri(tStorm,v,0.)*uHdr.z,uHdr.y*smoothstep(0.,.08,v.y));
      c=mix(c,hor,uMist*(1.-smoothstep(.0,.42,y))); gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
      }`,
      }),
    ));
    this.gfx.own(this.skyT);
    this.gfx.ownMesh(dome).renderOrder = -9;
    dome.frustumCulled = false;
    this.bg.add(dome);
    this.hillG = new THREE.BufferGeometry();
    this.hills = new THREE.Mesh(
      this.hillG,
      new THREE.ShaderMaterial({
        fog: false,
        uniforms: u,
        vertexShader: `attribute vec3 color; varying vec3 vc,vn,vw; varying float vFold; uniform sampler2D tRelief; uniform float uRelief;
      void main(){ vc=color; vn=normal; vec4 w=modelMatrix*vec4(position,1.); float d=distance(w.xz,cameraPosition.xz),alt=w.y+d*d/14863000.; vFold=smoothstep(260.,1300.,alt); // the plain stays flat, the hills get crests and gullies
        w.y+=(textureLod(tRelief,w.xz/7300.,0.).r*.65+textureLod(tRelief,w.xz/2100.,0.).r*.35-.55)*2.*uRelief*vFold*(1.+alt/4000.); vw=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
        fragmentShader: `varying vec3 vc,vn,vw; varying float vFold; uniform sampler2D tRelief; uniform vec3 sunDir,top,hor,sunC; uniform vec2 fogK; uniform float uNight; ${HAZE}
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){ vec3 N=normalize(vn); float r=n(vw.xz*.0011)+.5*n(vw.xz*.0037)+.25*n(vw.xz*.011); vec2 fall=(texture2D(tRelief,vw.xz/7300.).gb-.5)*1.1+(texture2D(tRelief,vw.xz/2100.).gb-.5)*.9+(texture2D(tRelief,vw.xz/610.).gb-.5)*.5; N=normalize(N-vec3(fall.x,0.,fall.y)*(.35+1.5*vFold)); float l=max(dot(N,sunDir),0.)*1.7+.3; float dist=distance(vw,cameraPosition),alt=vw.y+dist*dist/14863000.; vec3 c=vc*(.75+.4*r); float sn=smoothstep(4300.,5300.,alt+(r-.8)*900.-N.y*300.); c=mix(c,vec3(.93,.95,1.),sn); c*=l*mix(vec3(1.),sunC,.6)*mix(1.,.07,uNight); vec3 fc=mix(hor,mix(hor,top,.45),smoothstep(300.,5200.,alt)); c=hazeOf(c,fc,fogK.x,fogK.y,dist,vw.y,cameraPosition.y); c=mix(c,fc,1.-exp(-dist/95000.)); gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
      }`,
      }),
    );
    this.gfx.ownMesh(this.hills).frustumCulled = false;
    this.hills.renderOrder = -5;
    this.bg.add(this.hills);
    this.hx = 1e9;
  },

  ridge(x, z) {
    // the land beyond the loaded regions, out to the Himalaya, with the curve of the earth
    this.hx = x;
    this.hz = z;
    const NA = this.gfx.fx.ridge,
      R = [
        4600, 5200, 5800, 6500, 7300, 8200, 9400, 11200, 13400, 16000, 19000, 22500, 26500, 31000, 36000, 42000, 48000,
        55000, 62000, 69000, 76000, 84000, 92000, 101000, 112000, 126000, 142000,
      ],
      NR = R.length,
      p = new Float32Array(NA * NR * 3),
      c = new Uint8Array(NA * NR * 3),
      ix = [];
    const cs = [
      [104, 116, 78],
      [70, 92, 60],
      [98, 108, 96],
      [128, 122, 116],
    ];
    for (let a = 0; a < NA; a++)
      for (let j = 0; j < NR; j++) {
        const A = (a / NA) * TAU,
          k = (a * NR + j) * 3,
          X = x + Math.sin(A) * R[j],
          Z = z - Math.cos(A) * R[j],
          h = this.w.farH(X, Z);
        p[k] = X - x;
        p[k + 1] = h - (R[j] * R[j]) / 14863000 - (j < 7 ? 26 : 6);
        p[k + 2] = Z - z;
        const q = h > 3400 ? cs[3] : h > 2300 ? cs[2] : h > 380 ? cs[1] : cs[0];
        c.set(q, k);
        if (j < NR - 1) {
          const b = (a + 1) % NA,
            m = a * NR + j,
            s = b * NR + j;
          ix.push(m, m + 1, s, s, m + 1, s + 1);
        }
      }
    const g = this.hillG;
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("color", new THREE.BufferAttribute(c, 3, true));
    g.setIndex(ix);
    g.computeVertexNormals();
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    this.hills.material.side = THREE.DoubleSide;
    this.hills.position.set(x, 0, z);
    this.hills.updateMatrixWorld();
  },

  realSky(el) {
    // the sky for this height of the sun, taken from the baked table and exposed the way an eye would; it also colours the haze and the sunlight
    const D = this.w.W.sky,
      u = this.skyU,
      tw = (u.uTw.value = clamp((el + 0.03) / 0.1, 0, 1));
    if (!D || !tw) return void (u.uTw.value = 0);
    const q = (this.skyQ ||= new Uint16Array(D, 0, 40 * 48 * 24 * 3)),
      sun = (this.skySun ||= new Float32Array(D, 40 * 48 * 24 * 6, 120)),
      e = clamp(((el * 57.2958 + 12) / 72) ** (1 / 1.6) * 39, 0, 38.999),
      i = e | 0,
      f = e - i,
      n = 48 * 24 * 3,
      d = this.skyT.image.data,
      H = u.hor.value,
      T = u.top.value,
      k = bright(H) * 0.5 + bright(T) * 0.6,
      half = THREE.DataUtils.toHalfFloat,
      a = AVERAGE.fill(0);
    for (let j = 0; j < n; j++) {
      const x = q[i * n + j] / 65535,
        y = q[i * n + n + j] / 65535,
        v = Math.min(9, (x * x * (1 - f) + y * y * f) * 40 * k),
        r = (j / 72) | 0;
      if (r > 3 && r < 12) a[j % 3] += v / 192;
      d[((j / 3) | 0) * 4 + (j % 3)] = half(v);
    }
    this.skyT.needsUpdate = true;
    H.lerp(MIX.setRGB(a[0], a[1], a[2]), 0.5 * tw * (1 - u.uMist.value * 0.75));
    const c = a;
    for (let j = 0; j < 3; j++) c[j] = (sun[i * 3 + j] * (1 - f) + sun[i * 3 + 3 + j] * f) / sun[90 + j];
    const m = Math.max(c[0], c[1], c[2]) || 1;
    u.sunC.value.lerp(MIX.setRGB(Math.max(c[0] / m, 1), Math.max(c[1] / m, 0.42), Math.max(c[2] / m, 0.16)), 0.75 * tw);
  },

  setTime(h) {
    // hours 0-24; lat 27.7 N, late December: the noon sun stands 39 degrees high
    const ov = this.overcast || 0;
    if (Math.abs(h - (this.lastH ?? -9)) < 0.0015 && Math.abs(ov - (this.lastO ?? -9)) < 0.01 && !this.bolt) return;
    this.lastH = h;
    this.lastO = ov;
    const a = ((h - 12.1) / 24) * TAU,
      dec = (-23.4 * Math.PI) / 180,
      lat = (27.7 * Math.PI) / 180,
      dir = this.skyU.sunDir.value
        .set(
          -Math.cos(dec) * Math.sin(a),
          Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(a),
          Math.sin(lat) * Math.cos(dec) * Math.cos(a) - Math.cos(lat) * Math.sin(dec),
        )
        .normalize();
    const d = clamp((dir.y + 0.13) / 0.34, 0, 1),
      dusk = clamp(1 - Math.abs(dir.y - 0.06) / 0.24, 0, 1);
    night.value = 1 - clamp((dir.y + 0.19) / 0.15, 0, 1);
    const mist = (this.skyU.uMist.value = Math.exp(-(((h - 7.1) / 1.25) ** 2)));
    this.skyU.top.value.copy(C("#0a1430")).lerp(C("#2f74c4"), d);
    this.skyU.hor.value
      .copy(C("#1d2842"))
      .lerp(C("#c3d6e6"), d)
      .lerp(C("#e2a478"), dusk * 0.4 * clamp(d + 0.35, 0, 1));
    this.skyU.sunC.value.copy(C("#fff1d6")).lerp(C("#ff9448"), dusk);
    this.realSky(Math.asin(dir.y));
    {
      const u = this.skyU,
        k = ov * ov * 0.85,
        H = u.hor.value,
        T = u.top.value,
        l = H.r * 0.3 + H.g * 0.5 + H.b * 0.2;
      u.uCov.value = ov;
      H.lerp(MIX.setRGB(l * 0.62, l * 0.66, l * 0.7), k);
      T.lerp(MIX.setRGB(l * 0.34, l * 0.38, l * 0.43), k);
      u.uTw.value *= 1 - k;
      if (this.bolt) {
        H.lerp(C("#cfdcff"), this.bolt * 0.6);
        T.lerp(C("#aebfe8"), this.bolt * 0.5);
      }
    }
    const S = this.scene;
    S.fog.color.copy(this.skyU.hor.value);
    this.clearAir = S.fog.near = lerp(2.1e-4, 1.1e-3, mist); // the controller adds what the evening and the rain bring
    const up = dir.y > -0.01;
    this.sun.color.copy(up ? this.skyU.sunC.value : C("#8fa9d8"));
    this.sun.intensity = up
      ? SUN * clamp(dir.y * 6.5 + 0.05, 0.04, 1) ** 0.8 * (1 - mist * 0.4) * (1 - ov * ov * 0.93)
      : 0.8;
    this.sunDir ||= new THREE.Vector3();
    if (up) this.sunDir.copy(dir);
    else this.sunDir.set(-0.35, 0.72, 0.45).normalize();
    this.hemi.intensity = lerp(look.pbr ? 1.35 : 1.55, 1.5, d);
    this.hemi.color.copy(C(look.pbr ? "#6d88be" : "#88a4d6")).lerp(C("#e2ecf6"), d);
    this.hemi.groundColor.copy(C(look.pbr ? "#343646" : "#4a5064")).lerp(C("#8f8266"), d);
    if (look.pbr) {
      this.hemi.intensity *= lerp(0.62, 0.34, d);
      S.environmentIntensity = lerp(0.85, 0.68, d) * (1 + 1.6 * (this.bolt || 0));
    } /* by day the sky picture gives most of the soft light; at night people between two lamps need more of it */
    wetU.uSkT.value.copy(this.skyU.top.value);
    wetU.uSkH.value.copy(this.skyU.hor.value);
    this.bgSun.color.copy(this.sun.color);
    this.bgSun.intensity = this.sun.intensity;
    this.bgSun.position.copy(this.sunDir).multiplyScalar(1000);
    this.bgHemi.color.copy(this.hemi.color);
    this.bgHemi.groundColor.copy(this.hemi.groundColor);
    this.bgHemi.intensity = lerp(0.8, 1.5, d);
    this.terrain?.u.uW.value.copy(C("#0b1a1e")).lerp(C("#4c6460"), d);
    this.canalMat?.color.copy(C("#0b1512")).lerp(C("#44574a"), d);
    if (look.pbr && (this.envT === undefined || Math.abs(h - this.envT) > 0.4 || Math.abs(ov - this.envO) > 0.14)) {
      this.envT = h;
      this.envO = ov;
      this.pm ||= this.gfx.own(new THREE.PMREMGenerator(this.renderer));
      const o = this.env,
        E = (this.envS ||= (() => {
          const s = new THREE.Scene(),
            m = this.dome.clone();
          m.material = m.material.clone();
          m.material.uniforms = this.skyU;
          const g = new THREE.Mesh(
            new THREE.CircleGeometry(190000, 20).rotateX(-Math.PI / 2),
            new THREE.MeshBasicMaterial({ color: 0x6d6a50, fog: false }),
          );
          g.position.y = -4000;
          s.add(this.gfx.ownMesh(m), this.gfx.ownMesh(g));
          s.userData.g = g;
          return s;
        })());
      E.userData.g.material.color.copy(C("#101410")).lerp(C("#77735a"), d);
      const cl = this.skyU.uClOn.value,
        { x: dusk, y: storm } = this.skyU.uHdr.value;
      this.skyU.uClOn.value = this.skyU.uHdr.value.x = this.skyU.uHdr.value.y = 0;
      this.env = this.pm.fromScene(E, 0.02, 10, 300000);
      this.skyU.uClOn.value = cl;
      this.skyU.uHdr.value.x = dusk;
      this.skyU.uHdr.value.y = storm;
      this.gfx.drop(o);
      this.gfx.own(this.env);
    }
    const lit = this.gfx.sky.step(this.skyU, this.env?.texture, ov, this.gfx.rain, !!this.bolt);
    if (look.pbr) S.environment = lit;
    else if (lit) shine(lit, lerp(0.35, 0.8, d));
  },
};
