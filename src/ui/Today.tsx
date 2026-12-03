import { STEP_IDS, canCompleteTool, canMarkDone, completeTool, dayTools, markStepDone, unopenedChests, unopenedEnvelopes, type StepId } from '../core';
import { SideMeters } from './SideMeters';
import { useGame } from './store';
import { Bell, ReminderBanner } from './notify';

export function Today({ openStep, openEnd, openTool }: { openStep: (id: StepId) => void; openEnd: () => void; openTool: (id: string) => void }) {
  const { state: s, skin, apply } = useGame();
  const L = skin.labels;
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
              {L.doTool}
            </button>
          )}
        </div>
      </li>
    );
  });

  return (
    <div className="today-wrap">
      <SideMeters />
      <div className="screen today">
        <header className="top today-top">
          <h1>{L.todayTitle}</h1>
        </header>

        <ol className="path">
          {STEP_IDS.map((id, i) => {
            const st = s.day.steps[id];
            const copy = skin.steps[id];
            return [
              <li key={id} className={`path-item ${st.status}`}>
                <div className="node" aria-hidden>{st.status === 'done' ? '✓' : i + 1}</div>
                <div className="card step-card">
                  <button className="step-main" onClick={() => openStep(id)} aria-label={copy.name}>
                    <span className="step-icon" aria-hidden>{copy.icon}</span>
                    <span className="step-text">
                      <span className="step-name">{copy.name}</span>
                      <span className="step-sub">
                        {st.status === 'done' ? L.stepDone : st.status === 'started' ? L.stepInProgress : L.stepTodo}
                        {' · '}
                        {L.versionName(st.version)}
                      </span>
                    </span>
                  </button>
                  {canMarkDone(s, id) && (
                    <button type="button" className="tick" aria-label={`${L.markAsDone}: ${copy.name}`} title={L.markAsDone} onClick={() => apply((x) => markStepDone(x, id))}>✓</button>
                  )}
                </div>
                <Bell cardId={id} name={copy.name} />
              </li>,
              id === 'spell' ? extraRows : null,
            ];
          })}
        </ol>

        <ReminderBanner />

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
    </div>
  );
}
