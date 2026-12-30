// Fair weather clouds with real depth: a layer 850 metres thick that drifts with the wind, takes the light of the hour and throws its shade on town and forest.
// Shape, light and the way of walking through the layer are adapted from clouds.js of Open City Streets, (c) Rami Maalouf, MIT (licenses/open-city-streets.txt).
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { OPEN, openU } from "../world/skyOpenness.js";
import { clamp, lerp } from "../world/world.js";

const DEEP = 850,
  G3 = THREE.GLSL3;
export const cloudU = {
  clShape: { value: null },
  clDrift: { value: new THREE.Vector2() },
  clHigh: { value: 1700 },
  clAmount: { value: 0 },
  clSunDir: { value: new THREE.Vector3(0, 1, 0) },
};
const FIELD = `#ifndef CLF
#define CLF
uniform highp sampler2D clShape; uniform highp vec2 clDrift; uniform highp float clHigh; uniform float clAmount; uniform vec3 clSunDir;
float clGathered(highp vec2 p){ return .5*textureLod(clShape,(p+clDrift).yx*2.1875e-5+.37,0.).r-1.25+clAmount; }
// the share of the sun that the clouds let through to a place
float clReach(highp vec3 w){ highp float up=clHigh+200.-w.y; if(clAmount<=0.||up<0.) return 1.; highp vec2 p=w.xz+clSunDir.xz*up/max(clSunDir.y,.13); return 1.-.74*smoothstep(0.,.17,textureLod(clShape,(p+clDrift)/9600.,1.).r+clGathered(p)); }
#endif
`;
// every lit material of three.js gets the shade of the clouds on its sunlight, without a second shadow map
export function shadeAll() {
  const S = THREE.ShaderChunk,
    a = "getDirectionalLightInfo( directionalLight, directLight );";
  if (!S.lights_fragment_begin.includes(a)) return console.warn("no cloud shade: three.js has changed");
  S.lights_fragment_begin = S.lights_fragment_begin.replace(
    a,
    a +
      "\n\t\tbool facing = dot( geometryNormal, directLight.direction ) > 0.0;\n\t\tif ( facing ) directLight.color *= clReach( cameraPosition - vViewPosition * mat3( viewMatrix ) );",
  );
  // what faces away from the sun, or stands in shade, takes nothing from it: leave out the looks into the shadow map and the shine (idea from lean.js of the same project)
  S.lights_fragment_begin = S.lights_fragment_begin.replace(
    "( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap",
    "( facing && directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap",
  );
  S.lights_physical_pars_fragment = S.lights_physical_pars_fragment.replace(
    "vec3 irradiance = dotNL * directLight.color;",
    "vec3 irradiance = dotNL * directLight.color;\n\t#ifndef USE_CLEARCOAT\n\t\tif ( max( irradiance.r, max( irradiance.g, irradiance.b ) ) <= 0.0 ) return;\n\t#endif",
  );
  S.lights_pars_begin = FIELD + OPEN + S.lights_pars_begin;
  // the light of the sky itself is less, and warmer, where houses stand close (skyOpenness.js)
  S.lights_fragment_end =
    "#if defined( RE_IndirectDiffuse )\n\t{ vec3 share = skyShare( cameraPosition - vViewPosition * mat3( viewMatrix ), geometryNormal * mat3( viewMatrix ) ); irradiance *= share; iblIrradiance *= share;\n#if defined( RE_IndirectSpecular )\n\tradiance *= mix( vec3( 1.0 ), share, 0.6 );\n#endif\n\t}\n#endif\n" +
    S.lights_fragment_end;
  if (shadeAll.shared) return;
  shadeAll.shared = true;
  const { clone } = THREE.UniformsUtils;
  THREE.UniformsUtils.clone = (u) => Object.assign(clone(u), cloudU, openU); // all of them share the one weather
}
const PATTERN = `varying vec2 vUv; vec2 spot(vec2 p,vec2 n){ p=mod(p,n); vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); v+=dot(v,v.yzx+33.33); return fract((v.xx+v.yz)*v.zy); }
float cells(vec2 p,float n){ p*=n; vec2 i=floor(p),f=p-i; float near=1.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),d=g+spot(i+g,vec2(n))-f; near=min(near,dot(d,d)); } return 1.-sqrt(near); }
float waves(vec2 p,vec2 n){ p*=n; vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.); float c[4]; for(int k=0;k<4;k++){ vec2 g=vec2(k&1,k>>1); float a=6.2831853*spot(i+g,n).x; c[k]=dot(vec2(cos(a),sin(a)),f-g); } return mix(mix(c[0],c[1],u.x),mix(c[2],c[3],u.x),u.y); }
float sum(vec2 p,float n){ return .62*cells(p,n)+.26*cells(p,n*2.)+.12*cells(p,n*4.); }
void main(){ float b=0.,s=.5; for(int i=0;i<5;i++){ b+=s*waves(vUv,vec2(5.*exp2(float(i)))); s*=.55; } b=clamp(.5+.95*b,0.,1.); float u=sum(vUv,8.); b=clamp((b-(1.-u)*.42)/(1.-(1.-u)*.42),0.,1.); gl_FragColor=vec4(b,sum(vUv,22.),sum(vUv+vec2(.37,.17),22.),1.); }`;
const RAYS = `layout(location=0) out vec4 o0; layout(location=1) out highp float o1; varying highp vec3 way; varying highp vec2 at; uniform sampler2D tOld; uniform highp sampler2D tFar; uniform highp mat4 uOld; uniform int uFresh; uniform float uN; uniform vec3 uSun,uShade,uHaze; uniform highp vec3 uEye;
${FIELD}
const highp mat3 L1=mat3(.8,-.6,0.,.36,.48,-.8,.48,.64,.6),L2=mat3(.6,0.,.8,.48,.8,-.36,-.64,.6,.48); float met=0.;
float bumps(highp vec3 p,float s,float l){ highp float z=p.z/s,i=floor(z); float f=z-i; vec2 q=textureLod(clShape,p.xy/(s*22.)+i*vec2(.37,.17),l).gb; return mix(q.x,q.y,f*f*(3.-2.*f)); }
float body(highp vec2 p,float h,float l,float g){ return textureLod(clShape,p/9600.,l).r+g-.5*h*h-.2*(1.-smoothstep(0.,.1,h)); }
float thick(float b,highp vec2 p,highp float y,float l){ highp vec3 a=vec3(p,y); float big=bumps(a*L1,210.,l+1.),small=bumps(a*L2+45.*big,66.,l+1.); return clamp((1.35*b-.06-.17*(1.-big)-.085*(1.-small))*7.,0.,1.); }
vec3 lightOf(highp vec2 p,float h,float l,float g,float ahead){ float up=h+clSunDir.y*200./${DEEP}.,deep=420.*clamp((textureLod(clShape,(p+clSunDir.xz*200.)/9600.,l+1.).r+g-.5*up*up)*5.,0.,1.)*step(up,1.); return uSun*(.72*exp(-deep*.011)+.28*exp(-deep*.0022))*(.55+ahead)+uShade*(.5+.65*h); }
highp float reach(highp float rise,highp float up){ return 2.*abs(up)/(abs(rise)+sqrt(max(rise*rise+up*3.14e-7,0.))); }
vec4 along(vec3 r,highp float eye,float jit){ highp float under=clHigh-eye; if(r.y<=.004||under<=0.) return vec4(0.); highp float a=max(reach(r.y,under),150.),b=reach(r.y,under+${DEEP}.); float shown=1.-smoothstep(30000.,52000.,a); if(shown<=0.) return vec4(0.); b=min(b,a+5200.);
  // long steps look for a cloud; where one begins, the last of them is walked again in short ones
  highp float wide=(b-a)/8.,small=wide/7.,last=wide,t=a+wide*jit; bool close=false; int miss=0; float l=max(log2(a/16000.),0.),face=dot(r,clSunDir),g=clGathered(uEye.xz+r.xz*.5*(a+b)),ahead=.16+1.5*pow(max(0.,face),9.)+.3*pow(max(0.,face),2.),left=1.,m=0.; vec3 sum=vec3(0.);
  for(int i=0;i<30&&left>.03&&t<b+small;i++){ highp vec2 p=uEye.xz+r.xz*t+clDrift; highp float y=eye+r.y*t+t*t*7.86e-8-clHigh; float h=clamp(y/${DEEP}.,0.,1.),d=body(p,h,l,g); if(d<=0.){ if(close&&++miss>3) close=false; last=close?small:clamp(-1200.*d,small,wide); t+=last; continue; } if(!close){ close=true; miss=0; t=max(t-last,a)+small*jit; continue; }
    float k=thick(d,p,y,l); if(k>0.){ float gone=1.-exp(-k*small*.03); sum+=left*gone*lightOf(p,h,l,g,ahead); m+=left*gone*t; left*=1.-gone; } t+=small; }
  if(left<.98) met=m/(1.-left); float A=min((1.-left)/.97,1.); sum/=.97; float air=exp(-a/21000.); return vec4(mix(uHaze*A,sum,air),A)*shown; }
void main(){ highp vec3 r=normalize(way); highp float eye=uEye.y; highp vec4 w=uOld*vec4(r*textureLod(tFar,at,0.).r+uEye,1.); w.xy=w.xy/w.w*.5+.5; bool known=w.w>0.&&all(lessThan(abs(w.xy-.5),vec2(.5))); if(known){ o0=textureLod(tOld,w.xy,0.); o1=textureLod(tFar,w.xy,0.).r; ivec2 q=ivec2(gl_FragCoord.xy)>>4&1; if(q.x+2*q.y!=uFresh) return; }
  vec4 n=along(r,eye,fract(52.9829189*fract(dot(gl_FragCoord.xy+uN*5.588,vec2(.06711056,.00583715))))); o0=known?mix(n,o0,.7):n; o1=met>0.?met:min(reach(max(r.y,.004),clHigh-eye+300.),60000.); }`;
