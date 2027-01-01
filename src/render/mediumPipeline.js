// The last steps between the light of the scene and the screen, for Medium.
// The scene is drawn with fewer samples than the screen has pixels. Each picture looks between the samples of the one before, and together they make one calm, sharp picture.
// A small copy of the last picture, with the distance of everything in it, gives the wet roads their mirror (WET in filmLook.js), the soft glow, the dark corners, and tells how bright the view is, so that the eyes can adapt.
// The method follows picture.js of Open City Streets by Rami Maalouf (MIT, see licenses): reduced samples built up over time, the copy with distances, metering by a mean of logarithms.
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { DOF, dofU } from "./depthOfField.js";
import { wetU } from "./filmLook.js";
import { GRADE, gradeU } from "./grading.js";
import { trueColours } from "./trueColours.js";
import { glassU } from "./windscreen.js";
import { clamp } from "../world/world.js";

const VS = "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",
  G3 = THREE.GLSL3,
  HF = THREE.HalfFloatType;
const VP_ = new THREE.Matrix4(),
  OFF = new THREE.Matrix4(),
  TURN = new THREE.Matrix4(); // used again for every picture
const mat = (u, f, o = {}) =>
  new THREE.ShaderMaterial({
    uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, v?.isU ? v : { value: v }])),
    vertexShader: VS,
    fragmentShader: f,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    ...o,
  });
