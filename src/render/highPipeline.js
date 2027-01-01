// High-quality picture: HDR frame, contact shadows (GTAO), sunbeams in the haze, smoothing over time (TAA), speed blur, soft background, glow, film curve, the colours of the evening.
import * as THREE from "three";
import { DOF, dofU } from "./depthOfField.js";
import { GRADE, gradeU } from "./grading.js";
import { Eye } from "./mediumPipeline.js";
import { glassU } from "./windscreen.js";
import { lerp } from "../world/world.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { Pass, FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { CopyShader } from "three/addons/shaders/CopyShader.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
const VP_ = new THREE.Matrix4(),
  OFF = new THREE.Matrix4(),
  TURN = new THREE.Matrix4(),
  SIZE = new THREE.Vector2(); // used again for every picture
const VS = "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",
  copyMat = () =>
    new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms),
      vertexShader: CopyShader.vertexShader,
      fragmentShader: CopyShader.fragmentShader,
    });
class WorldPass extends Pass {
  constructor(view, w, h) {
    super();
    this.view = view;
    this.needsSwap = false;
    this.rt = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType),
    });
    this.q = new FullScreenQuad(copyMat());
  }
  setSize(w, h) {
    this.rt.setSize(w, h);
  }
  render(R, write, read) {
    R.setRenderTarget(this.rt);
    this.view.draw();
    this.q.material.uniforms.tDiffuse.value = this.rt.texture;
    R.setRenderTarget(read);
    this.q.render(R);
  }
  dispose() {
    this.rt.dispose();
    this.q.material.dispose();
    this.q.dispose();
  }
}
// where was this spot one picture ago? the ground stands still; you and your vehicle move along with (uMove), so both stay sharp
// everything is measured from the camera: far from the origin (Sauraha is 12 km away) world coordinates are too coarse for this
const BACK = `uniform sampler2D tDepth; uniform mat4 uInv,uPrev; uniform vec3 uCam; uniform vec4 uMe,uMove; uniform vec2 uPx;
vec3 posOf(vec2 u,float d){ vec4 q=uInv*vec4(u*2.-1.,d*2.-1.,1.); return q.xyz/q.w; }
bool mine(vec3 w){ vec3 q=w-uMe.xyz; return length(q.xz)<uMe.w&&q.y>.07&&q.y<uMove.w; }
vec2 before(vec2 u,float d,out float me){ vec3 w=posOf(u,min(d,.99999)); me=d<.99999&&mine(w)?1.:0.; if(d>=.99999) w=normalize(w)*90000.; else w-=uMove.xyz*me; vec4 q=uPrev*vec4(w,1.); return q.xy/q.w*.5+.5; }`;
class Full extends Pass {
  constructor(u, f, def) {
    super();
    this.u = Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }]));
    this.q = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: VS,
        fragmentShader: f,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        defines: def || {},
      }),
    );
  }
  dispose() {
    this.q.material.dispose();
    this.q.dispose();
  }
}
class AirPass extends Full {
  // sunbeams: walks from the eye into the picture and asks the shadow map where the haze is lit
  constructor(P) {
    super(
      {
        tDiffuse: null,
        tDepth: null,
        tSh: null,
        uShM: new THREE.Matrix4(),
        uInv: P.inv,
        uCam: P.cam,
        uSun: new THREE.Vector3(),
        uCol: new THREE.Color(),
        uK: 0,
        uN: 0,
      },
      `varying vec2 vUv; uniform sampler2D tDiffuse,tDepth; uniform highp sampler2DShadow tSh; uniform mat4 uShM,uInv; uniform vec3 uCam,uSun,uCol; uniform float uK,uN;
void main(){ vec4 c=texture2D(tDiffuse,vUv); float d=texture2D(tDepth,vUv).r; vec4 q=uInv*vec4(vUv*2.-1.,min(d,.99999)*2.-1.,1.); vec3 e=q.xyz/q.w; float L=min(length(e),d>=.99999?95.:95.); vec3 v=normalize(e); float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+uN*5.588,vec2(.06711056,.00583715)))), s=0.; const int N=14;
  for(int i=0;i<N;i++){ float t=(float(i)+n)/float(N); t=t*t*L; vec3 p=uCam+v*t; vec4 h=uShM*vec4(p,1.); h.xyz/=h.w; float a=1.; if(h.x>.0&&h.x<1.&&h.y>0.&&h.y<1.&&h.z<1.) a=texture(tSh,vec3(h.xy,h.z-.0006)); s+=a*2.*sqrt(t/L)/float(N)*exp(-max(p.y-uCam.y+1.6,0.)*.045); }
  float mu=max(dot(v,uSun),0.), ph=.05+.95*pow(mu,5.)*.55+pow(mu,40.)*.5; c.rgb+=uCol*(uK*s*L*ph); gl_FragColor=c; }`,
    );
    this.P = P;
  }
  render(R, write, read) {
    const v = this.P.view,
      u = this.u,
      m = v.sun.shadow.map;
    u.tDiffuse.value = read.texture;
    u.tDepth.value = this.P.depth;
    u.tSh.value = m.depthTexture;
    u.uShM.value.copy(v.sun.shadow.matrix);
    u.uSun.value.copy(v.sunDir);
    u.uCol.value.copy(v.sun.color).multiplyScalar(v.sun.intensity);
    u.uN.value = this.P.n % 8;
    R.setRenderTarget(write);
    this.q.render(R);
  }
}
class TaaPass extends Full {
  constructor(P, w, h) {
    super(
      {
        tDiffuse: null,
        tHist: null,
        tDepth: null,
        uInv: P.inv,
        uPrev: P.prev,
        uCam: P.cam,
        uMe: P.me,
        uMove: P.move,
        uPx: new THREE.Vector2(1 / w, 1 / h),
        uCut: 1,
      },
      `varying vec2 vUv; uniform sampler2D tDiffuse,tHist; uniform float uCut; ${BACK}
vec3 T(vec3 c){ c=mix(vec3(0.),min(max(c,0.),vec3(6e4)),vec3(greaterThanEqual(c,vec3(0.)))); if(!(c.r+c.g+c.b<2e5)) c=vec3(0.); c/=1.+max(c.r,max(c.g,c.b)); return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25))); } vec3 I(vec3 y){ vec3 c=vec3(y.x+y.y-y.z,y.x+y.z,y.x-y.y-y.z); c=clamp(c,0.,.9995); return c/(1.-max(c.r,max(c.g,c.b))); }
vec3 H(vec2 u){ vec2 S=1./uPx,p=u*S,c=floor(p-.5)+.5,f=p-c,a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),g=f*(.5+f*(2.-1.5*f)),d=f*f*(-.5+.5*f),m=b+g; vec2 u0=(c-1.)*uPx,u3=(c+2.)*uPx,um=(c+g/m)*uPx; vec4 r=vec4(texture2D(tHist,vec2(um.x,u0.y)).rgb,1.)*m.x*a.y+vec4(texture2D(tHist,vec2(u0.x,um.y)).rgb,1.)*a.x*m.y+vec4(texture2D(tHist,um).rgb,1.)*m.x*m.y+vec4(texture2D(tHist,vec2(u3.x,um.y)).rgb,1.)*d.x*m.y+vec4(texture2D(tHist,vec2(um.x,u3.y)).rgb,1.)*m.x*d.y; return max(r.rgb/r.a,0.); }
void main(){ vec3 c=T(texture2D(tDiffuse,vUv).rgb),m=c,q=c*c,lo=c,hi=c; float dn=texture2D(tDepth,vUv).r; vec2 du=vUv; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ if(x==0&&y==0) continue; vec2 o=vUv+vec2(x,y)*uPx; vec3 s=T(texture2D(tDiffuse,o).rgb); m+=s; q+=s*s; lo=min(lo,s); hi=max(hi,s); float d=texture2D(tDepth,o).r; if(d<dn){ dn=d; du=o; } }
  float me; vec2 pv=before(du,dn,me)+vUv-du; if(uCut>.5||pv.x<0.||pv.y<0.||pv.x>1.||pv.y>1.){ gl_FragColor=vec4(I(c),1.); return; } m/=9.; vec3 sd=sqrt(max(q/9.-m*m,0.)); vec3 a=max(lo,m-sd*1.35),b=min(hi,m+sd*1.35),h=T(H(pv)); vec3 k=(a+b)*.5,e=(b-a)*.5+1e-4,v=h-k,r=abs(v/e); float g=max(r.x,max(r.y,r.z)); h=g>1.?k+v/g:h; float sp=length((pv-vUv)/uPx); if(!(h.x>=0.&&h.x<2.&&abs(h.y)<2.&&abs(h.z)<2.)) h=c; float w=mix(.08,.2,clamp(sp*.05,0.,1.)); w=max(w,me*.22); w=mix(w,.9,clamp(texture2D(tDiffuse,vUv).a-1.,0.,1.)); /* light that adds itself (flames, sparks, lamps) marks itself in alpha: it is never smeared */ gl_FragColor=vec4(I(mix(h,c,w)),1.); }`,
    );
    this.P = P;
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.a = new THREE.WebGLRenderTarget(w, h, o);
    this.b = new THREE.WebGLRenderTarget(w, h, o);
    this.cp = new FullScreenQuad(copyMat());
  }
  setSize(w, h) {
    this.a.setSize(w, h);
    this.b.setSize(w, h);
    this.u.uPx.value.set(1 / w, 1 / h);
    this.P.cut = 1;
  }
  render(R, write, read) {
    const u = this.u;
    u.tDiffuse.value = read.texture;
    u.tHist.value = this.a.texture;
    u.tDepth.value = this.P.depth;
    u.uCut.value = this.P.cut;
    R.setRenderTarget(this.b);
    this.q.render(R);
    const last = this.a;
    this.a = this.b;
    this.b = last;
    this.cp.material.uniforms.tDiffuse.value = this.a.texture;
    R.setRenderTarget(write);
    this.cp.render(R);
  }
  dispose() {
    super.dispose();
    this.a.dispose();
    this.b.dispose();
    this.cp.material.dispose();
    this.cp.dispose();
  }
}
class BlurPass extends Full {
  // the world streaks past; what moves with you does not
  constructor(P) {
    super(
      {
        tDiffuse: null,
        tDepth: null,
        uInv: P.inv,
        uPrev: P.prev,
        uCam: P.cam,
        uMe: P.me,
        uMove: P.move,
        uPx: new THREE.Vector2(),
        uK: 0,
      },
      `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uK; ${BACK}
void main(){ vec4 c=texture2D(tDiffuse,vUv); float me,d=texture2D(tDepth,vUv).r; vec2 v=(vUv-before(vUv,d,me))*uK; float l=length(v); v*=min(1.,.035/max(l,1e-5)); if(me>.5||l<.0008){ gl_FragColor=c; return; } float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5; vec3 s=c.rgb; float w=1.; for(int i=0;i<9;i++){ float t=(float(i)+.5+n)/9.-.5; vec2 u=clamp(vUv+v*t,.001,.999); float e=texture2D(tDepth,u).r; vec3 p=posOf(u,min(e,.99999)); float k=e<.99999&&mine(p)?0.:1.; s+=texture2D(tDiffuse,u).rgb*k; w+=k; } gl_FragColor=vec4(s/w,1.); }`,
    );
    this.P = P;
  }
  render(R, write, read) {
    this.u.tDiffuse.value = read.texture;
    this.u.tDepth.value = this.P.depth;
    this.u.uK.value = this.P.shut;
    R.setRenderTarget(write);
    this.q.render(R);
  }
}
class DofPass extends Full {
  // a lens that is focused on you: far lamps become soft discs. What is sharp never runs into the softness around it
  constructor(P) {
    super(
      { tDiffuse: null, tDepth: null, uNF: new THREE.Vector2(), uAsp: 1 },
      `varying vec2 vUv; uniform sampler2D tDiffuse; uniform highp sampler2D tDepth; uniform vec2 uNF; uniform float uAsp; ${DOF}
float metres(vec2 u){ float z=textureLod(tDepth,u,0.).r; return z>=.99999?6e4:uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); }
void main(){ vec4 c=texture2D(tDiffuse,vUv); float k=softness(metres(vUv)); if(k<.03){ gl_FragColor=c; return; } float turn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283,W=1.; vec3 s=min(c.rgb,vec3(20.));
  for(int i=0;i<22;i++){ float a=float(i)*2.39996+turn,r=sqrt((float(i)+.5)/22.)*k*uDof.z; vec2 u=vUv+vec2(cos(a)*uAsp,sin(a))*r; float z=metres(u),g=max(smoothstep(.02,.2,softness(z)),step(5e4,z)); s+=min(textureLod(tDiffuse,u,0.).rgb,vec3(20.))*g; W+=g; } gl_FragColor=vec4(mix(c.rgb,s/W,smoothstep(.03,.2,k)),c.a); }`,
    );
    Object.assign(this.u, dofU);
    this.P = P;
  }
  render(R, write, read) {
    const { cam } = this.P.view;
    this.u.tDiffuse.value = read.texture;
    this.u.tDepth.value = this.P.depth;
    this.u.uNF.value.set(cam.near, cam.far);
    this.u.uAsp.value = 1 / cam.aspect;
    R.setRenderTarget(write);
    this.q.render(R);
  }
}
class GradePass extends Full {
  constructor() {
    super(
      { tDiffuse: null },
      `varying vec2 vUv; uniform sampler2D tDiffuse; ${GRADE} void main(){ gl_FragColor=vec4(grade(texture2D(tDiffuse,vUv).rgb),1.); }`,
    );
    Object.assign(this.u, gradeU);
  }
  render(R, write, read) {
    this.u.tDiffuse.value = read.texture;
    R.setRenderTarget(this.renderToScreen ? null : write);
    this.q.render(R);
  }
}
const J = Array.from({ length: 8 }, (_, i) => {
  const f = (n, b) => {
    let r = 0,
      k = 1;
    while (n > 0) {
      k /= b;
      r += k * (n % b);
      n = (n / b) | 0;
    }
    return r - 0.5;
  };
  return [f(i + 1, 2), f(i + 1, 3)];
});
export class Post {
  constructor(R, view) {
    this.eye = new Eye();
    this.R = R;
    this.view = view;
    this.inv = new THREE.Matrix4();
    this.prev = new THREE.Matrix4();
    this.cam = new THREE.Vector3();
    this.me = new THREE.Vector4();
    this.move = new THREE.Vector4();
    this.n = 0;
    this.cut = 1;
    this.shut = 0;
    this.last = new THREE.Matrix4();
    this.lp = null;
    this.lc = new THREE.Vector3();
    const s = R.getDrawingBufferSize(new THREE.Vector2()),
      c = (this.c = new EffectComposer(R, new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType })));
    c.setPixelRatio(1);
    this.world = new WorldPass(view, s.x, s.y);
    this.depth = this.world.rt.depthTexture;
    c.addPass(this.world);
    this.ao = new GTAOPass(
      view.scene,
      view.cam,
      s.x,
      s.y,
      { depthTexture: this.depth },
      {
        radius: 1.1,
        distanceExponent: 1.3,
        thickness: 0.8,
        scale: 1.1,
        samples: 10,
        distanceFallOff: 1,
        screenSpaceRadius: false,
      },
      { lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 8 },
    );
    this.ao.blendIntensity = 0.9;
    c.addPass(this.ao);
    this.air = new AirPass(this);
    c.addPass(this.air);
    this.taa = new TaaPass(this, s.x, s.y);
    c.addPass(this.taa);
    this.blur = new BlurPass(this);
    c.addPass(this.blur);
    this.dof = new DofPass(this);
    c.addPass(this.dof);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), 0.16, 0.55, 1.05);
    c.addPass(this.bloom);
    c.addPass(new OutputPass());
    c.addPass(new GradePass());
  }
  size(w, h) {
    this.c.setSize(w, h);
    this.ao.setSize(w >> 1, h >> 1);
    this.w = w;
    this.h = h;
  } // contact shadows at half size: a quarter of the work
  dispose() {
    for (const p of this.c.passes) p.dispose?.();
    this.c.dispose();
    this.eye.dispose();
    glassU.uSeen.value = null;
    glassU.uSeenOn.value = 0;
  }
  render(dt, dark) {
    const v = this.view,
      c = v.cam,
      ind = v.indoor,
      p = v.who,
      S = this.R.getDrawingBufferSize(SIZE);
    c.clearViewOffset();
    c.updateMatrixWorld();
    const VP = VP_.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    this.cam.setFromMatrixPosition(c.matrixWorld);
    if (this.lc.distanceTo(this.cam) > 6 || this.ind !== ind) this.cut = 1;
    this.ind = ind;
    this.lc.copy(this.cam);
    this.prev.copy(this.last);
    this.last.copy(VP);
    if (p) {
      const o = p.veh || p,
        q = v.whoAt(),
        r = p.veh ? p.veh.s.L * 0.56 + 0.25 : 1;
      if (this.lp && this.lp.o === o)
        this.move.set(
          q.x - this.lp.x,
          q.y - this.lp.y,
          q.z - this.lp.z,
          p.veh ? Math.max(2.2, (p.veh.s.H || 1.6) + 0.7) : 2.1,
        );
      else this.move.set(0, 0, 0, 2.1);
      const lp = (this.lp ||= {});
      lp.o = o;
      lp.x = q.x;
      lp.y = q.y;
      lp.z = q.z;
      this.me.set(q.x - this.cam.x, q.y - this.cam.y, q.z - this.cam.z, r);
      this.shut = ind || p.first ? 0 : Math.min(0.9, 0.38 / 60 / Math.max(dt, 0.004));
    }
    const j = J[this.n++ % 8];
    c.setViewOffset(S.x, S.y, j[0], j[1], S.x, S.y);
    {
      const V = TURN.copy(c.matrixWorldInverse).setPosition(0, 0, 0);
      this.inv.multiplyMatrices(c.projectionMatrix, V).invert();
      this.prev.multiply(OFF.makeTranslation(this.cam.x, this.cam.y, this.cam.z));
    }
    const sun = v.sun,
      day = 1 - dark;
    this.air.enabled = !ind && !!sun.shadow.map?.depthTexture && day > 0.05;
    this.air.u.uK.value =
      0.0011 *
      day *
      (0.35 + 2.4 * v.skyU.uMist.value + 1.5 * Math.exp(-(((v.sunDir?.y || 0) / 0.2) ** 2)) + (v.haze || 0));
    this.blur.enabled =
      !v.reducedMotion && !v.noBlur && this.shut > 0 && this.move.lengthSq() - this.move.w ** 2 > 0.004;
    this.bloom.strength = ind ? 0.05 : 0.14 + dark * 0.16;
    this.dof.enabled = dofU.uDof.value.y > 0.01;
    glassU.uSeen.value = this.taa.a.texture;
    glassU.uSeenOn.value = this.cut ? 0 : 1;
    const ex = this.R.toneMappingExposure;
    if (this.cut) this.eye.cut = 1;
    v.gain = this.eye.adapt(dt, ex, dark, !!ind);
    // at night only what comes near white on the screen glows: lamps, not the sand under them
    this.bloom.threshold = ind ? 1.3 : lerp(1.05, 1 / (ex * v.gain), dark);
    this.bloom.highPassUniforms.smoothWidth.value = ind ? 0.01 : 0.01 + 0.5 * dark;
    this.R.toneMappingExposure = ex * v.gain;
    this.c.render(dt);
    this.R.toneMappingExposure = ex;
    this.eye.look(this.R, this.taa.a.texture, 0);
    this.cut = 0;
    c.clearViewOffset();
  }
}