export class Clouds {
  constructor(view) {
    this.v = view;
    this.n = 0;
    this.rt = [0, 1].map(() => {
      const t = new THREE.WebGLRenderTarget(8, 8, { count: 2, type: THREE.HalfFloatType, depthBuffer: false });
      Object.assign(t.textures[1], {
        type: THREE.FloatType,
        format: THREE.RedFormat,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
      });
      return t;
    });
    this.M = new THREE.Matrix4();
    this.size = new THREE.Vector2();
    const sh = (this.shape = new THREE.WebGLRenderTarget(512, 512, {
        depthBuffer: false,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
      })),
      R = view.renderer,
      q = new FullScreenQuad(
        new THREE.ShaderMaterial({
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
          vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",
          fragmentShader: PATTERN,
        }),
      );
    R.setRenderTarget(sh);
    q.render(R);
    R.setRenderTarget(null);
    q.material.dispose();
    q.dispose();
    cloudU.clShape.value = sh.texture;
    this.u = {
      ...cloudU,
      tOld: { value: null },
      tFar: { value: null },
      uOld: { value: new THREE.Matrix4() },
      uFresh: { value: 0 },
      uN: { value: 0 },
      uSun: { value: new THREE.Color() },
      uShade: { value: new THREE.Color() },
      uHaze: { value: new THREE.Color() },
      uEye: { value: new THREE.Vector3() },
      uP: { value: new THREE.Vector2() },
      uV: { value: new THREE.Matrix4() },
    };
    this.q = new FullScreenQuad(
      new THREE.ShaderMaterial({
        glslVersion: G3,
        uniforms: this.u,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        vertexShader:
          "varying highp vec3 way; varying highp vec2 at; uniform vec2 uP; uniform mat4 uV; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); way=vec3(position.xy/uP,-1.)*mat3(uV); }",
        fragmentShader: RAYS,
      }),
    );
  }
  // the weather decides how many there are; under a closed sky the grey ceiling of the dome takes over
  step(dt, ov, night, ground) {
    const D = cloudU.clDrift.value;
    D.x -= dt * 7.5;
    D.y += dt * 3.2;
    cloudU.clHigh.value = ground + 1450;
    const aim = clamp(lerp(0.6, 0.86, Math.min(1, ov * 1.6)), 0, 1);
    this.amt = lerp(this.amt ?? aim, aim, 1 - Math.exp(-dt * 0.12));
    this.shown = 1 - clamp((ov - 0.55) / 0.3, 0, 1);
    cloudU.clAmount.value = this.shown > 0 ? this.amt - 0.4 * (1 - this.shown) : 0;
    cloudU.clSunDir.value.copy(this.v.sunDir);
  }
  march(cam, S, night) {
    if (cloudU.clAmount.value <= 0) return;
    const R = this.v.renderer,
      U = this.u,
      s = R.getDrawingBufferSize(this.size),
      w = Math.max(16, Math.ceil(s.x * 0.4)),
      h = Math.max(16, Math.ceil(s.y * 0.4)),
      cut = this.w !== w || this.h !== h || this.cut || Math.abs((this.v.lastH || 0) - (this.lh ?? 99)) > 0.25;
    this.lh = this.v.lastH || 0;
    if (this.w !== w || this.h !== h) {
      this.w = w;
      this.h = h;
      for (const t of this.rt) t.setSize(w, h);
    }
    this.cut = 0;
    const k = ++this.n & 1;
    cam.updateMatrixWorld();
    U.tOld.value = this.rt[1 - k].textures[0];
    U.tFar.value = this.rt[1 - k].textures[1];
    if (cut) U.uOld.value.multiplyScalar(0);
    else U.uOld.value.copy(this.M);
    U.uFresh.value = this.n & 3;
    U.uN.value = this.n % 64;
    const e = cam.projectionMatrix.elements;
    U.uP.value.set(e[0], e[5]);
    U.uV.value.copy(cam.matrixWorldInverse);
    const d = 1 - night;
    U.uSun.value.copy(S.sunC.value).multiplyScalar(1.55 * d + 0.035);
    U.uShade.value
      .copy(S.hor.value)
      .lerp(S.top.value, 0.42)
      .multiplyScalar(0.8 * d + 0.5 * night);
    U.uHaze.value.copy(S.hor.value);
    U.uEye.value.setFromMatrixPosition(cam.matrixWorld);
    const t0 = R.getRenderTarget();
    R.setRenderTarget(this.rt[k]);
    this.q.render(R);
    R.setRenderTarget(t0);
    this.M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    S.uClT.value = this.rt[k].textures[0];
    S.uClM.value.copy(this.M);
    S.uClOn.value = this.shown;
  }
  dispose() {
    for (const t of [...this.rt, this.shape]) t.dispose();
    this.q.material.dispose();
    this.q.dispose();
    cloudU.clShape.value = null;
    cloudU.clAmount.value = 0;
  }
}
