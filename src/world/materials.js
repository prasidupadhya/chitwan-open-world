// Colours, pictures and surfaces that the scene is painted with.

import * as THREE from "three";
import { NZ, tNz } from "../render/filmLook.js";
import { look } from "../render/sharedUniforms.js";
import { OPEN } from "./facadeTextures.js";
import { clamp, lerp } from "./world.js";

export const C = (h) => new THREE.Color(h);

export const surf = (o) => {
  const { bumpMap, bumpScale, roughnessMap, roughness = 0.93, metalness = 0, ...k } = o;
  return look.pbr ? new THREE.MeshStandardMaterial({ ...o, roughness, metalness }) : new THREE.MeshLambertMaterial(k);
};

export const canvas = (w, h, f) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  f(c.getContext("2d"), w, h);
  return c;
};

/** A painted picture, made smaller where the graphics setting has no room for it. */
export const fitted = (c) => {
  const k = look.texture / Math.max(c.width, c.height);
  return k < 1 ? canvas(Math.round(c.width * k), Math.round(c.height * k), (g, w, h) => g.drawImage(c, 0, 0, w, h)) : c;
};

export const tex = (c, rep, srgb = true) => {
  const t = new THREE.CanvasTexture(fitted(c));
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
};

export const roomU = { value: null },
  dayU = { value: new THREE.Vector3(0.1, 0.1, 0.1) }; // the pictures of the rooms, and the daylight that falls into them

