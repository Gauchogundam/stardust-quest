// Story tab: the path taken, every unlocked line in order with the day it was unlocked, forks, and bonus lines.
// Locked lines are only counted, never shown. A skipped fork only says another path existed (no labels).
import { useState } from 'react';
import { startStoryOver, storyLog } from '../core';
import { ChoiceButtons } from './Choice';
import { SampleTag } from './common';
import { useGame } from './store';

export function formatUnlockDate(date: string, earlier: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return earlier;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function StoryLog() {
  const { state: s, skin, apply } = useGame();
  const L = skin.labels;
  const log = storyLog(s);
  const [newStoryNote, setNewStoryNote] = useState(false);
  return (
    <div className="screen story-screen">
      <header className="top">
        <h1>{skin.icons.story} {L.storyTitle}</h1>
        <p className="muted small">{L.storyIntro}</p>
      </header>
      {log.scenes.length === 0 && (
        <section className="card"><p className="muted small">{L.storyEmpty}</p></section>
      )}
      {log.scenes.map((g, gi) => {
        const prev = log.scenes[gi - 1];
        const showTitle = !prev || prev.scene.title !== g.scene.title;
        return (
          <section key={`${g.nodeId}-${gi}`} className="card story-scene" data-scene={g.nodeId}>
            {showTitle && <h2>{g.scene.title} {g.scene.sample && <SampleTag />}</h2>}
            {showTitle && g.character && <p className="muted small">{g.character.name}</p>}
            {!showTitle && g.scene.sample && <p className="small"><SampleTag /></p>}
            <ol className="story-lines">
              {g.lines.map((l) => (
                <li key={l.index} data-line={l.index}>
                  <span className="grow story-text">{l.text}</span>
                  <span className="muted small story-date">{formatUnlockDate(l.date, L.storyEarlier)}</span>
                </li>
              ))}
              {g.bonus && (
                <li className="story-bonus" data-bonus={g.nodeId}>
                  <span className="grow story-text">{g.bonus.text}</span>
                  <span className="muted small story-date">Bonus · {formatUnlockDate(g.bonus.date, L.storyEarlier)}</span>
                </li>
              )}
            </ol>
            {g.lockedInScene > 0 && <p className="scene-locked small">{L.storyLockedInScene(g.lockedInScene)}</p>}
            {g.chose && <p className="small story-chose">You chose: <strong>{g.chose}</strong></p>}
            {g.otherPath && <p className="muted small story-fork" data-fork={g.nodeId}>Another path existed.</p>}
          </section>
        );
      })}

      {log.choiceDue && (
        <section className="card story-choice-card" data-choice-card>
          <h2>What happens next?</h2>
          {log.choiceToday ? (
            <>
              <p className="small muted">Pick one. You get a few seconds to undo a mistap, then it's locked.</p>
              <ChoiceButtons />
            </>
          ) : (
            <p className="small muted">You already made today's choice. The next one opens tomorrow.</p>
          )}
        </section>
      )}

      {!log.choiceDue && !log.finished && log.unlocked > 0 && (
        <section className="card"><p className="scene-locked small">🔒 More story ahead. Your choices decide what comes next.</p></section>
      )}
      {log.unlocked === 0 && log.locked > 0 && (
        <section className="card"><p className="scene-locked small">{L.storyLockedTotal(log.locked)}</p></section>
      )}

      {log.finished && (
        <section className="card story-ending" data-ending={log.ending}>
          <h2>You reached ending {log.ending}</h2>
          <p className="small muted">What would you like to do?</p>
          <div className="choice-buttons">
            <button type="button" className="btn choice-btn" onClick={() => apply((x) => startStoryOver(x))}>Start over and choose differently</button>
            <button type="button" className="btn choice-btn secondary" aria-disabled="true" onClick={() => setNewStoryNote(true)}>Begin a new story</button>
          </div>
          {newStoryNote && <p className="small" role="status">A new story is coming soon. For now you can start this one over.</p>}
        </section>
      )}

      {log.endings.length > 0 && (
        <section className="card"><p className="muted small">Endings reached before: {log.endings.map((e) => `${e.ending} (${formatUnlockDate(e.on, L.storyEarlier)})`).join(', ')}</p></section>
      )}
    </div>
  );
}
