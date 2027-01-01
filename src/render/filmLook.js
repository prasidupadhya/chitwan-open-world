// The look of the picture: film curve, eyes that adapt to the light, wet streets and their mirror.
import * as THREE from "three";
import { dry } from "./dampSurfaces.js";
const S = THREE.ShaderChunk;
// fewer samples than pixels would pick blurrier texture levels: read them as finely as the full picture does (set once, before the first shader)
S.common = "#ifndef LODB\n#define LODB 0.\n#define LODG 1.\n#endif\n" + S.common;
S.map_fragment = S.map_fragment.replace("texture2D( map, vMapUv )", "texture2D( map, vMapUv, LODB )");
export const finer = (share) => {
  S.common = `#define LODB ${Math.log2(share).toFixed(2)}\n#define LODG ${share.toFixed(2)}\n` + S.common;
};
// AgX film curve (Troy Sobotka; numbers as in three.js) with a little more contrast and colour, warm lights and cool shadows
S.tonemapping_pars_fragment = S.tonemapping_pars_fragment.replace(
  "vec3 CustomToneMapping( vec3 color ) { return color; }",
  `vec3 CustomToneMapping( vec3 color ) {
  const mat3 I=mat3(vec3(0.856627153315983,0.137318972929847,0.11189821299995),vec3(0.0951212405381588,0.761241990602591,0.0767994186031903),vec3(0.0482516061458583,0.101439036467562,0.811302368396859));
  const mat3 O=mat3(vec3(1.1271005818144368,-0.1413297634984383,-0.14132976349843826),vec3(-0.11060664309660323,1.157823702216272,-0.11060664309660294),vec3(-0.016493938717834573,-0.016493938717834257,1.2519364065950405));
  const mat3 A=mat3(vec3(0.6274,0.0691,0.0164),vec3(0.3293,0.9195,0.0880),vec3(0.0433,0.0113,0.8956)), B=mat3(vec3(1.6605,-0.1246,-0.0182),vec3(-0.5876,1.1329,-0.1006),vec3(-0.0728,-0.0083,1.1187));
  color=A*(color*toneMappingExposure); color=I*color; color=clamp((log2(max(color,1e-10))+12.47393)/16.5,0.,1.); vec3 x=color,x2=x*x,x4=x2*x2; color=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;
  color=pow(max(color,0.),vec3(1.26)); float l=dot(color,vec3(.2126,.7152,.0722)); color=l+(color-l)*1.32; color+=mix(vec3(-.006,.0,.014),vec3(.018,.006,-.022),smoothstep(.05,.75,l))*smoothstep(0.,.06,l);
  color=O*color; color=pow(max(vec3(0.),color),vec3(2.2)); color=B*color; return clamp(color,0.,1.); }`,
);
// ---------- wet ground ----------
// the random pattern of the ground, worked out once into a small picture: one look instead of four calculations for each layer and pixel
export const tNz = (() => {
  const n = 256,
    d = new Uint8Array(n * n),
    f = (v) => v - Math.floor(v);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let a = f(x * 0.1031),
        b = f(y * 0.1031),
        c = f(x * 0.1031);
      const q = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
      a += q;
      b += q;
      c += q;
      d[y * n + x] = f((a + b) * c) * 255.99;
    }
  const t = new THREE.DataTexture(d, n, n, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return { value: t };
})();
// the same numbers for the wheels: where the road shows a puddle, 0 to 1 (pudOf below)
const nzAt = (x, y) => tNz.value.image.data[(y & 255) * 256 + (x & 255)] / 255,
  wnAt = (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      f = (x - i) ** 2 * (3 - 2 * (x - i)),
      g = (y - j) ** 2 * (3 - 2 * (y - j));
    return (
      (nzAt(i, j) * (1 - f) + nzAt(i + 1, j) * f) * (1 - g) + (nzAt(i, j + 1) * (1 - f) + nzAt(i + 1, j + 1) * f) * g
    );
  };
