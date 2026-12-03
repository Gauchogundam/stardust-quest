import { TOOLS, problemById, addToToday, canCompleteTool, canUndoTool, completeTool, dayTools, moveTool, pinTool, starTool, undoTool } from '../core';
import { Backdrop } from './common';
import { useGame } from './store';
import { useToast } from './toast';

export function ToolDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { state: s, skin, apply } = useGame();
  const L = skin.labels;
  const copy = skin.tools[id];
  const t = s.tools[id];
  const today = s.day.addedTools.includes(id);
  const done = s.day.toolsDone.includes(id);
  const onList = dayTools(s).includes(id);
  const { showUndo, hide } = useToast();
  const markTool = () => {
    apply((x) => completeTool(x, id, new Date().toISOString()));
    showUndo(copy.name, () => apply((x) => undoTool(x, id)));
  };

  return (
    <div className="sheet" role="dialog" aria-label={copy.name}>
      <Backdrop />
      <div className="sheet-head">
        <button className="back" onClick={onClose} aria-label={L.close}>‹ {L.close}</button>
      </div>
      <div className="sheet-body">
        <div className="sheet-title">
          <span className="big-icon" aria-hidden>{t.unlocked ? copy.icon : skin.icons.locked}</span>
          <h1>{copy.name}</h1>
          <p className="muted">{copy.description}</p>
        </div>

        {t.unlocked ? (
          <>
            <div className="card">
              <h2>{L.howToTitle}</h2>
              <p className="small" style={{ whiteSpace: 'pre-line' }}>{copy.howTo}</p>
              <h2>Helps with</h2>
              <div className="tool-tags">
                {(TOOLS.find((x) => x.id === id)?.problems ?? []).map((pid) => (
                  <span key={pid} className={`tool-tag ${s.persona.problemId === pid ? 'match' : ''}`}>{problemById(pid)?.label}</span>
                ))}
              </div>
            </div>
            {onList && !done && !s.day.ended && (
              <div className="card">
                <button className="btn big" disabled={!canCompleteTool(s, id)} onClick={markTool}>✓ {L.markAsDone}</button>
                <p className="muted small">{L.markAsDoneHint}</p>
              </div>
            )}
            {done && (
              <div className="card success">
                <strong>✓ {L.toolDone}</strong>
                {canUndoTool(s, id) && (
                  <>
                    <button className="btn big" onClick={() => { hide(); apply((x) => undoTool(x, id)); }}>{L.undo}</button>
                    <p className="muted small">{L.undoHint}</p>
                  </>
                )}
              </div>
            )}
            <div className="card">
              <button className={`btn big ${t.pinned ? 'primary' : ''}`} aria-pressed={t.pinned} onClick={() => apply((x) => pinTool(x, id, !t.pinned))}>
                {skin.icons.pin} {t.pinned ? L.unpinEveryDay : L.pinEveryDay}
              </button>
              <button className={`btn big ${today ? 'primary' : ''}`} aria-pressed={today} disabled={s.day.ended || done} onClick={() => apply((x) => addToToday(x, id, !today))}>
                ➕ {today ? L.removeFromToday : L.addToToday}
              </button>
              <button className={`btn ${t.starred ? 'primary' : ''}`} aria-pressed={t.starred} onClick={() => apply((x) => starTool(x, id, !t.starred))}>
                {t.starred ? '★' : '☆'} {t.starred ? L.unstarLabel : L.starLabel}
              </button>
              <label className="field">
                <span>{L.sectionLabel}</span>
                <select className="select" value={t.sectionId ?? ''} onChange={(e) => apply((x) => moveTool(x, id, e.target.value || null))}>
                  <option value="">{L.pillAll}</option>
                  {s.sections.map((sec) => (
                    <option key={sec.id} value={sec.id}>{sec.name}</option>
                  ))}
                </select>
              </label>
            </div>
          </>
        ) : (
          <div className="card">
            <p className="small">{skin.icons.locked} {L.lockedDetail}</p>
          </div>
        )}
      </div>
    </div>
  );
}