const TAME = `float peak(vec3 c){ return max(c.r,max(c.g,c.b)); } float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec3 tame(vec3 c){ c=mix(vec3(0.),min(max(c,0.),vec3(400.)),vec3(greaterThanEqual(c,vec3(0.)))); return c/(1.+peak(c)); } vec3 wild(vec3 c){ return c/max(1.-peak(c),.0025); }`;
const FAR = `uniform vec2 uNF; float metres(float z){ return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); }`;
const halton = (i, b) => {
  let f = 1,
    r = 0;
  for (; i > 0; i = Math.floor(i / b)) r += (f /= b) * (i % b);
  return r - 0.5;
};
export const MOTION = `uniform highp mat4 uInv,uPrev; uniform vec4 uMe,uMove;
vec3 posOf(vec2 u,float d){ vec4 q=uInv*vec4(u*2.-1.,d*2.-1.,1.); return q.xyz/q.w; } bool mine(vec3 w){ vec3 q=w-uMe.xyz; return length(q.xz)<uMe.w&&q.y>.07&&q.y<uMove.w; }`;
// how bright is the view? Shared with High. The answer comes back to the processor a few pictures later, which no eye notices
export class Eye {
  constructor() {
    this.rt = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.q = new FullScreenQuad(
      mat(
        { t: null, lod: 4 },
        `uniform sampler2D t; uniform float lod; void main(){ float s=0.,w=0.; for(int i=0;i<70;i++){ vec2 p=(vec2(float(i%10),float(i/10))+.5)/vec2(10.,7.),d=(p-vec2(.5,.42))/vec2(.44,.3); float k=exp(-dot(d,d)); s+=k*log2(max(dot(textureLod(t,p,lod).rgb,vec3(.2126,.7152,.0722)),.0005)); w+=k; } float v=clamp((s/w+12.)/20.,0.,1.)*255.; gl_FragColor=vec4(floor(v)/255.,fract(v),0.,1.); }`,
      ),
    );
    this.buf = new Uint8Array(4);
    this.met = null;
    this.gain = 1;
    this.want = 1;
    this.n = 0;
  }
  look(R, t, lod = 4) {
    if (this.wait || this.n++ % 5 || !trueColours()) return;
    this.q.material.uniforms.t.value = t;
    this.q.material.uniforms.lod.value = lod;
    const o = R.getRenderTarget();
    R.setRenderTarget(this.rt);
    this.q.render(R);
    R.setRenderTarget(o);
    this.wait = 1;
    R.readRenderTargetPixelsAsync(this.rt, 0, 0, 1, 1, this.buf)
      .then(() => {
        this.met = ((this.buf[0] + this.buf[1] / 255) / 255) * 20 - 12;
      })
      .catch(() => {})
      .finally(() => {
        this.wait = 0;
      });
  }
  // the light is measured before the exposure for the hour; what is left over is corrected in part only: a dark place stays darker than a bright one. Into the light the eye needs a quarter of a second, into the dark a good second
  adapt(dt, expo, night, indoor) {
    if (this.met === null) return this.gain;
    const aim = indoor ? -2.1 : -1.95 - 1.65 * night,
      ev = this.met + Math.log2(expo);
    this.want = 2 ** clamp(0.55 * (aim - ev), -0.4, 1.05);
    const k = this.cut ? 1 : 1 - Math.exp(-dt / (this.want < this.gain ? 0.28 : 1.1));
    this.cut = 0;
    return (this.gain += (this.want - this.gain) * k);
  }
  dispose() {
    this.rt.dispose();
    this.q.material.dispose();
    this.q.dispose();
  }
}
export class Lens {
  /** `share`: samples of the scene for each pixel of the screen, along one side. */
  constructor(R, view, share) {
    this.R = R;
    this.view = view;
    this.keep = 1;
    this.share = share;
    this.scale = 1;
    this.fine = 0;
    this.n = 0;
    this.cut = 1;
    this.eye = new Eye();
    this.inv = new THREE.Matrix4();
    this.prev = new THREE.Matrix4();
    this.last = new THREE.Matrix4();
    this.cam = new THREE.Vector3();
    this.lc = new THREE.Vector3();
    this.oc = new THREE.Vector3();
    this.me = new THREE.Vector4();
    this.move = new THREE.Vector4(0, 0, 0, 2.1);
    this.copyM = new THREE.Matrix4();
    this.copyC = new THREE.Vector3();
    this.copyL = new THREE.Matrix4();
    const rt = new THREE.WebGLRenderTarget(4, 4, {
      type: HF,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType),
    });
    this.world = { rt };
    this.arr = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: HF, depthBuffer: false });
    this.arr.textures[1].minFilter = this.arr.textures[1].magFilter = THREE.NearestFilter;
    this.arr.textures[1].format = THREE.RGFormat;
    this.hist = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false }));
    this.copy = [0, 1].map(() => {
      const t = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: HF, depthBuffer: false });
      Object.assign(t.textures[0], { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      t.textures[1].format = THREE.RedFormat;
      return t;
    });
    this.halo = new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false });
    this.nf = new THREE.Vector2();
    this.jit = new THREE.Vector2();
    this.R0 = new THREE.Vector2();
    this.R1 = new THREE.Vector2();
    // 1. one sample of the scene: its light, how far its neighbours are from it, and where it was one picture ago
    this.a = new FullScreenQuad(
      mat(
        {
          tD: rt.texture,
          tZ: rt.depthTexture,
          tC: null,
          tCo: null,
          uInv: this.inv,
          uPrev: this.prev,
          uMe: this.me,
          uMove: this.move,
          uSmall: new THREE.Matrix4(),
          uNF: this.nf,
          uAo: 0,
          uJ: this.jit,
        },
        `layout(location=0) out vec4 o0; layout(location=1) out vec2 o1; uniform sampler2D tD,tC,tCo; uniform highp sampler2D tZ; uniform highp mat4 uSmall; uniform float uAo; uniform vec2 uJ; ${TAME}${FAR}${MOTION}
void main(){ ivec2 c=ivec2(gl_FragCoord.xy),S=textureSize(tZ,0)-1; float z0=texelFetch(tZ,c,0).r,z=z0; ivec2 at=c; for(int i=0;i<4;i++){ ivec2 q=clamp(c+ivec2[4](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1))[i],ivec2(0),S); float e=texelFetch(tZ,q,0).r; if(e<z){ z=e; at=q; } }
  vec2 sz=vec2(S+1),u=(vec2(at)+.5)/sz; vec3 w=posOf(u,min(z,.99999)); bool sky=z>=.99999, me=!sky&&mine(w); vec3 was=sky?normalize(w)*90000.:w-(me?uMove.xyz:vec3(0.)); vec4 q=uPrev*vec4(was,1.); vec2 go=q.w>0.?q.xy/q.w*.5+.5-u-uJ/sz:vec2(9.);
  float ao=1.; if(uAo>0.&&z0<.99999){ vec3 p=posOf((gl_FragCoord.xy)/sz,z0); vec4 s=uSmall*vec4(p,1.); vec2 v=s.xy/s.w*.5+.5; if(s.w>0.&&all(lessThan(abs(v-.5),vec2(.5)))){ float d=s.w,n=0.,k=0.; vec2 tx=1./vec2(textureSize(tCo,0)); for(int i=0;i<4;i++){ vec2 e=v+(vec2(i&1,i>>1)*1.4-.7)*tx; float ok=step(abs(textureLod(tC,e,0.).a-d),.05*d+.05); n+=ok*textureLod(tCo,e,0.).r; k+=ok; } if(k>0.) ao=mix(1.,n/k,uAo); } }
  vec4 L=texelFetch(tD,c,0); vec3 m=tame(L.rgb*ao); float far=0.; for(int i=0;i<4;i++){ vec3 e=tame(texelFetch(tD,clamp(c+ivec2[4](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1))[i],ivec2(0),S),0).rgb*ao); far=max(far,peak(abs(e-m))); }
  if(L.a>1.) go=vec2(9.); /* flames, sparks and lamps add their light and are never smeared */ o0=vec4(m,sqrt(far)); o1=go; }`,
        { glslVersion: G3 },
      ),
    );
    // 2. add it to what the screen already knows
    this.g = new FullScreenQuad(
      mat(
        {
          tS: this.arr.textures[0],
          tW: this.arr.textures[1],
          tH: null,
          uR0: this.R0,
          uR1: this.R1,
          uJ: this.jit,
          uCut: 1,
          uN: 0,
        },
        `uniform sampler2D tS,tH; uniform highp sampler2D tW; uniform vec2 uR0,uR1,uJ; uniform float uCut,uN;
#define MEM 9.
${TAME}
vec4 recall(vec2 uv){ vec2 p=uv*uR1-.5,c=floor(p),f=p-c,g=1.-f,h=.5*f*g,a=-h*g,b=-h*f,m=1.+h,o=(c+.5+(1.+g*g*(1.5*g-2.5))/m)/uR1,l=(c-.5)/uR1,t=(c+2.5)/uR1; vec4 k=textureLod(tH,o,0.); vec3 n=textureLod(tH,vec2(o.x,t.y),0.).rgb,e=textureLod(tH,vec2(t.x,o.y),0.).rgb,s=textureLod(tH,vec2(o.x,l.y),0.).rgb,w=textureLod(tH,vec2(l.x,o.y),0.).rgb,q=m.x*(k.rgb*m.y+s*a.y+n*b.y)+m.y*(w*a.x+e*b.x); return vec4(clamp(q+q*h.x*h.y,min(k.rgb,min(min(n,s),min(e,w))),max(k.rgb,max(max(n,s),max(e,w)))),k.a); }
void main(){ vec2 at=gl_FragCoord.xy/uR1,here=at*uR0-uJ; ivec2 c=ivec2(clamp(here,vec2(0.),uR0-1.)); vec4 now=texelFetch(tS,c,0); vec2 go=texelFetch(tW,c,0).xy,uv=at+go,d=fract(here)-.5; float trust=exp(-7.*dot(d,d)),kept=0.,room=now.a*now.a; vec3 old=now.rgb;
  if(uCut<.5&&all(lessThan(abs(uv-.5),vec2(.5)))){ vec4 l=recall(uv); old=l.rgb*l.rgb; kept=l.a*MEM; vec3 off=old-now.rgb; float far=peak(abs(off))/(room*.8+.002); if(far>1.){ old=now.rgb+off/far; kept/=.8+.2*far; } if(!(peak(old)<1.1)){ old=now.rgb; kept=0.; } }
  if(kept<3.){ vec3 soft=textureLod(tS,here/uR0,0.).rgb; now.rgb=mix(soft,now.rgb,kept/3.); if(kept<.01) old=now.rgb; } /* something new or moving: no past to add to, so read between the samples */
  float w=kept+trust; gl_FragColor=vec4(sqrt(max(mix(old,now.rgb,trust/w),0.)),min(w/MEM,1.)); }`,
      ),
    );
    // 3. the small copy: light and distance, and how much of the surroundings a place sees
    this.c = new FullScreenQuad(
      mat(
        {
          tP: null,
          tZ: rt.depthTexture,
          tO: null,
          tOo: null,
          uInv: this.inv,
          uOld: new THREE.Matrix4(),
          uNF: this.nf,
          uN: 0,
          uK: 0,
          uF: 1,
        },
        `layout(location=0) out vec4 o0; layout(location=1) out float o1; varying vec2 vUv; uniform sampler2D tP,tO,tOo; uniform highp sampler2D tZ; uniform highp mat4 uInv,uOld; uniform float uN,uK,uF; ${TAME}${FAR}
vec3 at(vec2 u){ vec2 s=vec2(textureSize(tZ,0)); u=(floor(clamp(u,0.,.9999)*s)+.5)/s; vec4 q=uInv*vec4(u*2.-1.,min(texelFetch(tZ,ivec2(u*s),0).r,.99999)*2.-1.,1.); return q.xyz/q.w; }
void main(){ vec2 tx=1./vec2(textureSize(tP,0)); vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec3 s=textureLod(tP,vUv+tx*(vec2(i&1,i>>1)*2.-1.),0.).rgb; c+=.25*s*s; } float z=texelFetch(tZ,ivec2(vUv*vec2(textureSize(tZ,0))),0).r,d=z>=.99999?6e4:metres(z); o0=vec4(min(wild(c),vec3(40.)),d); o1=1.;
  if(uK>0.&&d<110.){ vec2 e=1./vec2(textureSize(tZ,0)); vec3 p=at(vUv),r=at(vUv+vec2(e.x*2.,0.))-p,l=p-at(vUv-vec2(e.x*2.,0.)),t=at(vUv+vec2(0.,e.y*2.))-p,b=p-at(vUv-vec2(0.,e.y*2.)),N=normalize(cross(dot(r,r)<dot(l,l)?r:l,dot(t,t)<dot(b,b)?t:b)); if(dot(N,p)>0.) N=-N; float ph=ign(gl_FragCoord.xy+uN*5.588),s=0.,R=clamp(uK/d,.006,.09); vec2 arm=vec2(cos(ph*6.283),sin(ph*6.283)); float asp=e.x/e.y;
    for(int i=0;i<8;i++){ float k=(float(i)+ph)/8.; arm=mat2(-.737394,.675463,-.675463,-.737394)*arm; vec3 v=at(vUv+arm*vec2(asp,1.)*(k*k*R+.002))-p; float q=dot(v,v),up=dot(v,N); s+=max(0.,up-.0022*d-.02)/(q+.06)*max(0.,1.-q/1.7); } float o=clamp(1.-s*.36,0.,1.);
    vec4 w=uOld*vec4(p,1.); vec2 u=w.xy/w.w*.5+.5; if(uF<.5&&w.w>0.&&all(lessThan(abs(u-.5),vec2(.5)))&&abs(textureLod(tO,u,0.).a-w.w)<.06*d) o=mix(o,textureLod(tOo,u,0.).r,.86); o1=o; } }`,
        { glslVersion: G3 },
      ),
    );
    // 4. glow of lamps, fire and wet highlights only: what comes near white on the screen, from smaller and smaller copies read through a wide soft filter
    this.h = new FullScreenQuad(
      mat(
        { t: null, uE: 1 },
        `varying vec2 vUv; uniform sampler2D t; uniform float uE; vec3 bright(vec2 u,float L){ vec3 c=textureLod(t,u,L).rgb; float p=max(c.r,max(c.g,c.b))*uE,k=clamp(p-.75,0.,.5); return c*max(k*k,p-1.)/max(p,.0001); } vec3 wide(int l){ vec2 s=vec2(textureSize(t,l)),p=vUv*s-.5,c=floor(p),f=p-c,g=1.-f,a=g*g*g/6.,d=f*f*f/6.,b=2./3.-f*f*(1.-.5*f),k=a+b,u=1.-k; vec4 o=vec4(c-.5+b/k,c+1.5+d/u)/s.xyxy; float L=float(l); return k.y*(k.x*bright(o.xy,L)+u.x*bright(o.zy,L))+u.y*(k.x*bright(o.xw,L)+u.x*bright(o.zw,L)); } void main(){ gl_FragColor=vec4(.45*wide(1)+.3*wide(2)+.15*wide(3)+.1*wide(4),1.); }`,
      ),
    );
    // 5. sharpen what stands out, never past its neighbours; soft where the lens is not focused; glow; exposure; film curve; the colours of the evening
    this.f = new FullScreenQuad(
      mat(
        {
          tP: null,
          tG: this.halo.texture,
          uR1: this.R1,
          uGlow: 0.05,
          uE: 1,
          uN: 0,
          toneMappingExposure: 1,
          tC: null,
          tZ: rt.depthTexture,
          uNF: this.nf,
        },
        `varying vec2 vUv; uniform sampler2D tP,tG,tC; uniform highp sampler2D tZ; uniform vec2 uR1; uniform float uGlow,uE,uN; ${FAR}${DOF}${GRADE}
${THREE.ShaderChunk.tonemapping_pars_fragment}
${TAME}
vec3 lens(vec3 c){ float z=textureLod(tZ,vUv,0.).r; z=z>=.99999?6e4:metres(z); float k=softness(z); if(k<.03) return c; float turn=ign(gl_FragCoord.xy)*6.283,W=0.,asp=uR1.y/uR1.x; vec3 s=vec3(0.); for(int i=0;i<10;i++){ float a=float(i)*2.39996+turn,r=sqrt((float(i)+.5)/10.)*k*uDof.z; vec4 t=textureLod(tC,vUv+vec2(cos(a)*asp,sin(a))*r,.5); float g=max(smoothstep(.02,.2,softness(t.a)),step(5e4,t.a)); g=max(g,.01); s+=min(t.rgb,vec3(16.))*g; W+=g; } return mix(c,s/W,smoothstep(.06,.42,k)); }
void main(){ vec2 e=1./uR1; vec3 c=textureLod(tP,vUv,0.).rgb; float a=textureLod(tP,vUv+vec2(e.x,0.),0.).g,b=textureLod(tP,vUv-vec2(e.x,0.),0.).g,g=textureLod(tP,vUv+vec2(0.,e.y),0.).g,h=textureLod(tP,vUv-vec2(0.,e.y),0.).g,lo=min(min(a,b),min(g,h)),hi=max(max(a,b),max(g,h)),k=.6*lo/(hi+.002),s=c.g+k*(4.*c.g-a-b-g-h)*.5; c*=(clamp(s,min(lo,c.g),max(hi,c.g))+.002)/(c.g+.002); c=wild(c*c); if(uDof.y>.01) c=lens(c); c+=textureLod(tG,vUv,0.).rgb*uGlow; c=CustomToneMapping(c*uE); c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)); c=grade(c); gl_FragColor=vec4(c+(ign(gl_FragCoord.xy+uN*5.588)-.5)/255.,1.); }`,
      ),
    );
    Object.assign(this.f.material.uniforms, dofU, gradeU); // shared with the controller
  }
  size(w, h) {
    this.w = w;
    this.H = h;
    this.fit();
    for (const t of this.hist) t.setSize(w, h);
    for (const t of this.copy) t.setSize(Math.max(8, w >> 2), Math.max(8, h >> 2));
    this.halo.setSize(Math.max(8, w >> 2), Math.max(8, h >> 2));
    this.R1.set(w, h);
    this.cut = 1;
  }
  dispose() {
    for (const t of [this.world.rt, this.arr, ...this.hist, ...this.copy, this.halo]) t.dispose();
    for (const q of [this.a, this.g, this.c, this.h, this.f]) {
      q.material.dispose();
      q.dispose();
    }
    this.eye.dispose();
    wetU.uLast.value = glassU.uSeen.value = null;
    wetU.uLastOn.value = glassU.uSeenOn.value = 0;
  }
  fit() {
    const s = (this.fine || this.share) * this.scale, // fine: behind a menu, where you look closely and little moves
      a = Math.max(8, Math.ceil(this.w * s)),
      b = Math.max(8, Math.ceil(this.H * s));
    if (a === this.R0.x && b === this.R0.y) return;
    this.world.rt.setSize(a, b);
    this.arr.setSize(a, b);
    this.R0.set(a, b);
  }
  render(dt, dark) {
    const { R, view: v, R0 } = this,
      c = v.cam,
      ind = v.indoor,
      p = v.who,
      tgt = R.getRenderTarget();
    this.fit();
    c.clearViewOffset();
    c.updateMatrixWorld();
    const VP = VP_.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse),
      near = c.near,
      far = c.far;
    this.oc.copy(this.lc);
    this.cam.setFromMatrixPosition(c.matrixWorld);
    if (this.lc.distanceTo(this.cam) > 6 || this.ind !== ind) {
      this.cut = 1;
      this.eye.cut = 1;
    }
    this.ind = ind;
    this.lc.copy(this.cam);
    this.nf.set(near, far);
    const off = OFF.makeTranslation(this.cam.x, this.cam.y, this.cam.z);
    this.prev.copy(this.cut ? VP : this.last).multiply(off);
    this.last.copy(VP); // everything is measured from the eye: far from the origin the numbers get coarse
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
      wetU.uOwn.value.set(q.x, q.y, q.z, r);
      wetU.uOwnV.value.set(this.move.x, this.move.y, this.move.z);
    }
    const k = ++this.n % 2,
      i = (this.n % 16) + 1,
      jx = halton(i, 2),
      jy = halton(i, 3);
    {
      const V = TURN.copy(c.matrixWorldInverse).setPosition(0, 0, 0);
      c.setViewOffset(R0.x, R0.y, jx, jy, R0.x, R0.y);
      this.inv.multiplyMatrices(c.projectionMatrix, V).invert();
    }
    this.jit.set(jx, -jy);
    // the mirror of the wet road reads the copy of a picture or two ago
    wetU.uLastOn.value = this.hasCopy && !this.cut && !ind ? 1 : 0;
    if (this.cut) this.hasCopy = 0;
    glassU.uSeenOn.value = wetU.uLastOn.value;
    R.setRenderTarget(this.world.rt);
    v.draw();
    c.clearViewOffset();
    const A = this.a.material.uniforms;
    A.uAo.value = this.hasCopy ? 0.85 : 0;
    if (this.hasCopy) {
      const o = this.copy[this.ci];
      A.tC.value = o.textures[0];
      A.tCo.value = o.textures[1];
      A.uSmall.value.copy(this.copyM).multiply(off);
    }
    R.setRenderTarget(this.arr);
    this.a.render(R);
    const G = this.g.material.uniforms;
    G.tH.value = this.hist[1 - k].texture;
    G.uCut.value = this.cut;
    R.setRenderTarget(this.hist[k]);
    this.g.render(R);
    if (k || !this.hasCopy) {
      const n = 1 - (this.ci | 0),
        C = this.c.material.uniforms,
        o = this.copy[1 - n];
      C.tP.value = this.hist[k].texture;
      C.tO.value = o.textures[0];
      C.tOo.value = o.textures[1];
      C.uOld.value.copy(this.copyM).multiply(off);
      C.uN.value = this.n % 64;
      C.uK.value = 1;
      C.uF.value = this.hasCopy ? 0 : 1;
      R.setRenderTarget(this.copy[n]);
      this.c.render(R);
      this.ci = n;
      this.copyM.copy(VP);
      this.hasCopy = 1;
      const t = this.copy[n].textures[0];
      wetU.uLast.value = glassU.uSeen.value = t;
      wetU.uLastM.value.copy(VP);
      this.h.material.uniforms.t.value = t;
      this.h.material.uniforms.uE.value = (v.gain || 1) * R.toneMappingExposure;
      R.setRenderTarget(this.halo);
      this.h.render(R);
      this.eye.look(R, t, 4);
    }
    const F = this.f.material.uniforms,
      ex = R.toneMappingExposure;
    v.gain = this.eye.adapt(dt, ex, dark, !!ind);
    F.tP.value = this.hist[k].texture;
    F.tC.value = this.copy[this.ci].textures[0];
    F.uE.value = v.gain;
    F.toneMappingExposure.value = ex;
    F.uGlow.value = ind ? 0.08 : 0.16 + 0.2 * dark;
    F.uN.value = this.n % 64;
    R.setRenderTarget(tgt);
    const ac = R.autoClear;
    R.autoClear = true;
    this.f.render(R);
    R.autoClear = ac;
    this.cut = 0;
  }
}