export function puddleAt(x, z, low, wet) {
  let a = 0.8 * x - 0.6 * z,
    b = 0.6 * x + 0.8 * z;
  const u = (wnAt(a * 0.35 + 9, b * 0.35 + 9) - 0.5) * 3.4,
    v = (wnAt(a * 0.35 + 41, b * 0.35 + 41) - 0.5) * 3.4;
  a += u;
  b += v;
  const h =
      wnAt(a * 0.21 + 3, b * 0.21 + 3) * 0.6 + wnAt(a * 0.63, b * 0.63) * 0.28 + wnAt(a * 2.1, b * 2.1) * 0.12 + low,
    k = Math.min(1, Math.max(0, (h - (0.95 + (0.63 - 0.95) * wet)) / 0.1));
  return k * k * (3 - 2 * k);
}
export const wetU = {
  tNz,
  uWet: { value: 0 },
  uRain: { value: 0 },
  uMir: { value: null },
  uMirM: { value: new THREE.Matrix4() },
  uMirY: { value: new THREE.Vector4(0, 0, 0, 0) },
  uClk: { value: 0 },
  uSkT: { value: new THREE.Color() },
  uSkH: { value: new THREE.Color() },
  uLast: { value: null },
  uLastM: { value: new THREE.Matrix4() },
  uLastOn: { value: 0 },
  uOwn: { value: new THREE.Vector4() },
  uOwnV: { value: new THREE.Vector3() },
}; // uMirY: height of the mirror, on/off
export const NOISE = `float wh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}`;
export const NZ = "#ifndef NZ_\n#define NZ_\nuniform highp sampler2D tNz;\n#endif\n",
  LOOK = "{ vec2 i=floor(p),f=p-i; return textureLod(tNz,(i+f*f*(3.-2.*f)+.5)/256.,0.).r; }";
