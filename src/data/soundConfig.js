export const PLAYER_ENABLED = false;
const BASE = import.meta.env.BASE_URL || '/';
export const SOUNDS = {
  yardAmbience: {
    src: encodeURI(`${BASE}sfx/yard_ambience.mp3`),
    volume: 0.6, // фон улицы/двора
  },
  fireCrackle: {
    src: encodeURI(`${BASE}sfx/fire_crackle.mp3`),
    volume: 0.15, // треск/скрип костра
  },
//   voiceMumble: {
//     src: encodeURI('public/sfx/voice_mumble.mp3'),
//     volume: 0.65, // бормотание голоса при наборе текста
//   },
  uiClick: {
    src: encodeURI(`${BASE}sfx/ui_click.mp3`),
    volume: 1.0, // клики кнопок/веток
  },
//   tvHum: {
//     src: encodeURI('public/sfx/tv_hum.mp3'),
//     volume: 0.5, // телевизор (02)
//   },
//   phoneTone: {
//     src: encodeURI('publicsfx/phone_tone.mp3'),
//     volume: 0.5, // телефон (04)
//   },
//   arcadeBlip: {
//     src: encodeURI('public/sfx/arcade_blip.mp3'),
//     volume: 0.5, // автомат (05)
//   },
};