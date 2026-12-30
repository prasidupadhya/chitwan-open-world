// Smooth edges for Low on a computer, without passes after the scene. The canvas itself has no extra samples, because it cannot
// give them back when another graphics setting is chosen. So Low draws into a target of its own and copies that to the screen.
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

export class SmoothEdges {
  constructor(renderer, view, samples) {
    this.renderer = renderer;
    this.view = view;
    const rt = new THREE.WebGLRenderTarget(4, 4, { samples, colorSpace: THREE.SRGBColorSpace });
    rt.isXRRenderTarget = true; // like the canvas: three.js puts the film curve and the screen colours in
    rt.texture.internalFormat = "RGBA8"; // they are in already, so the chip must not add them again
    this.world = { rt };
    this.quad = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: { t: { value: rt.texture } },
        vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",
        fragmentShader: "varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor=texture2D(t,vUv); }",
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
  }
  size(w, h) {
    this.world.rt.setSize(w, h);
  }
  render() {
    const { renderer } = this,
      target = renderer.getRenderTarget();
    renderer.setRenderTarget(this.world.rt);
    this.view.draw();
    renderer.setRenderTarget(target);
    this.quad.render(renderer);
  }
  dispose() {
    this.world.rt.dispose();
    this.quad.material.dispose();
    this.quad.dispose();
  }
}