export const WET = `${NZ}${NOISE.replace(/float wn\(vec2 p\)\{[\s\S]*?f\.y\);\}/, "float wn(vec2 p)" + LOOK)}
uniform float uWet,uRain,uClk,uLastOn; uniform vec3 uSkT,uSkH,uOwnV; uniform sampler2D uMir,uLast; uniform highp mat4 uMirM,uLastM; uniform vec4 uMirY,uOwn;
// Reflection in screen space: follow the mirrored line of sight through the last picture until something stands in its way. rgb what is seen, a how sure. (After "seen" in Open City Streets, MIT.)
vec4 seen(vec3 w,vec3 r,float rough){ if(uLastOn<.5) return vec4(0.); vec3 o=w-uOwn.xyz; w-=uOwnV*(1.-smoothstep(uOwn.w+2.,uOwn.w+7.,length(o.xz))); /* close to you the road carries your own mirror image along */
  highp vec4 a=uLastM*vec4(w,1.),b=uLastM*vec4(r,0.); float sure=smoothstep(-.35,.1,b.w); if(sure<=0.||a.w<=0.) return vec4(0.); float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),t0=0.,off=.001,t=0.,H=float(textureSize(uLast,0).y),t1=clamp(1.9*a.w/(max(r.y,.02)*H),.24,14.); /* the first look lies a pixel and a half above the road, or the road would find itself */ vec3 s=vec3(0.); bool met=false;
  for(int i=0;i<17&&!met;i++){ t=t1*exp2(.5*(float(i)+n)); highp vec4 p=a+b*t; vec3 q=vec3(p.xy/p.w*.5+.5,p.w); if(p.w<.2||any(greaterThan(abs(q.xy-.5),vec2(.5)))) break; float z=textureLod(uLast,q.xy,0.).a,h=p.w-z,deep=(t-t0)*(.6+abs(b.w))+(t<3.?1.2:.3); s=q; if(h>.006*z&&h<deep){ met=true; t=mix(t0,t,off/(off+h)); p=a+b*t; s=vec3(p.xy/p.w*.5+.5,p.w); } else { off=max(-h,.001); t0=t; } }
  if(s.z<=0.) return vec4(0.); vec2 e=smoothstep(vec2(0.),vec2(.07,.06),min(s.xy,1.-s.xy)); sure*=e.x*e.y*(1.-smoothstep(.62,.97,s.y))*(met?1.:smoothstep(4.,70.,t0)); /* towards the upper edge the plain sky takes over slowly, or a seam runs across the road */ if(sure<=0.) return vec4(0.);
  float wide=min(1.2*rough*rough*t/s.z,.3); if(wide*H<2.) return vec4(textureLod(uLast,s.xy,0.).rgb,sure); float l=log2(1.+wide*H*.3),W=0.; vec3 c=vec3(0.); for(int k=-2;k<=2;k++){ float g=exp(-.4*float(k*k)); c+=g*textureLod(uLast,vec2(s.x,clamp(s.y+wide*float(k)*.5,.002,.998)),l).rgb; W+=g; } return vec4(c/W,sure); }
float pudOf(vec2 p,float low){ p=mat2(.8,.6,-.6,.8)*p; p+=(vec2(wn(p*.35+9.),wn(p*.35+41.))-.5)*3.4; float a=wn(p*.21+3.)*.6+wn(p*.63)*.28+wn(p*2.1)*.12+low; return smoothstep(.0,.1,a-mix(.95,.63,uWet)); }
vec2 ripple(vec2 p){ vec2 r=vec2(0.); if(uRain>.02) for(int k=0;k<2;k++){ vec2 q=p*(2.2+float(k)*1.3)+float(k)*7.3,c=floor(q); float s=wh(c+floor(uClk*1.7+wh(c)*9.)),a=fract(uClk*1.7+wh(c)*9.); if(s<uRain*.8){ vec2 d=fract(q)-.5-(vec2(wh(c+3.),wh(c+5.))-.5)*.5; float l=length(d),w=sin((l-a*.5)*46.)*smoothstep(.09,0.,abs(l-a*.5))*(1.-a); r+=d/max(l,.02)*w*.13; } } return r; }
vec3 mirror(vec3 wp,vec2 off,float rough){ vec3 rv=reflect(normalize(wp-cameraPosition),vec3(0.,1.,0.)); float cv=smoothstep(.45,.75,wn(rv.xz/(rv.y+.25)*2.3+off*9.)*.65+wn(rv.xz/(rv.y+.25)*6.)*.35); vec3 sky=mix(mix(uSkH*.8,uSkT,pow(clamp(rv.y,0.,1.),.5)),uSkH*1.05,cv*.6*(1.-rough));
  if(uLastOn>.5||uMirY.y<.5) sky*=mix(.34+.3*clamp(rv.y*1.6,0.,1.),1.,smoothstep(.25,.6,rv.y)*uLastOn); /* without a full mirror: houses stand all round, so low views see walls, not sky */
  if(uMirY.y>.5){ vec4 q=uMirM*vec4(wp.x,uMirY.x,wp.z,1.); vec2 u=q.xy/q.w+off; float e=smoothstep(-.12,-.02,min(min(u.x,1.-u.x),min(u.y,1.-u.y))); vec4 c=textureLod(uMir,clamp(u,.002,.998),rough*6.); sky=mix(sky,c.rgb,e*(1.-smoothstep(.8,2.2,abs(wp.y-uMirY.x)))); }
  if(uLastOn>.5){ rv=normalize(rv+vec3(off.x,0.,off.y)*2.); vec4 h=seen(wp,rv,rough); sky=mix(sky,h.rgb,h.a*(rough>.3?.55:1.)); } /* what the last picture knows is sharper than a small mirror */ return sky; }`;
