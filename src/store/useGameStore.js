import { create } from 'zustand';

export const DEFAULT_SOUND_VOLUMES = Object.freeze({
  yardAmbience: 0.85,
  fireCrackle: 0.9,
  voiceMumble: 1.25,
  uiClick: 0.85,
  tvHum: 1.0,
  phoneTone: 1.0,
  arcadeBlip: 1.0,
});

const clampVolume = (value) => Math.min(2, Math.max(0, Number(value) || 0));

export const useGameStore = create((set) => ({
  isSceneLoaded: false,
  setIsSceneLoaded: (loaded) =>
    set((state) => {
      const next = Boolean(loaded);
      return state.isSceneLoaded === next ? state : { isSceneLoaded: next };
    }),

  isPlaying: false,
  setIsPlaying: (playing) =>
    set((state) => {
      const next = Boolean(playing);
      return state.isPlaying === next ? state : { isPlaying: next };
    }),

  characterAnimation: 'idle',
  setCharacterAnimation: (anim) =>
    set((state) =>
      state.characterAnimation === anim ? state : { characterAnimation: anim }
    ),

  activeInteractable: null,
  setActiveInteractable: (id) =>
    set((state) => {
      const prevId = state.activeInteractable;
      if (prevId === id) return state;

      const nextVisited =
        id && !state.visitedLocations.includes(id)
          ? [...state.visitedLocations, id]
          : state.visitedLocations;

      const nextLastVisited =
        id === 'about' && prevId && prevId !== 'about'
          ? prevId
          : state.lastVisitedLocation;

      return {
        activeInteractable: id,
        visitedLocations: nextVisited,
        lastVisitedLocation: nextLastVisited,
      };
    }),

  seenDialogueNodes: [],
  markDialogueNodeSeen: (nodeId) =>
    set((state) =>
      state.seenDialogueNodes.includes(nodeId)
        ? state
        : { seenDialogueNodes: [...state.seenDialogueNodes, nodeId] }
    ),

  visitedLocations: [],
  lastVisitedLocation: null,
  clearLastVisitedLocation: () =>
    set((state) =>
      state.lastVisitedLocation === null ? state : { lastVisitedLocation: null }
    ),

  cameraTarget: 'Character',
  setCameraTarget: (target) =>
    set((state) =>
      state.cameraTarget === target ? state : { cameraTarget: target }
    ),

  debugOrbit: false,
  setDebugOrbit: (enabled) =>
    set((state) => {
      const next = Boolean(enabled);
      return state.debugOrbit === next ? state : { debugOrbit: next };
    }),

  settings: {
    language: 'ru',
    graphicsQuality: 'high',
    masterVolume: 1.0,
    musicMuted: false,
    crtEnabled: true,
    soundVolumes: { ...DEFAULT_SOUND_VOLUMES },
  },

  updateSettings: (newSettings) =>
    set((state) => {
      if (!newSettings || typeof newSettings !== 'object') return state;

      const nextSoundVolumes = newSettings.soundVolumes
        ? { ...state.settings.soundVolumes, ...newSettings.soundVolumes }
        : state.settings.soundVolumes;

      return {
        settings: {
          ...state.settings,
          ...newSettings,
          soundVolumes: nextSoundVolumes,
        },
      };
    }),

  updateSoundVolume: (soundKey, value) =>
    set((state) => {
      const clamped = clampVolume(value);
      if (state.settings.soundVolumes[soundKey] === clamped) return state;

      return {
        settings: {
          ...state.settings,
          soundVolumes: {
            ...state.settings.soundVolumes,
            [soundKey]: clamped,
          },
        },
      };
    }),
}));