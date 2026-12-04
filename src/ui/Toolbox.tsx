import { useState } from 'react';
import { PROBLEMS, SPELL_MAX_TOOLS, TOOLS, TOOL_IDS, createSection, deleteSection, pinTool, problemById, renameSection, splitByProblem, starTool, toggleSpellTool, type Section } from '../core';
import { useGame } from './store';
import { SampleTag } from './common';
import { labelIsSample } from '../skins/magic/labels';

type View = 'all' | 'starred' | 'locked' | { section: string };

export function Toolbox({ pickMode, onPickDone, openTool }: { pickMode: boolean; onPickDone: () => void; openTool: (id: string) => void }) {
  const { state: s, skin, apply } = useGame();
  const L = skin.labels;
  const [view, setView] = useState<View>('all');
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  // Which belief/problem to show tools for first: starts as the chosen goal's problem, or 'any'.
  const [focus, setFocus] = useState<string>(s.persona.problemId || 'any');

  const isView = (v: View) => JSON.stringify(v) === JSON.stringify(view);
  const unlockedIds = TOOL_IDS.filter((id) => s.tools[id].unlocked);
  const lockedIds = TOOL_IDS.filter((id) => !s.tools[id].unlocked);
  let ids: string[];
  if (view === 'locked') ids = lockedIds;
  else if (view === 'starred') ids = unlockedIds.filter((id) => s.tools[id].starred);
  else if (view === 'all') ids = unlockedIds;
  else ids = unlockedIds.filter((id) => s.tools[id].sectionId === view.section);
  if (view !== 'locked') ids = [...ids].sort((a, b) => Number(s.tools[b].starred) - Number(s.tools[a].starred));
  const focusId = focus === 'any' || view === 'locked' ? null : focus;
  const split = splitByProblem(ids.map((id) => ({ id })), focusId);
  const focusProblem = focusId ? problemById(focusId) : undefined;
  const section = typeof view === 'object' ? s.sections.find((x) => x.id === view.section) : undefined;

  const addSection = () => {
    if (!newName.trim()) return;
    apply((x) => createSection(x, newName));
    setNewName('');
    setAdding(false);
  };

  const renderTool = (id: string, match: boolean) => {
    const t = s.tools[id];
    const copy = skin.tools[id];
    const chosen = s.day.spellToolIds.includes(id);
    return (
      <div className={`card tool-card ${t.unlocked ? '' : 'locked'}`} key={id}>
        <div className="tool-top">
          <button className="tool-main" onClick={() => openTool(id)} aria-label={copy.name}>
            <span className="step-icon" aria-hidden>{t.unlocked ? copy.icon : skin.icons.locked}</span>
            <span className="grow">
              <span className="step-name">{copy.name}</span>
              <span className="step-sub">{copy.description}</span>
              <span className="tool-tags">
                {(TOOLS.find((x) => x.id === id)?.problems ?? []).map((pid) => (
                  <span key={pid} className={`tool-tag ${match && pid === focusId ? 'match' : ''}`}>{problemById(pid)?.label}</span>
                ))}
              </span>
            </span>
          </button>
          {t.unlocked && (
            <div className="icon-btns">
              <button className={`icon-btn ${t.pinned ? 'on' : ''}`} aria-pressed={t.pinned} aria-label={`${t.pinned ? L.unpinEveryDay : L.pinEveryDay}: ${copy.name}`} onClick={() => apply((x) => pinTool(x, id, !t.pinned))}>
                {skin.icons.pin}
              </button>
              <button className={`icon-btn ${t.starred ? 'on' : ''}`} aria-pressed={t.starred} aria-label={`${t.starred ? L.unstarLabel : L.starLabel}: ${copy.name}`} onClick={() => apply((x) => starTool(x, id, !t.starred))}>
                {t.starred ? '★' : '☆'}
              </button>
            </div>
          )}
        </div>
        {pickMode && t.unlocked && (
          <button className={`btn small ${chosen ? 'primary' : ''}`} aria-pressed={chosen} onClick={() => apply((x) => toggleSpellTool(x, id))}>
            {chosen ? L.spellChosen : L.spellChoose}
          </button>
        )}
      </div>
    );
      
  };

  return (
    <div className="screen">
      <header className="top">
        <h1>{skin.icons.toolbox} {L.toolboxTitle}</h1>
        <p className="muted small">{L.toolboxIntro}</p>
      </header>

      {pickMode && (
        <div className="card pick-banner">
          <strong>{L.spellPickBanner(s.day.spellToolIds.length, SPELL_MAX_TOOLS)}</strong>
          <button className="btn primary small" onClick={onPickDone}>{L.spellPickDone}</button>
        </div>
      )}

      <div className="pills" role="tablist" aria-label={L.toolboxTitle}>
        <button role="tab" aria-selected={isView('all')} className={`pill ${isView('all') ? 'on' : ''}`} onClick={() => setView('all')}>{L.pillAll}</button>
        <button role="tab" aria-selected={isView('starred')} className={`pill ${isView('starred') ? 'on' : ''}`} onClick={() => setView('starred')}>{skin.icons.starTool} {L.pillStarred}</button>
        {s.sections.map((sec) => {
          const v: View = { section: sec.id };
          return (
            <button key={sec.id} role="tab" aria-selected={isView(v)} className={`pill ${isView(v) ? 'on' : ''}`} onClick={() => setView(v)}>{sec.name}</button>
          );
        })}
        <button role="tab" aria-selected={isView('locked')} className={`pill ${isView('locked') ? 'on' : ''}`} onClick={() => setView('locked')}>{skin.icons.locked} {L.pillLocked}</button>
        <button className="pill add" onClick={() => setAdding((a) => !a)} aria-expanded={adding}>{L.newSection}</button>
      </div>

      {adding && (
        <div className="card">
          <div className="row">
            <input className="input grow" autoFocus value={newName} maxLength={30} placeholder={L.newSectionPlaceholder} aria-label={L.newSectionPlaceholder} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addSection()} />
            <button className="btn small" onClick={addSection}>{L.addSection}</button>
          </div>
        </div>
      )}

      {section && <SectionHeader section={section} onDeleted={() => setView('all')} />}
      {view === 'locked' && <p className="muted small">{L.lockedDetail} {labelIsSample('lockedDetail') && <SampleTag />}</p>}
      {ids.length === 0 && <p className="muted small">{L.noToolsHere}</p>}

      {view !== 'locked' && (
        <label className="field focus-bar">
          <span>Tools that help with</span>
          <select className="select" value={focus} onChange={(e) => setFocus(e.target.value)} aria-label="Tools that help with">
            <option value="any">Everything</option>
            {PROBLEMS.map((pr) => (
              <option key={pr.id} value={pr.id}>{pr.label}{s.persona.problemId === pr.id ? ' (my goal)' : ''}</option>
            ))}
          </select>
        </label>
      )}

      {focusProblem && split.matching.length > 0 && <h2 className="group-title">For: {focusProblem.label}</h2>}
      {focusProblem && split.matching.length === 0 && <p className="muted small">No tools tagged for this here yet.</p>}
      {split.matching.map(({ id }) => renderTool(id, true))}
      {focusProblem && split.other.length > 0 && <h2 className="group-title">More tools</h2>}
      {split.other.map(({ id }) => renderTool(id, false))}
    </div>
  );
}

function SectionHeader({ section, onDeleted }: { section: Section; onDeleted: () => void }) {
  const { skin, apply } = useGame();
  const L = skin.labels;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(section.name);
  const [confirm, setConfirm] = useState(false);
  if (editing) {
    return (
      <div className="row">
        <input className="input grow" value={name} maxLength={30} aria-label={L.rename} onChange={(e) => setName(e.target.value)} />
        <button className="btn small" onClick={() => { apply((x) => renameSection(x, section.id, name)); setEditing(false); }}>{L.save}</button>
      </div>
    );
  }
  return (
    <div className="row section-head">
      <h2 className="grow">{section.name}</h2>
      <button className="link small" onClick={() => { setName(section.name); setEditing(true); }}>{L.rename}</button>
      <button className={`link small ${confirm ? 'warn' : ''}`} onClick={() => (confirm ? (apply((x) => deleteSection(x, section.id)), onDeleted()) : setConfirm(true))}>
        {confirm ? L.confirmDelete : L.deleteLabel}
      </button>
    </div>
  );
}
