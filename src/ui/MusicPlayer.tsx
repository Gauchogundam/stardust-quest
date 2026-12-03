// Plays the chosen bundled track. Unmounting (leaving the step) or passing `track = null` stops it.
import { useEffect, useRef } from 'react';
import type { MusicTrack } from '../core';

const url = (file: string) => `${import.meta.env.BASE_URL}music/${file}`;

export function TrackPlayer({ track, onEnded }: { track: MusicTrack | null; onEnded: () => void }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const a = ref.current;
    if (!a) return;
    if (track) {
      a.src = url(track.file);
      a.loop = true;
      void a.play().catch(onEnded);
    } else {
      a.pause();
      a.removeAttribute('src');
      a.load();
    }
    return () => {
      a.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track?.id]);
  return <audio ref={ref} preload="none" data-playing={track ? track.id : ''} />;
}
