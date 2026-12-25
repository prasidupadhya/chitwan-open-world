// Winter haze that is thick on the valley floor and thins out with height, the same in every shader.
import * as THREE from "three";
export const HAZE = `vec3 hazeOf(vec3 c, vec3 fc, float rho, float y0, float dist, float py, float cy){ float H=240.; float a=exp(-max(cy-y0,-20.)/H), t=(py-cy)/H; float k=abs(t)<.002?1.:(1.-exp(-clamp(t,-8.,8.)))/t; return mix(c,fc,1.-exp(-rho*a*k*dist)); }`;
const S = THREE.ShaderChunk;
S.fog_pars_vertex = "#ifdef USE_FOG\n varying float vFogDepth; varying float vFogY;\n#endif";
S.fog_vertex =
  "#ifdef USE_FOG\n vFogDepth = length( mvPosition.xyz ); vFogY = dot( viewMatrix[1].xyz, mvPosition.xyz - viewMatrix[3].xyz );\n#endif";
S.fog_pars_fragment =
  "#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying float vFogY; uniform float fogNear; uniform float fogFar;\n" +
  HAZE +
  "\n#endif";
S.fog_fragment =
  "#ifdef USE_FOG\n gl_FragColor.rgb = hazeOf( gl_FragColor.rgb, fogColor, fogNear, fogFar, vFogDepth, vFogY, cameraPosition.y );\n#endif";
