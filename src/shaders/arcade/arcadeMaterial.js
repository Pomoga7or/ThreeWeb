import * as THREE from 'three';
import vertexShader from './arcadeVertex.glsl';
import fragmentShader from './arcadeFragment.glsl';

export function createArcadeMaterial(texture) {
  const safeTexture = texture || new THREE.Texture();

  return new THREE.ShaderMaterial({
    name: 'ArcadeScreenMaterial',
    vertexShader,
    fragmentShader,
    uniforms: {
      uTexture: { value: safeTexture },
    },
    transparent: false,
    depthWrite: true,
    depthTest: true,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
}