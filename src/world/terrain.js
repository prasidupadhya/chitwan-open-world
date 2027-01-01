// Ground and rivers. One grid drawn many times; the graphics card reads heights, land class and satellite colour from textures, so nothing is built while you ride.
import * as THREE from "three";
import { dry } from "../render/dampSurfaces.js";
import { FILE } from "../engine/assets.js";
import { underway } from "../engine/loading.js";
import { LOOK, NZ, WET, tNz, wetU } from "../render/filmLook.js";
import { trueColours } from "../render/trueColours.js";
import { RG, STEP, TAU, clamp, hyp, rngOf } from "./world.js";

const N = 32;
export const TER = `precision highp sampler2DArray; uniform sampler2DArray tH; uniform highp sampler2DArray tC;
float hsh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
${NZ}float vno(vec2 p)${LOOK}
float hAt(ivec2 c,int L){ vec4 t=texelFetch(tH,ivec3(clamp(c,ivec2(0),ivec2(512)),L),0); return (floor(t.r*255.+.5)*256.+floor(t.g*255.+.5)-100.)*.1; }
float kAt(ivec2 c,int L){ return floor(texelFetch(tH,ivec3(clamp(c,ivec2(0),ivec2(512)),L),0).b*255.+.5); }
float hTri(vec2 p,int L){ vec2 q=clamp(p/16.,vec2(0),vec2(511.999)); ivec2 c=ivec2(q); vec2 f=q-vec2(c); float a=hAt(c,L),b=hAt(c+ivec2(1,0),L),d=hAt(c+ivec2(0,1),L),e=hAt(c+ivec2(1,1),L); return f.x+f.y<=1.?a+(b-a)*f.x+(d-a)*f.y:e+(d-e)*(1.-f.x)+(b-e)*(1.-f.y); }
float isF(ivec2 c,int L){ float k=floor(kAt(c,L)/10.); return k==1.?1.:k==2.?.62:0.; }
float canopy(ivec2 c,int L){ float k=isF(c,L); if(k<.1) return 0.; float n=min(min(isF(c+ivec2(1,0),L),isF(c-ivec2(1,0),L)),min(isF(c+ivec2(0,1),L),isF(c-ivec2(0,1),L))); if(n<.1) return 0.; float w=(isF(c+ivec2(3,0),L)+isF(c-ivec2(3,0),L)+isF(c+ivec2(0,3),L)+isF(c-ivec2(0,3),L)+isF(c+ivec2(6,5),L)+isF(c-ivec2(6,5),L)+isF(c+ivec2(-5,6),L)+isF(c-ivec2(-5,6),L))/8.; return k*smoothstep(.55,1.,w)*(16.+7.*hsh(vec2(c)*1.7+3.)); /* the wood rises over a hundred metres, a small grove not at all: no pyramids */ }
// field mosaic: 0 stubble, 1 mustard in flower, 2 young wheat, 3 ploughed
vec3 parcel(vec2 p,vec3 sat){ vec2 w=p+vec2(vno(p*.012),vno(p*.012+9.))*22.; float s=step(.5,hsh(floor(w/260.))); w=s>.5?w:w.yx; vec2 g=vec2(46.,27.),c=floor(w/g),f=abs(fract(w/g)-.5)*g; float e=min(g.x*.5-f.x,g.y*.5-f.y),r=hsh(c+7.); float green=smoothstep(.92,1.3,sat.g/max(sat.r,.02)); float k=r<green*.52?1.:r<green?2.:r<green+(1.-green)*.72?0.:3.; return vec3(k,e,hsh(c+31.)); }`;
const KINDS = 9; // meadow, tall grass, soil, leaf litter, cobbles, sand, stubble, crop, rock (scripts/nature/model_nature.py)
/** The nine grounds as one texture, the height in the alpha channel. In the picture they stand under one another, colour left and height right. */
function grounds(picture, size) {
  const c = document.createElement("canvas");
  c.width = size * 2;
  c.height = size;
  const g = c.getContext("2d", { willReadFrequently: true }),
    d = new Uint8Array(size * size * 4 * KINDS);
  g.imageSmoothingQuality = "high";
  for (let k = 0, o = 0; k < KINDS; k++) {
    const h = picture.height / KINDS;
    g.drawImage(picture, 0, k * h, h * 2, h, 0, 0, size * 2, size);
    const q = g.getImageData(0, 0, size * 2, size).data;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++, o += 4) {
        const i = (y * size * 2 + x) * 4;
        d[o] = q[i];
        d[o + 1] = q[i + 1];
        d[o + 2] = q[i + 2];
        d[o + 3] = q[i + size * 4];
      }
  }
  const t = new THREE.DataArrayTexture(d, size, size, KINDS);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  t.onUpdate = () => {
    t.image.data = null;
    t.source.dataReady = false;
  };
  return t;
}

