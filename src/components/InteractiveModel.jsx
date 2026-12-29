import React, { useEffect, useMemo, useState } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { KTX2Loader } from 'three-stdlib';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createPS1Material } from '../shaders/ps1/ps1Material';
import { useGameStore } from '../store/useGameStore';
import { AtariArcadeScreen } from './AtariArcadeScreen';
import { PhoneContactsScreen } from './PhoneContactsScreen';
import { PHONE_CONTACTS } from '../data/contacts';
import { createArcadeMaterial } from '../shaders/arcade/arcadeMaterial';
import { phoneAudio } from '../utils/phoneAudio';
import { TvStackScreen } from './TvStackScreen';
import { TV_STACK_SLIDES } from '../data/stackSlides';

const EMPTY_TEXTURE = new THREE.Texture();

function isArcadeMonitorMaterialMesh(child) {
  if (!child?.isMesh) return false;
  return (child.material?.name || '').toLowerCase().includes('monitorarcade');
}

function isPhoneScreenMaterialMesh(child) {
  if (!child?.isMesh) return false;
  return (child.material?.name || '').toLowerCase().includes('mobilescreen');
}

function isTvDisplayMaterialMesh(child) {
  if (!child?.isMesh) return false;
  const name = (child.material?.name || '').toLowerCase();
  return name === 'display' || name.includes('display');
}

function isCanvasReady(texture) {
  const data = texture?.source?.data ?? texture?.image;
  if (!data) return false;
  if (typeof data.width === 'number' && typeof data.height === 'number') {
    return data.width > 0 && data.height > 0;
  }
  return true;
}