export const deep = (m) => {
  const A = [],
    B = [],
    D = [];
  for (let k = 0; k < 32; k++) {
    const o = OPEN[k] || [[0, 0, 0, 0], 0],
      V = (r) =>
        r
          ? new THREE.Vector4(r[0] / 100, 1 - (r[1] + r[3]) / 100, (r[0] + r[2]) / 100, 1 - r[1] / 100)
          : new THREE.Vector4(2, 2, 2, 2);
    A.push(V(o[0]));
    B.push(V(o[2]));
    D.push(o[1]);
  }
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev.call(m, s, r);
    s.fragmentShader = s.fragmentShader
      .replace("diffuseColor.rgb*=vColor.rgb;", "diffuseColor.rgb*=mix(vColor.rgb,vec3(1.),pane);")
      .replace(
        "totalEmissiveRadiance *= vColor.a * uNight * uPow * step(vColor.a,.5+.51*uUp);",
        "totalEmissiveRadiance *= vColor.a * uNight * uPow * step(vColor.a,.5+.51*uUp); totalEmissiveRadiance += inR*uDay*(pane*(1.-cur));",
      );
    Object.assign(s.uniforms, { oA: { value: A }, oB: { value: B }, oD: { value: D }, tRm: roomU, uDay: dayU, tNz });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWp,vWn; flat varying float vId;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvId=fract(sin(dot(position.xyz,vec3(.129898,.78233,.37719)))*4375.8543);vWp=(modelMatrix*vec4(transformed,1.)).xyz; vWn=normal;",
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        NZ +
          "#include <common>\nvarying vec3 vWp,vWn; flat varying float vId; uniform vec4 oA[32],oB[32]; uniform float oD[32]; uniform sampler2D tRm; uniform vec3 uDay;\n// what the line of sight meets in the room behind the glass: h is where it passes the pane, d its way, both in cells of 3.3 by 3.15 metres; the picture is the inside of a box 4 metres deep (scripts/textures/rooms.py)\nvec3 roomAt(vec2 h,vec3 d,float id,float lod){ vec3 w=vec3(d.x,d.y,d.z/4.); if(fract(id*91.7)>.5){ h.x=1.-h.x; w.x=-w.x; } vec3 s=vec3(clamp(h,.001,.999),0.),f=(step(0.,w)*1.-s)/(w+mix(vec3(-1e-4),vec3(1e-4),step(0.,w))); vec3 e=s+w*min(f.x,min(f.y,f.z)); vec2 a=(e.xy*2.-1.)/(1.+.6*e.z)*.488+.5; float k=floor(fract(id*37.3)*7.999); return textureLod(tRm,(vec2(mod(k,4.),1.-floor(k/4.))+a)/vec2(4.,2.),lod).rgb; }",
      )
      .replace(
        "#include <map_fragment>",
        `vec2 fu=vMapUv,hp=fract(vMapUv*vec2(4.,8.)),rl=vec2(.5); float shd=1.,inn=0.; vec3 N0=normalize(vWn),T0=normalize(vec3(N0.z,0.,-N0.x)),V0=normalize(vWp-cameraPosition),dw=vec3(dot(V0,T0)/3.3,V0.y/3.15,max(-dot(V0,N0),.04)); { vec2 c4=fu*vec2(4.,8.); ivec2 ci=ivec2(floor(c4)); int k=clamp(ci.x+(7-ci.y)*4,0,31); float dp=oD[k]; if(dp>0.&&abs(vWn.y)<.3){ vec2 q=fract(c4); vec4 o=oA[k]; if(q.x>oB[k].x&&q.x<oB[k].z&&q.y>oB[k].y&&q.y<oB[k].w) o=oB[k];
    if(q.x>o.x&&q.x<o.z&&q.y>o.y&&q.y<o.w){ vec3 N=normalize(vWn),Tn=normalize(vec3(N.z,0.,-N.x)),V=normalize(vWp-cameraPosition); float vn=max(-dot(V,N),.04); vec3 d=vec3(dot(V,Tn)/3.3,V.y/3.15,vn); float tb=dp/d.z, tx=(d.x>0.?(o.z-q.x):(q.x-o.x))/max(abs(d.x),1e-4), ty=(d.y>0.?(o.w-q.y):(q.y-o.y))/max(abs(d.y),1e-4), t=min(tb,min(tx,ty)); vec2 h=q+d.xy*t; float z=t*d.z; inn=1.;
      if(dp>1.){ float fade=mix(1.,.5,z/dp); if(t==tb){ shd=fade; } else if(t==tx){ h=vec2(mix(o.x,o.z,.06+.88*z/dp),h.y); shd=.72*fade; } else if(d.y>0.){ h=vec2(-1.); shd=1.15*fade; } else { h=vec2(-2.); shd=fade*(mod(floor(z*1.6)+floor((q.x+d.x*t)*5.),2.)<.5?.52:.44); } }
      else { if(t==tb){ hp=h; rl=(h-o.xy)/(o.zw-o.xy); float e=min(min(h.x-o.x,o.z-h.x)*3.3,(o.w-h.y)*3.15); shd=mix(.62,1.,smoothstep(0.,.22,e)); } else { h=vec2(-1.); shd=t==ty&&d.y<0.?.95:.62; } }
      fu=h.x<-.5?h:(floor(c4)+clamp(h,.012,.988))*vec2(.25,.125); inn=dp>1.?2.:1.; } } }
  vec4 sampledDiffuseColor=fu.x<-.5?vec4(.8,.78,.74,1.):textureGrad(map,fu,dFdx(vMapUv)*LODG,dFdy(vMapUv)*LODG); float pane=clamp((1.-sampledDiffuseColor.a)/.55,0.,1.)*step(abs(vWn.y),.3),pxm=length(fwidth(vMapUv)*vec2(13.2,25.2)),clr=1.-smoothstep(.09,.3,pxm),cur=0.; sampledDiffuseColor.a=1.; vec3 inR=vec3(.33,.3,.25),curC=vec3(.5); diffuseColor*=sampledDiffuseColor; diffuseColor.rgb*=shd; if(inn<.5&&abs(vWn.y)<.3){ /* years of rain and dust: large pale and dark fields, and stripes where water runs down */ vec2 wc=vec2(dot(vWp,T0),vWp.y); float field=textureLod(tNz,wc*.0021,0.).r*.6+textureLod(tNz,wc*.0085+.37,0.).r*.4,run=textureLod(tNz,wc*vec2(.013,.0011)+.71,0.).r; diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.74,.72,.68),vec3(1.1),field)*mix(.84,1.05,smoothstep(.15,.6,run)),1.-pane); } float v1=fract(vId*7.13),v2=fract(vId*13.7),v3=fract(vId*29.3); vec3 tn=v1<.3?vec3(1.):v1<.45?vec3(.62,.8,1.15):v1<.6?vec3(1.2,.86,.55):v1<.72?vec3(.7,1.02,.72):v1<.84?vec3(1.1,.72,.85):vec3(.42,.42,.44); bool tower=int(floor(vMapUv.x*4.))+(7-int(floor(vMapUv.y*8.)))*4==12; if(pane>.01){ // glass: a room behind it, curtains in some, all of them a little different
    if(clr>0.) inR=mix(inR,roomAt(hp,dw,tower?(5.5+floor(vId*40.)*8.)/(8.*37.3):vId,clamp(log2(max(pxm*78.,1.)),0.,3.5)),clr); float dr=tower||v3<.22?0.:v3<.8?.1+.3*v2:.62; cur=smoothstep(dr+.012,dr-.012,min(rl.x,1.-rl.x)*(rl.x<-.5?9.:1.)); float fold=.8+.2*sin(hp.x*130.+v1*9.)*clr; curC=mix(vec3(.62,.55,.46),tn*vec3(.62,.5,.42),.75)*fold; cur=mix(dr*1.6,cur,clr); diffuseColor.rgb=mix(diffuseColor.rgb,mix(tower?diffuseColor.rgb*.5:vec3(.022,.027,.03),curC*.75,cur),pane); if(tower) inR*=.55; }
  if(inn>1.5) diffuseColor.rgb*=.82+.3*v2; else if(inn>.5) diffuseColor.rgb*=mix(mix(vec3(1.),tn,.45)*(.62+.6*v2),vec3(1.),pane);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        "totalEmissiveRadiance*=fu.x<-.5?vec3(.5,.44,.34):textureGrad(emissiveMap,fu,dFdx(vMapUv)*LODG,dFdy(vMapUv)*LODG).rgb*mix(1.,shd,.6)*mix(vec3(1.,.86,.62),v1<.12?vec3(.62,.8,1.25):v1>.8?vec3(1.15,.7,.38):vec3(1.05,.95,.8),v2)*(.3+1.15*v3*v3); if(inn>.5&&inn<1.5) totalEmissiveRadiance*=1.-clr; /* bars and frames stand dark against the light */ if(pane>.01){ vec3 lamp=mix(vec3(1.,.72,.42),vec3(.86,.94,1.),step(.72,v1))*(.55+.9*v2),lit=inR*lamp*.62; totalEmissiveRadiance=mix(totalEmissiveRadiance,mix(lit,curC*lamp*.3,cur),pane); }",
      )
      .replace(
        "#include <normal_fragment_maps>",
        "vec3 nf0=normal;\n#include <normal_fragment_maps>\nnormal=mix(normal,nf0,min(inn,1.)); /* no two panes hang quite true */ if(pane>.01) normal=normalize(normal+pane*clr*(vec3(fract(vId*53.1),fract(vId*77.7),.5)-.5)*.035);",
      );
  };
  const k0 = m.customProgramCacheKey;
  m.customProgramCacheKey = () => k0.call(m) + "deep";
  return m;
};

export const PAINT = [
  "#f1e4c8",
  "#efd3b4",
  "#f3efe6",
  "#cfe0cd",
  "#bfd6e2",
  "#ecc4b6",
  "#e8d9a6",
  "#d9b9a0",
  "#c9c3b8",
  "#e8b7a8",
  "#a9c7b5",
  "#f6ead2",
  "#b8b2a6",
  "#d98f72",
  "#e9dcc9",
  "#8fb3c4",
].map(C);

export const arr = (c) => [c.r, c.g, c.b],
  lin = (v) => (v / 255) ** 2.2;

export const roofTint = (b, st, town) => {
  const c = b.col.map(lin),
    m = (c[0] + c[1] + c[2]) / 3 || 0.1;
  // painted metal keeps the colour seen from above, bare metal is grey
  if (st.s === "tin")
    return Math.max(...c) - Math.min(...c) > 0.5 * m ? c.map((v) => clamp((v * 0.5) / m, 0.05, 1)) : [0.62, 0.66, 0.69];
  if (st.s === "mud") return b.i % 3 ? [0.34, 0.2, 0.13] : [0.42, 0.35, 0.22];
  // clear colours stay clear; concrete is grey, not the yellow of the sunlight in the picture
  const k = 0.38 / m,
    s = clamp((Math.max(...c) - Math.min(...c)) / m - 0.35, 0, 0.6);
  return c.map((v) => clamp(lerp(0.38, v * k, 0.3 + 1.1 * s), 0.05, 1));
};

export const NOP = () => {}; // finished tiles never move
