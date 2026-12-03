import { STEP_IDS, TOOL_COST, canCompleteTool, completeTool, dayMultiplier, dayTools, stepCost, stepTarget, stepsDone, unopenedChests, unopenedEnvelopes, wandCharged, type StepId } from '../core';
import { Meter, StardustMini, round } from './common';
import { useGame } from './store';
import { Bell, ReminderBanner } from './notify';

export function Today({ openStep, openEnd, openTool }: { openStep: (id: StepId) => void; openEnd: () => void; openTool: (id: string) => void }) {
  const { state: s, skin, apply } = useGame();
  const L = skin.labels;
  const WandBadge = skin.visuals.WandBadge;
  const done = stepsDone(s);
  const mult = dayMultiplier(s);
  const mom = s.day.steps.momentum;
  const extras = dayTools(s);
  const waiting = unopenedEnvelopes(s).length + unopenedChests(s).length;

  const extraRows = extras.map((id) => {
    const t = skin.tools[id];
    const isDone = s.day.toolsDone.includes(id);
    return (
      <li key={`extra-${id}`} className={`path-item extra ${isDone ? 'done' : ''}`}>
        <div className="node small" aria-hidden>{isDone ? '✓' : '•'}</div>
        <div className="card extra-card">
          <button className="extra-main" onClick={() => openTool(id)} aria-label={`${t.name}`}>
            <span className="step-icon" aria-hidden>{t.icon}</span>
            <span className="step-text">
              <span className="step-name">{t.name}</span>
              <span className="step-sub">{L.extraTag}</span>
            </span>
          </button>
          <Bell cardId={`tool:${id}`} name={t.name} />
          {isDone ? (
            <span className="badge good">{L.toolDone}</span>
          ) : (
            <button className="btn small" disabled={!canCompleteTool(s, id)} onClick={() => apply((x) => completeTool(x, id))}>
              {L.doTool(TOOL_COST)}
            </button>
          )}
        </div>
      </li>
    );
  });

  return (
    <div className="screen">
      <header className="top top-row">
        <div className="grow">
          <h1>{L.todayTitle}</h1>
          <p className="muted">{L.todayProgress(done, STEP_IDS.length)}</p>
        </div>
        <div className="top-right">
          {wandCharged(s) && (
            <span className="wand-top" title={L.wandLit}>
              <WandBadge lit />
            </span>
          )}
          <StardustMini />
        </div>
      </header>

      <section className="card status">
        <Meter
          value={mom.progress}
          max={stepTarget(s, 'momentum')}
          color="var(--wand)"
          label={`${skin.icons.wand} ${L.wandLabel}`}
          right={mom.status === 'done' ? '100%' : `${round((mom.progress / stepTarget(s, 'momentum')) * 100)}%`}
        />
        <div className={`mult ${mult > 1 ? 'on' : ''}`}>{mult > 1 ? `${skin.icons.joule} ${L.multiplierOn}` : L.multiplierOff}</div>
      </section>

      <ReminderBanner />

      <ol className="path">
        {STEP_IDS.map((id, i) => {
          const st = s.day.steps[id];
          const copy = skin.steps[id];
          const cost = stepCost(id);
          return [
            <li key={id} className={`path-item ${st.status}`}>
              <div className="node" aria-hidden>{st.status === 'done' ? '✓' : i + 1}</div>
              <button className="card step-card" onClick={() => openStep(id)}>
                <span className="step-icon" aria-hidden>{copy.icon}</span>
                <span className="step-text">
                  <span className="step-name">{copy.name}</span>
                  <span className="step-sub">
                    {st.status === 'done' ? L.stepDone : st.status === 'started' ? L.stepInProgress : L.stepTodo}
                    {' · '}
                    {L.versionName(st.version)}
                    {st.status === 'idle' && cost > 0 ? ` · ${skin.icons.stardust}${cost}` : ''}
                  </span>
                </span>
                <span className="chev" aria-hidden>›</span>
              </button>
              <Bell cardId={id} name={copy.name} />
            </li>,
            id === 'spell' ? extraRows : null,
          ];
        })}
      </ol>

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