function remapUV(geometry, rotateQuarterTurns, flipX = false, flipY = false) {
  const uvAttr = geometry.getAttribute('uv');
  if (!uvAttr) return;

  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;

  for (let i = 0; i < uvAttr.count; i++) {
    const u = uvAttr.getX(i);
    const v = uvAttr.getY(i);
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  const spanU = maxU - minU || 1;
  const spanV = maxV - minV || 1;
  const turns = ((rotateQuarterTurns % 4) + 4) % 4;

  for (let i = 0; i < uvAttr.count; i++) {
    let u = (uvAttr.getX(i) - minU) / spanU;
    let v = (uvAttr.getY(i) - minV) / spanV;

    for (let t = 0; t < turns; t++) {
      const nextU = 1 - v;
      const nextV = flipX ? 1 - u : u;
      u = nextU;
      v = nextV;
    }

    if (flipY) v = 1 - v;
    uvAttr.setXY(i, u, v);
  }

  uvAttr.needsUpdate = true;
}

function syncScreenTexture(materials, texture) {
  if (!texture || !isCanvasReady(texture)) return;
  texture.needsUpdate = true;

  for (const mat of materials) {
    if (!mat) continue;
    if (mat.uniforms?.uTexture && mat.uniforms.uTexture.value !== texture) {
      mat.uniforms.uTexture.value = texture;
    }
    if (mat.uniforms?.map && mat.uniforms.map.value !== texture) {
      mat.uniforms.map.value = texture;
    }
    if (mat.uniforms?.tDiffuse && mat.uniforms.tDiffuse.value !== texture) {
      mat.uniforms.tDiffuse.value = texture;
    }
    if ('map' in mat && mat.map !== texture) {
      mat.map = texture;
    }
  }
}

function disposeBundle(bundle) {
  if (!bundle) return;
  for (const geo of bundle.geometries) geo?.dispose?.();
  for (const mat of bundle.materials) mat?.dispose?.();
  bundle.geometries.length = 0;
  bundle.materials.length = 0;
}

// Конфиг экранов. Экран создаётся только когда объект активен.
const SCREEN_CONFIG = {
  minigame: {
    matches: isArcadeMonitorMaterialMesh,
    createScreen: () => new AtariArcadeScreen(),
    prepareGeometry: (geo) =>
      geo.setAttribute(
        'uv',
        new THREE.Float32BufferAttribute([1, 1, 1, 1, 0, 1, 0, 0, 0, 0, 1, 0], 2)
      ),
    ps1Others: true,
    onFrame: (screen, delta) => {
      screen.update(delta);
      screen.texture.needsUpdate = true;
    },
  },
  stack: {
    matches: isTvDisplayMaterialMesh,
    createScreen: () => new TvStackScreen(TV_STACK_SLIDES),
    prepareGeometry: (geo) => remapUV(geo, 1),
    ps1Others: false,
    onFrame: null, // ТВ меняется только по клику
  },
  contacts: {
    matches: isPhoneScreenMaterialMesh,
    createScreen: () => new PhoneContactsScreen(PHONE_CONTACTS),
    prepareGeometry: (geo) => remapUV(geo, 3, true, false),
    ps1Others: false,
    onFrame: (screen, _delta, camera) => {
      screen.update(); // сам перерисовывает только при смене минуты
      phoneAudio.syncListener(camera);
    },
  },
};

export function InteractiveModel({ item, onSelect }) {
  const gl = useThree((state) => state.gl);
  const graphicsQuality = useGameStore((state) => state.settings.graphicsQuality);
  const isPlaying = useGameStore((state) => state.isPlaying);
  const activeInteractable = useGameStore((state) => state.activeInteractable);

  const config = SCREEN_CONFIG[item.id] ?? null;
  const isActive = isPlaying && activeInteractable === item.id;
  const isScreenActive = Boolean(config) && isActive;

  // Экран живёт в state: появляется при активации и исчезает при деактивации
  const [screen, setScreen] = useState(null);

  const { scene } = useGLTF(item.modelPath, true, true, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
    const ktx2Loader = new KTX2Loader();
    ktx2Loader.setTranscoderPath(`${import.meta.env.BASE_URL}basis/`);
    ktx2Loader.detectSupport(gl);
    loader.setKTX2Loader(ktx2Loader);
  });

  // Только подготовка клона и материалов, без создания экранов и побочных эффектов
  const { clonedScene, bundle, screenSlots } = useMemo(() => {
    const nextBundle = { geometries: [], materials: [] };
    const slots = [];
    const screenCfg = SCREEN_CONFIG[item.id] ?? null;

    const clone = scene.clone(true);
    const res =
      graphicsQuality === 'low'
        ? new THREE.Vector2(200.0, 200.0)
        : new THREE.Vector2(340.0, 340.0);

    const trackGeo = (g) => {
      nextBundle.geometries.push(g);
      return g;
    };
    const trackMat = (m) => {
      nextBundle.materials.push(m);
      return m;
    };

    const makePS1 = (mat) => {
      if (mat?.map) {
        mat.map.generateMipmaps = false;
        mat.map.minFilter = THREE.NearestFilter;
        mat.map.magFilter = THREE.NearestFilter;
        mat.map.needsUpdate = true;
      }
      const hasTex = mat?.map ? 1.0 : 0.0;
      const baseColor = mat?.color
        ? new THREE.Color(mat.color.r, mat.color.g, mat.color.b)
        : new THREE.Color(0.8, 0.8, 0.8);

      return trackMat(
        createPS1Material({
          uTexture: mat?.map || EMPTY_TEXTURE,
          uHasTexture: hasTex,
          uColor: baseColor,
          uResolution: res,
        })
      );
    };

    clone.traverse((child) => {
      if (!child.isMesh) return;

      // Меш экрана: своя геометрия, в простое — обычный PS1-материал
      if (screenCfg && screenCfg.matches(child)) {
        const geometry = trackGeo(child.geometry.clone());
        screenCfg.prepareGeometry(geometry);
        child.geometry = geometry;

        const idleMaterial = makePS1(child.material);
        child.material = idleMaterial;
        slots.push({ mesh: child, idleMaterial });
        return;
      }

      if (screenCfg && !screenCfg.ps1Others) return;

      child.material = makePS1(child.material);
    });

    return { clonedScene: clone, bundle: nextBundle, screenSlots: slots };
  }, [scene, graphicsQuality, item.id]);

  // Освобождаем ресурсы клона при смене модели/качества и при размонтировании
  useEffect(() => {
    return () => disposeBundle(bundle);
  }, [bundle]);

  // Создание экрана только для активного объекта
  useEffect(() => {
    if (!isScreenActive) return undefined;

    const instance = config.createScreen();
    setScreen(instance);

    return () => {
      setScreen(null);
      instance.dispose();
    };
  }, [isScreenActive, config]);

  // Подмена материала на экранный, пока экран существует
  useEffect(() => {
    if (!screen || screenSlots.length === 0) return undefined;

    const created = screenSlots.map((slot) => {
      const mat = createArcadeMaterial(screen.texture);
      syncScreenTexture([mat], screen.texture);
      slot.mesh.material = mat;
      return mat;
    });

    return () => {
      for (const slot of screenSlots) {
        slot.mesh.material = slot.idleMaterial;
      }
      created.forEach((m) => m.dispose());
    };
  }, [screen, screenSlots]);

  // Звук включения телефона
  useEffect(() => {
    if (item.id === 'contacts' && isActive) {
      phoneAudio.playWakeTone(item.position ?? [0, 0, 0]);
    }
  }, [item.id, isActive, item.position]);

  // Клавиши для аркады
  useEffect(() => {
    if (item.id !== 'minigame' || !screen) return undefined;

    const onUp = () => screen.moveUp();
    const onDown = () => screen.moveDown();
    const onFire = () => screen.triggerAction();
    const onDirection = (e) => {
      const { direction, pressed } = e.detail || {};
      screen.setDirection(direction, pressed);
    };

    window.addEventListener('arcade:up', onUp);
    window.addEventListener('arcade:down', onDown);
    window.addEventListener('arcade:fire', onFire);
    window.addEventListener('arcade:direction', onDirection);

    return () => {
      window.removeEventListener('arcade:up', onUp);
      window.removeEventListener('arcade:down', onDown);
      window.removeEventListener('arcade:fire', onFire);
      window.removeEventListener('arcade:direction', onDirection);
      screen.releaseDirections?.();
    };
  }, [item.id, screen]);

  // Кадровый цикл: выходит сразу, если экран не активен
  useFrame(({ camera }, delta) => {
    if (!screen || !config?.onFrame) return;
    config.onFrame(screen, delta, camera);
  });

  return (
    <group
      name={`interactable_${item.id}`}
      position={item.position}
      rotation={item.rotation}
      scale={item.scale}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'auto';
      }}
      onClick={(e) => {
        e.stopPropagation();

        if (screen && isActive) {
          if (item.id === 'contacts') {
            screen.next();
            phoneAudio.playKeyClick(item.position, screen.index ?? 0);
            return;
          }
          if (item.id === 'stack') {
            screen.next();
            return;
          }
        }

        onSelect(item);
      }}
    >
      <primitive object={clonedScene} />
    </group>
  );
}