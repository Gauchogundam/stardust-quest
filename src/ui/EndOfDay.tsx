import { useEffect, useState } from 'react';
import { CHEST_REWARDS, STEP_IDS, dayJoules, endDay, joulesForLevel, CHARACTERS, STORY, eveningRecap, letterById, openChest, openEnvelope, pieceById, stepsDone, type Chest, type Envelope } from '../core';
import { Backdrop, Gauge, SampleTag } from './common';
import { NightSky } from './NightSky';
import { useGame } from './store';
import { useNav } from './nav';

export function EndOfDay({ onClose }: { onClose: () => void }) {
  const { state: s, skin, apply } = useGame();
  const { nav, push } = useNav();
  const L = skin.labels;

  const pickInitial = (): string | null => {
    const first = s.envelopes.find((e) => !e.opened);
    if (first) return first.id;
    const withChest = [...s.envelopes].reverse().find((e) => e.opened && e.result?.chestIds.some((id) => s.chests.find((c) => c.id === id && !c.opened)));
    if (withChest) return withChest.id;
    return s.day.ended ? (s.envelopes[s.envelopes.length - 1]?.id ?? null) : null;
  };
  const [focusId, setFocusId] = useState<string | null>(pickInitial);

  // After "End my day" is confirmed, jump to the new envelope.
  useEffect(() => {
    if (focusId === null && s.day.ended) setFocusId(s.envelopes[s.envelopes.length - 1]?.id ?? null);
  }, [focusId, s.day.ended, s.envelopes]);

  const env = s.envelopes.find((e) => e.id === focusId);

  if (nav.eodNight) {
    return <NightSky onContinue={onClose} onBack={onClose} />;
  }

  const next = () => {
    const more = s.envelopes.find((e) => !e.opened && e.id !== focusId);
    if (more) setFocusId(more.id);
    else if (!s.day.ended) setFocusId(null);
    else onClose();
  };

  return (
    <div className="sheet eod" role="dialog" aria-label={L.eodTitle}>
      <Backdrop />
      <div className="sheet-head">
        <button className="back" onClick={onClose} aria-label={L.close}>‹ {L.close}</button>
        <h2 className="grow">{L.eodTitle}</h2>
      </div>
      <div className="sheet-body">
        {!env ? (
          <Confirm onKeepGoing={onClose} onEnd={() => { apply(endDay); push({ eodNight: true }); }} />
        ) : (
          <EnvelopeView env={env} onNext={next} />
        )}
      </div>
    </div>
  );
}

function Confirm({ onKeepGoing, onEnd }: { onKeepGoing: () => void; onEnd: () => void }) {
  const { state: s, skin } = useGame();
  const L = skin.labels;
  const j = dayJoules(s);
  const Envelope = skin.visuals.Envelope;
  return (
    <div className="card center">
      <Envelope open={false} />
      <p>{L.eodConfirmIntro(stepsDone(s), STEP_IDS.length)}</p>
      <p className="muted">{skin.icons.joule} {L.eodConfirmJoules(j.base, j.multiplier, j.total)}</p>
      <button className="btn primary big" onClick={onEnd}>🌙 {L.eodEnd}</button>
      <button className="btn" onClick={onKeepGoing}>{L.eodKeepGoing}</button>
    </div>
  );
}

function EnvelopeView({ env, onNext }: { env: Envelope; onNext: () => void }) {
  const { state: s, skin, apply } = useGame();
  const L = skin.labels;
  const EnvelopeArt = skin.visuals.Envelope;
  const chests = (env.result?.chestIds ?? []).map((id) => s.chests.find((c) => c.id === id)).filter((c): c is Chest => !!c);
  const firstClosed = chests.findIndex((c) => !c.opened);
  const finished = env.opened && firstClosed === -1;

  return (
    <>
      <div className="card center">
        <button
          className={`visual-btn ${env.opened ? '' : 'wiggle'}`}
          aria-label={env.opened ? 'Opened envelope' : L.eodTapEnvelope}
          disabled={env.opened}
          onClick={() => apply((x) => openEnvelope(x, env.id))}
        >
          <EnvelopeArt open={env.opened} />
        </button>
        {!env.opened && <p className="hint">{L.eodTapEnvelope}</p>}
        {env.opened && (
          <div className="reveal">
            <p className="joule-line">{skin.icons.joule} {L.eodJoulesCollected(env.joules)}</p>
            {env.joules === 0 ? <p className="muted">{L.eodEmptyDay}</p> : env.multiplier > 1 && <p className="muted">{env.base} × {env.multiplier} · {L.eodMultiplier(env.multiplier)}</p>}
          </div>
        )}
      </div>

      {env.opened && <StoryLine env={env} />}
      {env.opened && env.result?.letterId && <LetterCard letterId={env.result.letterId} />}

      {env.opened && env.result && <LevelProgress result={env.result} />}

      {chests.map((c, i) => (i <= firstClosed || firstClosed === -1 ? <ChestView key={c.id} chest={c} /> : null))}

      {finished && (
        <button className="btn primary big" onClick={onNext}>
          {s.envelopes.some((e) => !e.opened && e.id !== env.id) ? L.eodNext : L.eodDone}
        </button>
      )}
    </>
  );
}

type Result = NonNullable<Envelope['result']>;

