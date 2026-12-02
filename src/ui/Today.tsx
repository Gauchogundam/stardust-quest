import {
  STARDUST_MAX, STEP_IDS, TOOL_COST, canCompleteTool, completeTool, dayMultiplier, stepCost, stepTarget, stepsDone,
  unopenedChests, unopenedEnvelopes, type StepId,
} from '../core';
import { Meter, round } from './common';
import { useGame } from './store';

export function Today({ openStep, openEnd }: { openStep: (id: StepId) => void; openEnd: () => void }) {
  const { state: s, skin, apply } = useGame();
  const L = skin.labels;
  const done = stepsDone(s);
  const mult = dayMultiplier(s);
  const mom = s.day.steps.momentum;
  const pinned = Object.entries(s.tools).filter(([, t]) => t.unlocked && t.pinned);
  const waiting = unopenedEnvelopes(s).length + unopenedChests(s).length;

  return (
    <div className="screen">
      <header className="top">
        <h1>{L.todayTitle}</h1>
        <p className="muted">{L.todayProgress(done, STEP_IDS.length)}</p>
      </header>

      <section className="card status">
        <Meter
          value={s.day.stardust}
          max={STARDUST_MAX}
          color="var(--stardust)"
          label={`${skin.icons.stardust} ${L.energyLabel}`}
          right={`${round(s.day.stardust)} / ${STARDUST_MAX}`}
        />
        <Meter
          value={mom.progress}
          max={stepTarget(s, 'momentum')}
          color="var(--wand)"
          label={`${skin.icons.wand} ${L.wandLabel}`}
          right={mom.status === 'done' ? '100%' : `${round((mom.progress / stepTarget(s, 'momentum')) * 100)}%`}
        />
        <div className={`mult ${mult > 1 ? 'on' : ''}`}>{mult > 1 ? `${skin.icons.joule} ${L.multiplierOn}` : L.multiplierOff}</div>
      </section>

      <ol className="path">
        {STEP_IDS.map((id, i) => {
          const st = s.day.steps[id];
          const copy = skin.steps[id];
          const cost = stepCost(id);
          return (
            <li key={id} className={`path-item ${st.status}`}>
              <div className="node" aria-hidden>{st.status === 'done' ? '✓' : i + 1}</div>
              <button className="card step-card" onClick={() => openStep(id)}>
                <span className="step-icon" aria-hidden>{copy.icon}</span>
                <span className="step-text">
                  <span className="step-name">{copy.name}</span>
                  <span className="step-sub">
                    {st.status === 'done' ? L.stepDone : st.status === 'started' ? L.stepInProgress : L.stepTodo}
                    {' · '}
                    {st.version === 'short' ? L.versionShort : L.versionLong}
                    {st.status === 'idle' && cost > 0 ? ` · ${skin.icons.stardust}${cost}` : ''}
                  </span>
                </span>
                <span className="chev" aria-hidden>›</span>
              </button>
            </li>
          );
        })}
      </ol>

      <section className="card">
        <h2>{skin.icons.pin} {L.extraToolsTitle}</h2>
        {pinned.length === 0 && <p className="muted small">{L.extraToolsEmpty}</p>}
        {pinned.map(([id]) => {
          const t = skin.tools[id];
          const isDone = s.day.toolsDone.includes(id);
          return (
            <div className="tool-row" key={id}>
              <span className="step-icon">{t.icon}</span>
              <span className="grow">{t.name}</span>
              {isDone ? (
                <span className="badge good">{L.toolDone}</span>
              ) : (
                <button className="btn small" disabled={!canCompleteTool(s, id)} onClick={() => apply((x) => completeTool(x, id))}>
                  {L.doTool(TOOL_COST)}
                </button>
              )}
            </div>
          );
        })}
      </section>

      {s.day.ended ? (
        <div className="card ended">
          <p>{waiting > 0 ? L.dayCompleteBanner : L.dayCompleteDone}</p>
          {waiting > 0 && (
            <button className="btn primary big" onClick={openEnd}>
              {L.openRewards}
            </button>
          )}
        </div>
      ) : (
        <button className="btn primary big" onClick={openEnd}>
          🌙 {L.endMyDay}
        </button>
      )}
    </div>
  );
}
