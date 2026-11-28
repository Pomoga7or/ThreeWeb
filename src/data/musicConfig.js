export const PLAYER_ENABLED = true;

// Общая громкость для всех треков (0..1), умножается на masterVolume
export const MUSIC_VOLUME = 0.02;

const BASE = import.meta.env.BASE_URL || '/';

export const MUSIC_PLAYLIST = [
  {
    id: 'memphis_1',
    title: 'Death666 — Memphis Rap',
    src: encodeURI(`${BASE}music/Death666 — Memphis Rap (www.lightaudio.ru).mp3`),
  },
  {
    id: 'memphis_2',
    title: '9MM - Memphis Cult',
    src: encodeURI(`${BASE}music/9MM - Memphis Cult.mp3`),
  },
  {
    id: 'memphis_3',
    title: 'ksevon4ik — Черный пистолет x memphis cult',
    src: encodeURI(`${BASE}music/ksevon4ik — Черный пистолет x memphis cult (www.lightaudio.ru).m4a`),
  },
  {
    id: 'memphis_4',
    title: "Squrlxxx, DJ GriboK — Memphis Rap 90's",
    src: encodeURI(`${BASE}music/Squrlxxx, DJ GriboK — Memphis Rap 90s (www.lightaudio.ru).m4a`),
  },
];