const lay = (mesh, x, z, s, lx, lz, L) => {
    const { iO, iL } = mesh.geometry.attributes;
    if (mesh.n >= 420) return;
    iO.setXYZ(mesh.n, x, z, s);
    iL.setXYZ(mesh.n++, lx, lz, L);
  },
  show = (mesh) => {
    const g = mesh.geometry;
    g.instanceCount = mesh.n;
    g.attributes.iO.needsUpdate = g.attributes.iL.needsUpdate = true;
    mesh.visible = mesh.n > 0;
  };
export class Terrain {
  constructor(view, Q) {
    this.view = view;
    this.w = view.w;
    this.R = view.renderer;
    this.max = 9;
    this.free = [...Array(this.max).keys()];
    this.lay = new Map();
    this.cs = Q.sat || 1024;
    const S = 513;
    const arr = (w, srgb, mip, wrap = THREE.ClampToEdgeWrapping) => {
      const t = new THREE.DataArrayTexture(null, w, w, this.max);
      t.wrapS = t.wrapT = wrap;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.magFilter = mip ? THREE.LinearFilter : THREE.NearestFilter;
      t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter;
      t.generateMipmaps = !!mip;
      t.anisotropy = mip ? 4 : 1;
      t.source.dataReady = false;
      t.needsUpdate = true;
      this.R.initTexture(t);
      return t;
    };
    this.tH = arr(S);
    this.tL = arr(129);
    this.tC = arr(this.cs, 1, 1);
    const size = Q.mat || 512;
    if (trueColours()) this.mats = grounds(view.assets.ground, size);
    else this.pour((this.mats = arr(size, 1, 1, THREE.RepeatWrapping)), view.assets.ground, size);
    this.u = {
      tH: { value: this.tH },
      tL: { value: this.tL },
      tC: { value: this.tC },
      tM: { value: this.mats },
      tP: { value: null },
      uP: { value: new THREE.Vector4(1e9, 1e9, 512, 0) },
      uT: { value: 0 },
      uFar: { value: new THREE.Vector2(330, 430) },
      tNz,
    };
    const g = new THREE.PlaneGeometry(1, 1),
      n = N + 3,
      p = [],
      ix = [];
    for (let b = 0; b < n; b++)
      for (let a = 0; a < n; a++) {
        const s = a === 0 || b === 0 || a === n - 1 || b === n - 1 ? 1 : 0;
        p.push(clamp(a - 1, 0, N) / N, s, clamp(b - 1, 0, N) / N);
        if (a < n - 1 && b < n - 1) {
          const q = b * n + a;
          ix.push(q, q + n, q + 1, q + 1, q + n, q + n + 1);
        }
      }
    g.dispose();
    this.grid = { p: new THREE.Float32BufferAttribute(p, 3), i: new THREE.Uint16BufferAttribute(ix, 1) };
    this.org = new THREE.Vector3();
    this.mat = this.groundMat(Q.pbr);
    this.main = this.inst(this.mat);
    this.bg = this.inst(this.mat);
    this.water = this.inst(this.waterMat(Q.pbr));
    this.waterBg = this.inst(this.water.material);
    this.main.receiveShadow = true;
    this.water.renderOrder = 3;
    this.main.renderOrder = 6;
    /* the ground is drawn after the houses and roads: what they cover is never coloured */ view.scene.add(
      this.main,
      this.water,
    );
    view.bg.add(this.bg, this.waterBg);
    for (const r of this.w.regions.values()) if (r.ras) this.add(r);
    this.w.onRegion = (r) => this.add(r);
    this.w.offRegion = (r) => this.drop(r);
  }
  inst(m) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", this.grid.p);
    g.setAttribute("normal", this.grid.p);
    g.setIndex(this.grid.i);
    const A = (s) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(420 * s), s);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    g.setAttribute("iO", A(3));
    g.setAttribute("iL", A(3));
    g.instanceCount = 0;
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    return o;
  }
  up(t, L, w, src, f = 0) {
    const R = this.R,
      gl = R.getContext(),
      q = R.properties.get(t).__webglTexture;
    R.state.bindTexture(gl.TEXTURE_2D_ARRAY, q);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    if (src.byteLength !== undefined)
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, L, w, w, 1, gl.RGBA, gl.UNSIGNED_BYTE, src);
    else gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, L, w, w, 1, gl.RGBA, gl.UNSIGNED_BYTE, src);
    if (f) gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    R.resetState();
  }
  /** The nine grounds without a look at their points, for browsers that do not show them: all are equally high. */
  pour(texture, picture, size) {
    const c = Object.assign(document.createElement("canvas"), { width: size, height: size }),
      g = c.getContext("2d"),
      h = picture.height / KINDS;
    g.globalAlpha = 0.5; // the height
    g.imageSmoothingQuality = "high";
    for (let k = 0; k < KINDS; k++) {
      g.clearRect(0, 0, size, size);
      g.drawImage(picture, 0, k * h, h, h, 0, 0, size, size);
      this.up(texture, k, size, c, k === KINDS - 1);
    }
  }
  add(r) {
    if (this.lay.has(r.k)) return;
    if (!this.free.length) {
      let far = null,
        d = -1;
      for (const o of this.lay.values()) {
        const q = this.w.regD(o.r.k, this.cx || 0, this.cz || 0);
        if (q > d) {
          d = q;
          far = o;
        }
      }
      if (!far) return;
      this.drop(far.r);
    }
    const L = this.free.pop(),
      o = { r, L, wet: new Uint8Array(256), col: 0 };
    this.lay.set(r.k, o);
    const n = 513,
      a = new Uint8Array(n * n * 4),
      { h, c, l } = r.ras;
    for (let i = 0; i < n * n; i++) {
      a[i * 4] = h[i] >> 8;
      a[i * 4 + 1] = h[i] & 255;
      a[i * 4 + 2] = c[i];
      a[i * 4 + 3] = 255;
      if (c[i] % 10 > 4) {
        const x = i % n,
          y = (i / n) | 0;
        o.wet[Math.min(15, y >> 5) * 16 + Math.min(15, x >> 5)] = 1;
      }
    }
    this.up(this.tH, L, n, a);
    const b = new Uint8Array(129 * 129 * 4);
    for (let i = 0; i < 129 * 129; i++) {
      b[i * 4] = l[i] >> 8;
      b[i * 4 + 1] = l[i] & 255;
      b[i * 4 + 3] = 255;
    }
    this.up(this.tL, L, 129, b);
    const flat = async () => {
      let s;
      if (r.ras.fake) {
        const c = document.createElement("canvas");
        c.width = c.height = this.cs;
        const g = c.getContext("2d");
        g.fillStyle = "#4e5b3c";
        g.fillRect(0, 0, this.cs, this.cs);
        s = await createImageBitmap(c);
      } else {
        // BLOCKED as KTX2: every setting needs these pictures in another size, in the layers of one array that is filled while
        // you travel. A compressed picture cannot be resized, and with all sizes the map would be a third larger to download.
        const q = await fetch(FILE(`map/color/${r.k}.jpg`));
        s = await createImageBitmap(await q.blob(), {
          resizeWidth: this.cs,
          resizeHeight: this.cs,
          resizeQuality: "medium",
          colorSpaceConversion: "none",
          premultiplyAlpha: "none",
        });
      }
      if (this.lay.get(r.k) === o) {
        this.up(this.tC, L, this.cs, s, 1);
        o.col = 1;
        this.dirty = 1;
      }
      s.close?.();
    };
    o.p = underway(flat()).catch(() => {
      o.col = 1;
    });
    this.dirty = 1;
  }
  drop(r) {
    const o = this.lay.get(r.k);
    if (!o) return;
    this.lay.delete(r.k);
    this.free.push(o.L);
    this.dirty = 1;
  }
  layer(i, j) {
    return this.lay.get(i + "_" + j)?.L ?? -1;
  }
  groundMat(pbr) {
    const m = pbr ? new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0 }) : new THREE.MeshLambertMaterial();
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u, wetU);
      s.vertexShader = s.vertexShader
        .replace(
          "#include <common>",
          `#include <common>\nattribute vec3 iO,iL; uniform vec2 uFar; varying vec2 vL; varying vec3 vWp; flat varying int vLay; varying float vCan; ${TER}`,
        )
        .replace(
          "#include <beginnormal_vertex>",
          `int L=int(iL.z+.5); vLay=L; float sz=iO.z; vL=iL.xy+position.xz*sz; ivec2 cc=ivec2(vL/16.+.5); int sp=max(1,int(sz/512.+.5)); vec3 wp=vec3(modelMatrix[3].x+iO.x+position.x*sz,0.,modelMatrix[3].z+iO.y+position.z*sz); float h0=hAt(cc,L); float cd=distance(vec3(wp.x,h0,wp.z),cameraPosition),cf=smoothstep(uFar.x,uFar.y,cd); float cn=canopy(cc,L); vCan=cf*step(.1,cn);
#define HC(o) (hAt(cc+(o),L)+cf*canopy(cc+(o),L))
vec3 objectNormal=normalize(vec3(HC(ivec2(-sp,0))-HC(ivec2(sp,0)),32.*float(sp),HC(ivec2(0,-sp))-HC(ivec2(0,sp)))); float ph=h0+cf*cn-position.y*(4.+sz*.05);`,
        )
        .replace(
          "#include <begin_vertex>",
          "vec3 transformed=vec3(iO.x+position.x*sz,ph-modelMatrix[3].y,iO.y+position.z*sz); vWp=vec3(wp.x,ph,wp.z);",
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\nvarying vec2 vL; varying vec3 vWp; flat varying int vLay; varying float vCan; uniform sampler2DArray tM; uniform sampler2D tP; uniform vec4 uP; ${TER}
${WET}
float gS=0.,gH,gPud=0.,gWet=0.; vec3 matl(float k,vec2 p,vec2 dx,vec2 dy,out float h){ float s=k==4.?.53:k==1.||k==0.?.4375:k==8.?.125:.25; vec4 a=textureGrad(tM,vec3(p*s,k),dx*s,dy*s),b=textureGrad(tM,vec3(p.yx*s*.21+.3,k),dx.yx*s*.21,dy.yx*s*.21); h=a.a; float w=k==4.?.16:.45; return a.rgb*(1.-w+w*b.rgb/max(textureLod(tM,vec3(.5,.5,k),8.).rgb,.02)); }
float lie[9]; // how much of every ground lies here
void lay(int a,int b,float m,float w){ lie[a]+=w*(1.-m); lie[b]+=w*m; }
void lies(float c,float n,float lawn,vec3 field,float w){
 if(c==0.) lay(0,2,smoothstep(.62,.86,n),w);
 else if(c==1.) lay(3,0,smoothstep(.6,.85,n)*.6,w);
 else if(c==2.) lay(0,3,smoothstep(.36,.62,n),w);
 else if(c==3.){ lay(1,1,0.,w*(1.-lawn)); lay(0,2,smoothstep(.55,.8,n),w*lawn); }
 else if(c==4.){ int k=field.x<.5?6:field.x<2.5?7:2; lay(0,k,smoothstep(.4,1.1,field.y-vno(vL*.7)*.5),w); }
 else if(c==5.) lay(0,2,smoothstep(.44,.74,n),w);
 else if(c==6.) lay(5,4,smoothstep(.32,.54,n),w);
 else if(c==7.) lay(4,4,0.,w);
 else if(c==10.) lay(8,8,0.,w);
 else lay(0,0,0.,w); }`,
        )
        .replace(
          "#include <map_fragment>",
          `vec3 sat=texture(tC,vec3(vL/8192.,float(vLay))).rgb; vec2 gx=dFdx(vL),gy=dFdy(vL); float dd=length(vViewPosition); vec4 pw=vec4(0.,0.,.5,0.); vec2 pu=(vWp.xz-uP.xy)/uP.z; if(max(abs(pu.x),abs(pu.y))<.5) pw=texture(tP,pu+.5); float pe=smoothstep(.5,.42,max(abs(pu.x),abs(pu.y))); if(pw.r>.5&&pe>.5) discard;
vec3 alb=sat*mix(1.,.8,vCan); gH=0.; float nk=1.-smoothstep(170.,460.,dd);
if(nk>0.&&vCan<.5){
 vec2 j=vec2(vno(vL*.11),vno(vL*.11+40.))-.5; j=j*20.+(vec2(vno(vL*.9),vno(vL*.9+7.))-.5)*4.;
 vec2 at=(vL+j)/16.,f=smoothstep(.2,.8,fract(at)); ivec2 ci=ivec2(at);
 float n=vno(vL*.23)*.65+vno(vL*1.3)*.35,lawn=1.-smoothstep(.40,.52,vno(vL*.022+20.)),wood=0.,crop=0.; vec3 field=vec3(-1.);
 for(int i=0;i<9;i++) lie[i]=0.;
 for(int i=0;i<4;i++){ ivec2 o=ivec2(i&1,i>>1); float c=floor(kAt(ci+o,vLay)/10.),w=(o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y); if(c==4.){ if(field.x<0.) field=parcel(vL,sat); crop+=w; } if(c==1.||c==2.) wood+=w; lies(c,n,lawn,field,w); }
 lie[2]+=smoothstep(.1,.9,pw.g*pe)*1.5;
 // the two that there is most of meet: whichever stands higher at a point covers the other, so blades lie over soil and sand between stones
 int k1=0,k2=0; float w1=-1.,w2=-1.; for(int i=0;i<9;i++){ float w=lie[i]; if(w>w1){ w2=w1; k2=k1; w1=w; k1=i; } else if(w>w2){ w2=w; k2=i; } }
 float h1,h2=0.,m=0.; vec3 dc=matl(float(k1),vL,gx,gy,h1),av=textureLod(tM,vec3(.5,.5,k1),9.).rgb; gS=k1==2?1.:k1==0?.45:0.;
 if(w2>.04){ vec3 d2=matl(float(k2),vL,gx,gy,h2); m=smoothstep(-.22,.22,(w2-w1)/(w1+w2)+(h2-h1)*.8); dc=mix(dc,d2,m); av=mix(av,textureLod(tM,vec3(.5,.5,k2),9.).rgb,m); gS=mix(gS,k2==2?1.:k2==0?.45:0.,m); h1=mix(h1,h2,m); }
 if(crop>0.&&field.x>2.5){ float fr=sin(vL.x*5.2); dc*=mix(1.,.76+.2*fr,crop); h1+=fr*.3*crop; } // the furrows of the plough
 if(crop>0.&&field.x>.5&&field.x<1.5) dc=mix(dc,vec3(.62,.5,.03),.5*crop*smoothstep(20.,120.,dd)); // mustard in flower, from afar
 { float ql=dot(clamp(sat*1.12/max(av,.03),.35,2.2),vec3(.3,.5,.2)); dc*=mix(1.,ql,.6-.48*wood-.25*crop); } // brightness from the satellite
 dc*=mix(1.,.55+pw.b*.95,pe*(1.-step(pw.b,.02)));
 if(wood>0.) dc*=mix(1.,mix(.46,1.12,smoothstep(.36,.66,vno(vL*.33+uClk*.05)*.55+vno(vL*1.25-uClk*.09)*.3+vno(vL*3.7)*.15)),wood);
 alb=mix(alb,dc,nk); gH=h1*nk*(1.-smoothstep(12.,60.,dd)); }
alb*=mix(1.,.86+.28*vno(vL*.02),.8); if(uWet>.01){ float nr=1.-smoothstep(35.,75.,dd); gWet=uWet; if(nr>0.&&gS>.1) gPud=pudOf(vWp.xz,-.055+.05*(gS-.45))*nr*smoothstep(.2,.6,gS); alb*=mix(1.,.62,gWet*(.5+.5*gS)); alb=mix(alb,alb*vec3(.7,.62,.52),gPud); gH*=(1.-gPud)*(1.-.75*gWet); } diffuseColor.rgb=alb;`,
        );
      s.fragmentShader = s.fragmentShader.replace(
        "#include <opaque_fragment>",
        "if(gPud>.01){ vec3 V=normalize(cameraPosition-vWp); float F=.02+.98*pow(1.-clamp(V.y,0.,1.),5.); outgoingLight=mix(outgoingLight,mirror(vWp,ripple(vWp.xz)+(vec2(wn(vWp.xz*3.+uClk*.7),wn(vWp.zx*3.-uClk*.6))-.5)*.004,0.),gPud*clamp(F*1.9+.14,0.,.92)); }\n#include <opaque_fragment>",
      );
      if (pbr)
        s.fragmentShader = s.fragmentShader
          .replace(
            "#include <roughnessmap_fragment>",
            "float roughnessFactor=mix(mix(roughness,.5,gWet*(.35+.45*gS)),.06,gPud);",
          )
          .replace(
            "#include <normal_fragment_maps>",
            "{ vec3 sp=-vViewPosition,sx=dFdx(sp),sy=dFdy(sp),r1=cross(sy,normal),r2=cross(normal,sx); float dt=dot(sx,r1); vec2 hh=vec2(dFdx(gH),dFdy(gH))*.05; vec3 gr=sign(dt)*(hh.x*r1+hh.y*r2); normal=normalize(abs(dt)*normal-gr); }",
          );
    };
    m.customProgramCacheKey = () => "ter4" + !!pbr;
    return dry(m);
  }
  waterMat(pbr) {
    const SZ = 256,
      H = new Float32Array(SZ * SZ),
      r = rngOf(5);
    for (let k = 0; k < 46; k++) {
      const fx = Math.round((r() - 0.5) * 22),
        fy = Math.round((r() - 0.5) * 22),
        a = 1 / (1 + hyp(fx, fy)),
        ph = r() * TAU;
      for (let y = 0; y < SZ; y++)
        for (let x = 0; x < SZ; x++) H[y * SZ + x] += a * Math.sin(((fx * x + fy * y) / SZ) * TAU + ph);
    }
    const d = new Uint8Array(SZ * SZ * 4),
      h = (a, b) => H[(b & 255) * SZ + (a & 255)];
    for (let y = 0; y < SZ; y++)
      for (let x = 0; x < SZ; x++)
        d.set(
          [
            128 + clamp((h(x - 1, y) - h(x + 1, y)) * 150, -127, 127),
            128 + clamp((h(x, y - 1) - h(x, y + 1)) * 150, -127, 127),
            255,
            255,
          ],
          (y * SZ + x) * 4,
        );
    const t = (this.waterN = new THREE.DataTexture(d, SZ, SZ));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    const m = pbr
      ? new THREE.MeshStandardMaterial({ roughness: 0.09, transparent: true, envMapIntensity: 1.25 })
      : new THREE.MeshPhongMaterial({ shininess: 140, specular: 0x9fb4ba, transparent: true });
    this.u.tN = { value: t };
    this.u.uW = { value: new THREE.Color("#186b86") };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u, wetU);
      s.vertexShader = s.vertexShader
        .replace(
          "#include <common>",
          `#include <common>\nattribute vec3 iO,iL; varying vec2 vL; flat varying int vLay; varying float vY; uniform sampler2DArray tL; ${TER}\nfloat lv(ivec2 c,int L){ vec4 t=texelFetch(tL,ivec3(clamp(c,ivec2(0),ivec2(128)),L),0); return (floor(t.r*255.+.5)*256.+floor(t.g*255.+.5)-100.)*.1; }`,
        )
        .replace(
          "#include <beginnormal_vertex>",
          "int L=int(iL.z+.5); vLay=L; float sz=iO.z; vL=iL.xy+position.xz*sz; vec2 q=vL/64.; ivec2 c=ivec2(q); vec2 f=q-vec2(c); float y=mix(mix(lv(c,L),lv(c+ivec2(1,0),L),f.x),mix(lv(c+ivec2(0,1),L),lv(c+ivec2(1,1),L),f.x),f.y); vY=y; vec3 objectNormal=vec3(0.,1.,0.);",
        )
        .replace(
          "#include <begin_vertex>",
          "vec3 transformed=vec3(iO.x+position.x*sz,y-modelMatrix[3].y,iO.y+position.z*sz);",
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\nvarying vec2 vL; flat varying int vLay; varying float vY; uniform sampler2DArray tL; uniform sampler2D tN; uniform float uT; uniform vec3 uW; vec3 gN; float ds; ${TER}\n${WET}\nfloat lv(ivec2 c,int L){ vec4 t=texelFetch(tL,ivec3(clamp(c,ivec2(0),ivec2(128)),L),0); return (floor(t.r*255.+.5)*256.+floor(t.g*255.+.5)-100.)*.1; }`,
        )
        .replace(
          "#include <map_fragment>",
          "ivec2 cc=ivec2(vL/16.+.5); if(mod(kAt(cc,vLay),10.)<4.5) discard; float dep=vY-hTri(vL,vLay); if(dep<.02) discard; ds=length(vViewPosition); float shore=(1.-smoothstep(.05,.32,dep+.12*vno(vL*.8+uT*.25)))*smoothstep(.35,.62,vno(vL*2.7+uT*.4)*.6+vno(vL*7.)*.4); vec3 clr=mix(vec3(.14,.48,.56),uW,1.-exp(-dep*1.9)); diffuseColor=vec4(clr,mix(smoothstep(.0,.28,dep)*.72+smoothstep(.2,1.5,dep)*.26,.98,smoothstep(140.,650.,ds))); diffuseColor=mix(diffuseColor,vec4(.84,.92,.94,.88),shore*.5*(1.-smoothstep(60.,200.,ds)));",
        )
        .replace(
          "#include <normal_fragment_maps>",
          "{ ivec2 lc=ivec2(vL/64.); vec2 fl=vec2(lv(lc-ivec2(3,0),vLay)-lv(lc+ivec2(3,0),vLay),lv(lc-ivec2(0,3),vLay)-lv(lc+ivec2(0,3),vLay)); float fm=length(fl); fl=fm>.05?fl/fm:vec2(.7,-.7); float sp=.35+.7*smoothstep(.1,1.2,fm); vec3 n=vec3(0.); for(int i=0;i<2;i++){ float ph=fract(uT*.12+float(i)*.5),w=1.-abs(ph*2.-1.); vec2 o=fl*sp*(ph-.5)*8.; n+=w*(texture(tN,(vL-o)*.0625+float(i)*.37).xyz*2.-1.)+w*.8*(texture(tN,(vL-o*1.2)*.21875+float(i)*.21).xyz*2.-1.); } n.xy*=mix(.48,.16,smoothstep(40.,500.,ds)); vec3 nw=normalize(vec3(n.x,1.35,n.y)); gN=nw; normal=normalize((viewMatrix*vec4(nw,0.)).xyz); }",
        )
        .replace(
          "#include <opaque_fragment>",
          "{ vec3 wp=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz,V=normalize(cameraPosition-wp); vec3 N=normalize(gN*vec3(1.3,1.,1.3)); float F=.04+.54*pow(1.-clamp(dot(N,V),0.,1.),3.5); vec3 rf=mirror(wp,gN.xz*vec2(.16,.3)*(1.-.6*smoothstep(80.,600.,ds)),smoothstep(120.,900.,ds)*.25); vec3 waterBody=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*1.15+reflectedLight.directSpecular; outgoingLight=mix(waterBody,mix(rf,waterBody,.32),clamp(F,.04,.56)); diffuseColor.a=max(diffuseColor.a,clamp(F*1.2+.55,0.,.98)); }\n#include <opaque_fragment>",
        );
    };
    m.customProgramCacheKey = () => "wat3" + !!pbr;
    return dry(m);
  }
  update(cam, dt) {
    // choose patches: small near, large far
    const x = cam.position.x,
      z = cam.position.z;
    this.cx = x;
    this.cz = z;
    this.u.uT.value += dt;
    const O = this.org;
    if (hyp(O.x - x, O.z - z) > 1200 || !this.on) {
      this.on = 1;
      O.set(Math.round(x / 1024) * 1024, 0, Math.round(z / 1024) * 1024);
      for (const m of [this.main, this.bg, this.water, this.waterBg]) {
        m.position.copy(O);
        m.updateMatrixWorld();
      }
    }
    if ((this.tk = (this.tk | 0) + 1) % 8 === 1)
      for (const [k, r] of this.w.regions)
        if (r.ras && !this.lay.has(k)) {
          // more regions can be loaded than the graphics card holds: the nearest ones must always have their ground
          let far = -1;
          for (const j of this.lay.keys()) far = Math.max(far, this.w.regD(j, x, z));
          if (this.free.length || this.w.regD(k, x, z) < far - 400) {
            this.add(r);
            break;
          }
        }
    const fr = (this.fr ||= new THREE.Frustum());
    fr.setFromProjectionMatrix(
      (this.pm ||= new THREE.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    );
    const { main, bg, water, waterBg } = this;
    main.n = bg.n = water.n = waterBg.n = 0;
    for (const o of this.lay.values()) if (o.r.ras) this.choose(o, 0, 0, RG);
    this.count = main.n + bg.n;
    show(main);
    show(bg);
    show(water);
    show(waterBg);
  }
  /** Puts one square of the ground into the lists for this picture, cut into four as long as it is near. */
  choose(o, lx, lz, s) {
    const { cx: x, cz: z, org: O, fr } = this,
      sp = (this.sp ||= new THREE.Sphere()),
      wx = o.r.x0 + lx,
      wz = o.r.z0 + lz,
      dx = Math.max(wx - x, 0, x - wx - s),
      dz = Math.max(wz - z, 0, z - wz - s),
      d = hyp(dx, dz);
    if (s > 512 && d < s * 1.05) {
      const h = s / 2;
      this.choose(o, lx, lz, h);
      this.choose(o, lx + h, lz, h);
      this.choose(o, lx, lz + h, h);
      this.choose(o, lx + h, lz + h, h);
      return;
    }
    const k = Math.round(clamp((lz + s / 2) / STEP, 0, 512)) * 513 + Math.round(clamp((lx + s / 2) / STEP, 0, 512));
    sp.center.set(wx + s / 2, o.r.ras.h[k] / 10, wz + s / 2);
    sp.radius = s * 0.78 + 60;
    if (!fr.intersectsSphere(sp) && d > 60 && d + s * 1.42 < 2500) return;
    let wt = 0;
    for (let b = lz >> 9; b < (lz + s) >> 9; b++) for (let a = lx >> 9; a < (lx + s) >> 9; a++) wt |= o.wet[b * 16 + a];
    if (d < 2500) {
      lay(this.main, wx - O.x, wz - O.z, s, lx, lz, o.L);
      if (wt) lay(this.water, wx - O.x, wz - O.z, s, lx, lz, o.L);
    }
    if (d + s * 1.42 > 2400) {
      lay(this.bg, wx - O.x, wz - O.z, s, lx, lz, o.L);
      if (wt) lay(this.waterBg, wx - O.x, wz - O.z, s, lx, lz, o.L);
    }
  }
}
