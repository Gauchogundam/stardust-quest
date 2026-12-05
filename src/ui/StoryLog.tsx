// Story tab: every unlocked line in order, grouped by scene, with the day it was unlocked.
// Locked lines are only counted, never shown (no spoilers, no scene names ahead).
import { storyLog } from '../core';
import { SampleTag } from './common';
import { useGame } from './store';

export function formatUnlockDate(date: string, earlier: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return earlier;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function StoryLog() {
  const { state: s, skin } = useGame();
  const L = skin.labels;
  const log = storyLog(s);
  return (
    <div className="screen story-screen">
      <header className="top">
        <h1>{skin.icons.story} {L.storyTitle}</h1>
        <p className="muted small">{L.storyIntro}</p>
      </header>
      {log.scenes.length === 0 && (
        <section className="card"><p className="muted small">{L.storyEmpty}</p></section>
      )}
      {log.scenes.map((g) => (
        <section key={g.scene.id} className="card story-scene" data-scene={g.scene.id}>
          <h2>{g.scene.title} {g.scene.sample && <SampleTag />}</h2>
          {g.character && <p className="muted small">{g.character.name}</p>}
          <ol className="story-lines">
            {g.lines.map((l) => (
              <li key={l.index} data-line={l.index}>
                <span className="grow story-text">{l.text}</span>
                <span className="muted small story-date">{formatUnlockDate(l.date, L.storyEarlier)}</span>
              </li>
            ))}
          </ol>
          {g.lockedInScene > 0 && <p className="scene-locked small">{L.storyLockedInScene(g.lockedInScene)}</p>}
        </section>
      ))}
      {log.lockedLater > 0 && (
        <section className="card"><p className="scene-locked small" data-locked-later={log.lockedLater}>{log.scenes.length ? L.storyLockedLater(log.lockedLater) : L.storyLockedTotal(log.lockedLater)}</p></section>
      )}
      {log.ranOut && log.unlocked > 0 && (
        <section className="card"><p className="muted small">{L.storyMoreComing}</p></section>
      )}
    </div>
  );
}
