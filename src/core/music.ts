// Momentum music: a short pick list of royalty-free, human-made placeholder tracks bundled with the app
// (files live in public/music). Credits are shown in the app and listed in CREDITS.md.

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  /** file name inside public/music */
  file: string;
  seconds: number;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
}

const CC_BY = 'Creative Commons Attribution 4.0 (CC BY 4.0)';
const CC_BY_URL = 'https://creativecommons.org/licenses/by/4.0/';
const inc = (file: string) => `https://incompetech.com/music/royalty-free/mp3-royaltyfree/${encodeURIComponent(file)}`;

const t = (id: string, title: string, seconds: number): MusicTrack => ({
  id,
  title,
  artist: 'Kevin MacLeod (incompetech.com)',
  file: `${id}.mp3`,
  seconds,
  license: CC_BY,
  licenseUrl: CC_BY_URL,
  sourceUrl: inc(`${title}.mp3`),
});

export const MUSIC_TRACKS: MusicTrack[] = [
  t('carefree', 'Carefree', 205),
  t('happy-bee', 'Happy Bee', 180), // trimmed to 3:00 with a fade-out to keep the app small
  t('fluffing-a-duck', 'Fluffing a Duck', 67),
  t('wallpaper', 'Wallpaper', 220),
  t('jaunty-gumption', 'Jaunty Gumption', 118),
  t('life-of-riley', 'Life of Riley', 235),
  t('funkorama', 'Funkorama', 201),
  t('beachfront-celebration', 'Beachfront Celebration', 187),
];

export const trackById = (id: string) => MUSIC_TRACKS.find((x) => x.id === id);

/** The credit line shown in the app, as the license asks. */
export const creditLine = (x: MusicTrack) => `"${x.title}" by ${x.artist}. Licensed under ${x.license}.`;