function LevelProgress({ result }: { result: Result }) {
  const { skin } = useGame();
  const L = skin.labels;
  const needBefore = joulesForLevel(result.levelBefore);
  const needAfter = joulesForLevel(result.levelAfter);
  const levelUp = result.levelAfter > result.levelBefore;
  const [view, setView] = useState({ level: result.levelBefore, f: result.joulesBefore / needBefore, instant: true });

  useEffect(() => {
    const timers: number[] = [];
    timers.push(window.setTimeout(() => {
      if (levelUp) setView({ level: result.levelBefore, f: 1, instant: false });
      else setView({ level: result.levelAfter, f: result.joulesAfter / needAfter, instant: false });
    }, 400));
    if (levelUp) {
      timers.push(window.setTimeout(() => setView({ level: result.levelAfter, f: 0, instant: true }), 1700));
      timers.push(window.setTimeout(() => setView({ level: result.levelAfter, f: result.joulesAfter / needAfter, instant: false }), 1800));
    }
    return () => timers.forEach(clearTimeout);
  }, [levelUp, needAfter, result.joulesAfter, result.levelAfter, result.levelBefore]);

  return (
    <div className="card center">
      <h2>{skin.icons.level} {L.levelName}</h2>
      <Gauge fraction={view.f} level={view.level} instant={view.instant} caption={L.eodGauge(result.joulesAfter, needAfter)} />
    </div>
  );
}

function ChestView({ chest }: { chest: Chest }) {
  const { skin, apply } = useGame();
  const L = skin.labels;
  const ChestArt = skin.visuals.Chest;
  const reward = skin.rewards[chest.rewardType];
  const content = CHEST_REWARDS[chest.rewardType];
  const piece = chest.pieceId ? pieceById(chest.pieceId) : undefined;
  return (
    <div className="card center chest-card">
      <h2>{L.eodLevelUp(chest.level)}</h2>
      <button
        className={`visual-btn ${chest.opened ? '' : 'wiggle'}`}
        aria-label={chest.opened ? 'Opened chest' : L.eodTapChest}
        disabled={chest.opened}
        onClick={() => apply((x) => openChest(x, chest.id))}
      >
        <ChestArt open={chest.opened} />
      </button>
      {!chest.opened && <p className="hint">{L.eodTapChest}</p>}
      {chest.opened && (
        <div className="reveal reward">
          <p className="reward-banner">✨ {L.eodRewardUnlocked}</p>
          <p className="reward-title">{reward.icon} {content.title} {content.sample && <SampleTag />}</p>
          <p className="small">{content.text}</p>
          {chest.unlockedToolId && <p className="good small">{L.eodToolUnlocked(skin.tools[chest.unlockedToolId].name)}</p>}
          {piece && (
            <div className="piece-found">
              <span className="swatch big" style={{ background: piece.color }} aria-hidden>{piece.emoji}</span>
              <span className="grow">
                <strong>New wardrobe piece: {piece.name}</strong> {piece.sample && <SampleTag />}
                <span className="small muted block">{piece.bonus ? `Bonus: +${piece.bonus.joules} joules on ${skin.steps[piece.bonus.step].name} when you wear it.` : 'Looks only, just for style.'} It is in your wardrobe now.</span>
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const KIND_LABEL = { note: 'A note', portal: 'Portal page', sidequest: 'Side quest card' } as const;

function LetterCard({ letterId }: { letterId: string }) {
  const l = letterById(letterId);
  if (!l) return null;
  return (
    <div className={`card letter ${l.kind}`}>
      <p className="letter-kind small">{l.kind === 'sidequest' ? '🗺️' : l.kind === 'portal' ? '🚪' : '✉️'} {KIND_LABEL[l.kind]} {l.sample && <SampleTag />}</p>
      <h2>{l.title}</h2>
      <p className="letter-text">{l.text}</p>
      {l.from && <p className="letter-from small">from {l.from}</p>}
    </div>
  );
}

/** Evening letter: a recap of the lines unlocked today, and a teaser that the story continues — without revealing or skipping the next line. */
function StoryLine({ env }: { env: Envelope }) {
  const { state: gs } = useGame();
  if (typeof env.storyFrom === 'number' && typeof env.storyTo === 'number') {
    // A letter from an earlier read-through (before starting over) has no lines on this path.
    const sameRun = (env.storyRun ?? 0) === (gs.story.run ?? 0);
    const recap = sameRun ? eveningRecap(env.storyFrom, env.storyTo, gs) : eveningRecap(0, 0, gs);
    const last = recap.beats[recap.beats.length - 1];
    const c = last ? CHARACTERS[last.scene.character] : CHARACTERS[STORY[0]?.character];
    const sample = recap.beats.some((b) => b.scene.sample) || STORY.some((sc) => sc.sample);
    return (
      <div className="card letter story-line">
        <p className="letter-kind small">📖 Today in the story {sample && <SampleTag />}</p>
        {recap.empty && <p className="letter-text">No new story line today. The story is waiting where you left it.</p>}
        {recap.beats.map((b) => (
          <p key={b.index} className="letter-text">{b.firstOfScene && b.scene.title ? <><strong>{b.scene.title}.</strong> </> : null}{b.text}</p>
        ))}
        {recap.more && <p className="letter-text muted">The story picks up here tomorrow.</p>}
        {recap.ended && !recap.empty && <p className="letter-text muted">You reached an ending. The Story tab has what comes next.</p>}
        {c && <p className="letter-from small">after today's visit from {c.name}</p>}
      </div>
    );
  }
  // Older envelopes only stored a scene id and used its evening line (already delivered).
  const scene = env.sceneId ? STORY.find((x) => x.id === env.sceneId) : undefined;
  if (!scene) return null;
  const c = CHARACTERS[scene.character];
  return (
    <div className="card letter story-line">
      <p className="letter-kind small">📖 Tonight's story line {scene.sample && <SampleTag />}</p>
      <p className="letter-text">{scene.eveningLine}</p>
      {c && <p className="letter-from small">after today's visit from {c.name}</p>}
    </div>
  );
}