export class Mirror {
  // the houses, trees and people seen upside down in the puddles. `every`: drawn once in so many pictures, `reach`: metres
  constructor(view, { size: w, every, reach }) {
    this.v = view;
    this.w = w;
    this.every = every;
    this.reach = reach;
    this.rt = new THREE.WebGLRenderTarget(w, ((w * 9) / 16) | 0, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    this.cam = new THREE.PerspectiveCamera();
    this.bgCam = new THREE.PerspectiveCamera();
    this.P = new THREE.Vector3();
    this.F = new THREE.Vector3();
    this.U = new THREE.Vector3();
    this.Q = new THREE.Quaternion();
    this.pl = new THREE.Plane();
    this.k = new THREE.Vector4();
    this.q = new THREE.Vector4();
    wetU.uMir.value = this.rt.texture;
    this.hid = []; // what is left out of the mirror while it is drawn
    this.off = (o) => {
      if (!o?.visible) return;
      o.visible = false;
      this.hid.push(o);
    };
    this.n = 0;
  }
  step(y) {
    if (this.n++ % this.every === 0) this.render(y);
  }
  dispose() {
    this.rt.dispose();
    wetU.uMir.value = null;
    wetU.uMirY.value.y = 0;
  }
  render(y) {
    const v = this.v,
      c = v.cam,
      m = this.cam,
      R = v.renderer,
      P = this.P.setFromMatrixPosition(c.matrixWorld),
      F = c.getWorldDirection(this.F),
      U = this.U.set(0, 1, 0).applyQuaternion(c.getWorldQuaternion(this.Q));
    if (P.y - y < 0.15) return void (wetU.uMirY.value.y = 0);
    m.position.set(P.x, 2 * y - P.y, P.z);
    m.up.set(U.x, -U.y, U.z);
    m.lookAt(P.x + F.x, 2 * y - P.y - F.y, P.z + F.z);
    m.projectionMatrix.copy(c.projectionMatrix);
    m.near = c.near;
    m.far = c.far;
    m.fov = c.fov;
    m.updateMatrixWorld(true);
    m.matrixWorldInverse.copy(m.matrixWorld).invert();
    wetU.uMirM.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(m.projectionMatrix)
      .multiply(m.matrixWorldInverse);
    wetU.uMirY.value.set(y, 1, 0, 0);
    const b = this.bgCam;
    b.fov = c.fov;
    b.aspect = c.aspect;
    b.near = 400;
    b.far = 260000;
    b.updateProjectionMatrix();
    b.position.copy(m.position);
    b.quaternion.copy(m.quaternion);
    b.updateMatrixWorld(true);
    {
      const pl = this.pl.setComponents(0, 1, 0, -y - 0.02).applyMatrix4(m.matrixWorldInverse),
        k = this.k.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant),
        e = m.projectionMatrix.elements,
        q = this.q.set((Math.sign(k.x) + e[8]) / e[0], (Math.sign(k.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
      k.multiplyScalar(2 / k.dot(q));
      e[2] = k.x;
      e[6] = k.y;
      e[10] = k.z + 1;
      e[14] = k.w;
      m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    } // nothing below the water is drawn
    v.mirrorHide(this.off, this.reach);
    const t = R.getRenderTarget(),
      s = R.shadowMap.needsUpdate,
      ac = R.autoClear;
    R.shadowMap.needsUpdate = false;
    R.autoClear = false;
    const cl = v.skyU.uClOn.value;
    v.skyU.uClOn.value = 0;
    R.setRenderTarget(this.rt);
    R.clear();
    v.dome.position.copy(m.position);
    const w0 = wetU.uMirY.value.y;
    wetU.uMirY.value.y = 0;
    const keep = wetU.uMir.value;
    wetU.uMir.value = null;
    R.render(v.bg, b);
    R.clearDepth();
    R.render(v.scene, m);
    v.skyU.uClOn.value = cl;
    wetU.uMir.value = keep;
    wetU.uMirY.value.y = w0;
    R.setRenderTarget(t);
    R.shadowMap.needsUpdate = s;
    R.autoClear = ac;
    for (const o of this.hid) o.visible = true;
    this.hid.length = 0;
  }
}
// ---------- the road: worn, dusty, patched; wet when it has rained ----------
export function roadMat(m, kind) {
  // kind 0 asphalt, 1 earth
  dry(m);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, wetU);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRw; varying float vEd; varying vec2 vRu;")
      .replace(
        "#include <uv_vertex>",
        "#include <uv_vertex>\n{ vMapUv=(mat3(modelMatrix)*position).xz*.16; vRu=vec2(uv.x,normal.y*24.); }",
      )
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal=vec3(0.,1.,0.); vEd=normal.x;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRw=(modelMatrix*vec4(position,1.)).xyz;");
    s.fragmentShader = s.fragmentShader
      // one place for all three pictures: privacy browsers only let eight values through to here
      .replace(
        "#include <uv_pars_fragment>",
        "#include <uv_pars_fragment>\n#define vBumpMapUv vMapUv\n#define vRoughnessMapUv vMapUv",
      )
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vRw; varying float vEd; varying vec2 vRu; float pud=0.,wetK=0.,polish=0.,iron=0.; vec3 orm=vec3(1.,1.,0.);\n${WET}`,
      )
      .replace(
        "#include <map_fragment>",
        `
float ed=abs(vEd), nz=wn(vRw.xz*1.9)*.6+wn(vRw.xz*6.3)*.4, far=smoothstep(18.,70.,length(vRw-cameraPosition)); float gr=wh(floor(vRw.xz*38.))*.6+wh(floor(vRw.xz*90.))*.4; if(ed>.79+.16*nz+.13*gr*(1.-far)&&far<.95) discard; /* the edge crumbles into gravel */
float big=wn(vRw.xz*.045), mid=wn(vRw.xz*.31+17.), fine=wn(vRw.xz*13.)*.5+wn(vRw.xz*31.)*.5; vec3 tx=texture2D(map,vMapUv).rgb, tb=textureLod(map,vMapUv,6.).rgb; float crk=${kind ? ".9" : "mix(.22,.95,smoothstep(.55,.8,mid))"}; vec3 det=mix(tb,tx,crk);
${
  kind
    ? "diffuseColor.rgb*=det*(.82+.36*big)*(.9+.2*fine);"
    : `float dust=clamp(smoothstep(.62,1.,ed+.18*(nz-.5))*.85+smoothstep(.5,.85,big)*.3+.12*mid,0.,1.); diffuseColor.rgb*=det*vec3(1.86,1.78,1.64)*(.86+.28*mid)*(.93+.14*fine); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.285,.225)*(.8+.4*nz),dust*.62); vec2 pc=floor(vRw.xz/vec2(5.3,3.7)+wn(vRw.xz*.2)*.4); if(wh(pc)>.94) diffuseColor.rgb*=.86;
if(vRu.y<20.&&vRu.y>2.2){ // what a driver sees: wheel tracks, oil between them, repairs with a sealed rim, tar joints, iron covers
 float hw=vRu.y,al=vRu.x,ac=vEd*hw,nl=max(1.,floor(hw*2./3.3+.5)),lp=(ac+hw)/(2.*hw)*nl,ln=floor(lp),q=lp-ln,lw=2.*hw/nl,px=max(fwidth(al)+fwidth(ac),.004),nw=wn(vec2(al*.6,ln*7.))-.5,vis=1.-smoothstep(.25,1.4,px);
 float tr=exp(-pow((abs(q-.5)-.235+nw*.03)*lw/.27,2.)),oil=exp(-pow((q-.5+nw*.05)*lw/.24,2.))*(.4+.8*wn(vec2(al*.16,ln+3.))); polish=tr*(1.-smoothstep(.8,.95,ed)); diffuseColor.rgb*=1.+.13*polish-.2*oil*(1.-smoothstep(.75,.9,ed));
 float c1=floor(al/9.),h1=wh(vec2(c1,ln+floor(hw*9.))),h2=wh(vec2(c1+31.,ln)),h3=wh(vec2(c1,ln+57.)); if(h1>.72){ vec2 c=vec2((c1+.5)*9.+(h2-.5)*4.,.5*lw+(h3-.5)*lw*.35),hs=vec2(.6+1.7*h3,lw*(.18+.26*h2)),dd=abs(vec2(al,q*lw)-c)-hs; float dst=max(dd.x,dd.y)+(wn(vRw.xz*3.)-.5)*.06+(wn(vRw.xz*17.)-.5)*.035; float ins=smoothstep(px+.015,-px-.015,dst),rim=(1.-smoothstep(.0,.05+px*1.5,abs(dst)))*(.55+.9*wn(vRw.xz*5.+3.))*vis; diffuseColor.rgb*=mix(1.,h2>.45?.78:1.12,ins); diffuseColor.rgb*=1.-.22*rim; polish*=1.-ins; }
 float c2=floor(al/17.),jx=(c2+.5)*17.+(wh(vec2(c2,hw))-.5)*9.; float jd=abs(al-jx+(wn(vec2(ac*1.3,c2))-.5)*.35); diffuseColor.rgb*=1.-.5*(1.-smoothstep(.022,.022+px*1.6,jd))*min(1.,.05/px)*step(.35,wh(vec2(c2,5.)));
 float sd=abs(q-floor(q+.5))*lw; if(nl>1.5&&ed<.8) diffuseColor.rgb*=1.-.35*(1.-smoothstep(.02,.02+px*1.5,sd+(wn(vec2(al*1.1,ln))-.5)*.06))*min(1.,.045/px)*step(.42,wn(vec2(al*.12,ln+9.)));
 float c3=floor(al/43.); if(wh(vec2(c3,ln+71.))>.8){ vec2 m=vec2(al-(c3+.3+.4*wh(vec2(c3,2.)))*43.,(q-.5)*lw-.2); float r=length(m),lid=1.-smoothstep(.33,.33+px,r),ring=1.-smoothstep(.02,.02+px,abs(r-.35)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.072,.07)*(.8+.5*step(.5,fract(m.x*11.))*step(.5,fract(m.y*11.))*vis),lid*.9); diffuseColor.rgb*=1.-.5*ring; polish=max(polish,lid); iron=lid; } }`
}
wetK=uWet; if(uWet>.01){ float low=${kind ? ".05*smoothstep(.25,.55,ed)*(1.-smoothstep(.55,.8,ed))+.02" : ".075*smoothstep(.45,.9,ed)"}; pud=pudOf(vRw.xz,low)*(1.-smoothstep(.93,1.,ed)); float dry=smoothstep(.0,.35,uWet-.38*wn(vRw.xz*.5+31.)); wetK=dry; diffuseColor.rgb*=mix(1.,${kind ? ".55" : ".5"},dry); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.6,.55,.48),pud); }`,
      )
      .replace(
        "#include <lights_fragment_end>",
        "#include <lights_fragment_end>\nreflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(2.2,1.7,1.15));",
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `float roughnessFactor=roughness;\n#ifdef USE_ROUGHNESSMAP\norm=mix(textureLod(roughnessMap,vRoughnessMapUv,6.).rgb,texture2D(roughnessMap,vRoughnessMapUv).rgb,${kind ? "1." : "crk"}); roughnessFactor*=orm.g;\n#endif\nroughnessFactor=mix(roughnessFactor-.13*polish,mix(.5,.32,uWet)*mix(.75,1.15,roughnessFactor),wetK*.9); roughnessFactor=mix(roughnessFactor,.05,pud);`,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        "iron*=1.-pud; float metalnessFactor=max(metalness+orm.b,iron); diffuseColor.rgb*=1.+3.5*iron;",
      )
      .replace(
        "#include <aomap_fragment>",
        "reflectedLight.indirectDiffuse*=mix(orm.r,1.,pud);\n#include <aomap_fragment>", // cracks and gaps get less of the light from all round
      )
      .replace(
        "#include <normal_fragment_maps>",
        "vec3 nfl=normal;\n#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nfl,max(pud,wetK*.5)));",
      )
      .replace(
        "#include <opaque_fragment>",
        `if(uWet>.01){ vec3 V=normalize(cameraPosition-vRw); float cf=1.-clamp(V.y,0.,1.),F=.02+.98*pow(cf,5.); vec2 rp=ripple(vRw.xz)+(vec2(wn(vRw.xz*2.+uClk*.5),wn(vRw.zx*2.-uClk*.4))-.5)*.0016*pud; vec3 m1=mirror(vRw,rp,.0), m2=mirror(vRw,(vec2(fine,nz)-.5)*.03,.62); if(uLastOn<.5&&uMirY.y<.5&&uLampS>.002){ vec2 lu=(vRw.xz-uLampP.xy-reflect(-V,vec3(0.,1.,0.)).xz*4.+rp*9.)/uLampP.z; if(max(abs(lu.x),abs(lu.y))<.5) m1+=texture2D(uLamp,lu+.5).rgb*uLampS*(.1+.22*wn(vRw.xz*vec2(1.7,.6))); } /* no mirror at all: at least the lamps shine in the water */ outgoingLight=mix(outgoingLight,m2,wetK*(1.-pud)*(.04+.3*pow(cf,4.))); outgoingLight=mix(outgoingLight,m1,pud*clamp(F*1.9+.16,0.,.94)); }\n#include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => "road" + kind;
  return m;
}
