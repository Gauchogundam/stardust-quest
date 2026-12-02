// YouTube player controlled through the YouTube IFrame API, so the app can stop the music
// when the timer ends. (Spotify embeds have no outside control, so they use a plain iframe.)
import { useEffect, useRef, useState } from 'react';

interface YTPlayer {
  stopVideo(): void;
  destroy(): void;
}
interface YTNamespace {
  Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer;
}
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;
function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromise) {
    apiPromise = new Promise((resolve, reject) => {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        previous?.();
        resolve(window.YT!);
      };
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        apiPromise = null;
        reject(new Error('YouTube API failed to load'));
      };
      document.head.appendChild(script);
    });
  }
  return apiPromise;
}

export function YouTubePlayer({ videoId, playlistId, stop, fallbackSrc, errorText }: { videoId?: string; playlistId?: string; stop: boolean; fallbackSrc: string; errorText: string }) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const ready = useRef(false);
  const stopRef = useRef(stop);
  const [failed, setFailed] = useState(false); // API could not load: plain iframe, no auto-stop
  const [errorCode, setErrorCode] = useState<number | null>(null);

  const doStop = () => {
    if (!player.current || !ready.current) return;
    try {
      player.current.stopVideo();
    } catch {
      /* player already gone */
    }
    const h = host.current;
    if (h) h.dataset.stops = String(Number(h.dataset.stops ?? '0') + 1);
  };

  useEffect(() => {
    stopRef.current = stop;
    if (stop) doStop();
  }, [stop]);

  useEffect(() => {
    let cancelled = false;
    const h = host.current;
    if (!h) return;
    h.dataset.stops = '0';
    h.dataset.state = 'loading';
    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !host.current) return;
        const el = document.createElement('div');
        host.current.appendChild(el);
        const vars: Record<string, unknown> = { playsinline: 1, rel: 0 };
        if (playlistId) {
          vars.list = playlistId;
          if (!videoId) vars.listType = 'playlist';
        }
        player.current = new YT.Player(el, {
          host: 'https://www.youtube-nocookie.com',
          width: '100%',
          height: '200',
          videoId,
          playerVars: vars,
          events: {
            onReady: () => {
              ready.current = true;
              if (host.current) host.current.dataset.state = 'ready';
              if (stopRef.current) doStop();
            },
            onError: (e: { data: number }) => {
              if (host.current) host.current.dataset.state = `error-${e.data}`;
              setErrorCode(e.data);
            },
          },
        });
      })
      .catch(() => !cancelled && setFailed(true));
    setErrorCode(null);
    return () => {
      cancelled = true;
      ready.current = false;
      try {
        player.current?.destroy();
      } catch {
        /* ignore */
      }
      player.current = null;
      if (h) h.innerHTML = '';
    };
  }, [videoId, playlistId]);

  if (failed) {
    return <iframe className="embed youtube" title="Music player" src={fallbackSrc} height={200} allow="encrypted-media; picture-in-picture" loading="lazy" />;
  }
  return (
    <>
      <div ref={host} className="embed youtube yt-host" />
      {errorCode !== null && <p className="warn small">{errorText} (code {errorCode})</p>}
    </>
  );
}
