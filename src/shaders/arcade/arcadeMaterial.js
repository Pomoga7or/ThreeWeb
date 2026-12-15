
import * as THREE from 'three';
import vertexShader from './arcadeVertex.glsl';
import fragmentShader from './arcadeFragment.glsl';

export function createArcadeMaterial(texture) {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTexture: { value: texture },
    },
    transparent: false,
    depthWrite: true,
    depthTest: true,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
}
