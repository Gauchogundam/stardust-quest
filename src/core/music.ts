// Turns a pasted YouTube / Spotify link into an embeddable player URL.

export type MusicEmbed =
  | { kind: 'youtube'; src: string }
  | { kind: 'spotify'; src: string }
  | { kind: 'invalid'; reason: string };

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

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

  if (host === 'youtu.be') {
    const id = url.pathname.slice(1).split('/')[0];
    if (YT_ID.test(id)) return { kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${id}` };
  }
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const list = url.searchParams.get('list');
    const v = url.searchParams.get('v');
    if (url.pathname === '/playlist' && list) {
      return { kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(list)}` };
    }
    if (v && YT_ID.test(v)) {
      const extra = list ? `?list=${encodeURIComponent(list)}` : '';
      return { kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${v}${extra}` };
    }
    const m = url.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})/);
    if (m) return { kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${m[1]}` };
  }
  if (host === 'open.spotify.com') {
    const m = url.pathname.match(/^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]+)/);
    if (m) return { kind: 'spotify', src: `https://open.spotify.com/embed/${m[1]}/${m[2]}` };
  }
  return { kind: 'invalid', reason: 'not a YouTube or Spotify link' };
}
