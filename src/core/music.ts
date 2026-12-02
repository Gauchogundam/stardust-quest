// Turns a pasted YouTube / Spotify link into something the app can embed.
// YouTube is the main option (the app can stop it when the timer ends, via the IFrame API).
// Spotify is a second option; its embed cannot be controlled from outside.

export type MusicEmbed =
  | { kind: 'youtube'; videoId?: string; playlistId?: string; src: string }
  | { kind: 'spotify'; src: string }
  | { kind: 'invalid'; reason: string };

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const YT_LIST = /^[A-Za-z0-9_-]{10,60}$/;
const NOCOOKIE = 'https://www.youtube-nocookie.com/embed';

function yt(videoId?: string, playlistId?: string): MusicEmbed {
  const src = videoId
    ? `${NOCOOKIE}/${videoId}${playlistId ? `?list=${encodeURIComponent(playlistId)}` : ''}`
    : `${NOCOOKIE}/videoseries?list=${encodeURIComponent(playlistId!)}`;
  return { kind: 'youtube', videoId, playlistId, src };
}

export function parseMusicLink(input: string): MusicEmbed {
  const raw = input.trim();
  if (!raw) return { kind: 'invalid', reason: 'empty' };
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return { kind: 'invalid', reason: 'not a link' };
  }
  const host = url.hostname.replace(/^www\.|^m\.|^music\./, '');
  const list = url.searchParams.get('list');
  const playlistId = list && YT_LIST.test(list) ? list : undefined;

  if (host === 'youtu.be') {
    const id = url.pathname.slice(1).split('/')[0];
    if (YT_ID.test(id)) return yt(id, playlistId);
  }
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const v = url.searchParams.get('v');
    if (url.pathname === '/playlist' && playlistId) return yt(undefined, playlistId);
    if (v && YT_ID.test(v)) return yt(v, playlistId);
    const m = url.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})/);
    if (m) return yt(m[1], playlistId);
  }
  if (host === 'open.spotify.com') {
    const m = url.pathname.match(/^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]+)/);
    if (m) return { kind: 'spotify', src: `https://open.spotify.com/embed/${m[1]}/${m[2]}` };
  }
  return { kind: 'invalid', reason: 'not a YouTube or Spotify link' };
}
