// MAGIC / FANTASY skin (the only skin in v1).
// Everything the player reads or sees for this theme lives in this folder.
// Text marked PLACEHOLDER / TBD is a stand-in for Katja's own writing; spec wording is kept as written.
import type { Skin } from '../types';
import { labels } from './labels';
import { steps, rewards, tools } from './copy';
import { Chest, Envelope, Jar, Wand } from './visuals';

const skin: Skin = {
  id: 'magic',
  name: 'Magic / fantasy',
  theme: {
    '--bg': '#1b1038',
    '--bg-image':
      'radial-gradient(circle at 20% 0%, #3b1f6e 0%, transparent 55%), radial-gradient(circle at 90% 30%, #2a2a7a 0%, transparent 45%), linear-gradient(#1b1038, #120a27)',
    '--card': 'rgba(255,255,255,0.08)',
    '--card-strong': 'rgba(255,255,255,0.14)',
    '--ink': '#fdf6ff',
    '--muted': '#bfb2dd',
    '--accent': '#ffd36e',
    '--accent-ink': '#2b1a05',
    '--accent2': '#c58bff',
    '--stardust': '#ffd36e',
    '--wand': '#7ee7ff',
    '--joule': '#ff9ad5',
    '--good': '#7dffb2',
    '--danger': '#ff8a8a',
    '--font-body': "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif",
    '--font-display': "'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif",
  },
  icons: {
    today: '🌙',
    toolbox: '🧰',
    jar: '🫙',
    me: '🧙',
    stardust: '✨',
    joule: '⚡',
    wand: '🪄',
    star: '⭐',
    level: '🏅',
    pin: '📌',
    starTool: '⭐',
    locked: '🔒',
    info: 'i',
  },
  labels,
  steps,
  rewards,
  tools,
  visuals: { Envelope, Chest, Jar, Wand },
};

export default skin;
