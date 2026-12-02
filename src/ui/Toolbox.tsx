import { useState } from 'react';
import { TOOL_IDS, createSection, deleteSection, moveTool, pinTool, renameSection, starTool, type Section } from '../core';
import { useGame } from './store';

export function Toolbox() {
  const { state: s, skin, apply } = useGame();
  const L = skin.labels;
  const [onlyStarred, setOnlyStarred] = useState(false);
  const [newName, setNewName] = useState('');

  const unlocked = TOOL_IDS.filter((id) => s.tools[id].unlocked && (!onlyStarred || s.tools[id].starred));
  const lockedIds = TOOL_IDS.filter((id) => !s.tools[id].unlocked);
  // starred tools first inside each group
  const inSection = (sid: string | null) =>
    unlocked.filter((id) => s.tools[id].sectionId === sid).sort((a, b) => Number(s.tools[b].starred) - Number(s.tools[a].starred));

  const addSection = () => {
    if (!newName.trim()) return;
    apply((x) => createSection(x, newName));
    setNewName('');
  };

  const groups: { section: Section | null; ids: string[] }[] = [
    ...s.sections.map((section) => ({ section, ids: inSection(section.id) })),
    { section: null, ids: inSection(null) },
  ];

  return (
    <div className="screen">
      <header className="top">
        <h1>{skin.icons.toolbox} {L.toolboxTitle}</h1>
        <p className="muted small">{L.toolboxIntro}</p>
      </header>

      <div className="row wrap">
        <label className="check inline">
          <input type="checkbox" checked={onlyStarred} onChange={(e) => setOnlyStarred(e.target.checked)} />
          <span>{skin.icons.starTool} {L.starredOnly}</span>
        </label>
      </div>

      <div className="card">
        <div className="row">
          <input className="input grow" value={newName} maxLength={30} placeholder={L.newSectionPlaceholder} aria-label={L.newSectionPlaceholder} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addSection()} />
          <button className="btn small" onClick={addSection}>{L.addSection}</button>
        </div>
      </div>

      {groups.map(({ section, ids }) => (
        <section className="card" key={section?.id ?? 'unsorted'}>
          {section ? <SectionHeader section={section} /> : <h2>{L.unsorted}</h2>}
          {ids.length === 0 && <p className="muted small">—</p>}
          {ids.map((id) => {
            const t = s.tools[id];
            const copy = skin.tools[id];
            return (
              <div className="tool" key={id}>
                <div className="tool-main">
                  <span className="step-icon">{copy.icon}</span>
                  <span className="grow">
                    <span className="step-name">{copy.name}</span>
                    <span className="step-sub">{copy.description}</span>
                  </span>
                </div>
                <div className="tool-actions">
                  <button className={`toggle ${t.starred ? 'on' : ''}`} aria-pressed={t.starred} aria-label={`${t.starred ? L.unstarLabel : L.starLabel} ${copy.name}`} onClick={() => apply((x) => starTool(x, id, !t.starred))}>
                    {skin.icons.starTool} {t.starred ? L.unstarLabel : L.starLabel}
                  </button>
                  <button className={`toggle ${t.pinned ? 'on' : ''}`} aria-pressed={t.pinned} aria-label={`${t.pinned ? L.unpinLabel : L.pinLabel} ${copy.name}`} onClick={() => apply((x) => pinTool(x, id, !t.pinned))}>
                    {skin.icons.pin} {t.pinned ? L.unpinLabel : L.pinLabel}
                  </button>
                  <select className="select" aria-label={`${L.moveTo}: ${copy.name}`} value={t.sectionId ?? ''} onChange={(e) => apply((x) => moveTool(x, id, e.target.value || null))}>
                    <option value="">{L.unsorted}</option>
                    {s.sections.map((sec) => (
                      <option key={sec.id} value={sec.id}>{sec.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </section>
      ))}

      {lockedIds.length > 0 && (
        <section className="card locked">
          <h2>{skin.icons.locked} {L.lockedTitle}</h2>
          <p className="muted small">{L.lockedText}</p>
          <div className="chips">
            {lockedIds.map((id) => (
              <span className="chip dim" key={id}>{skin.icons.locked} ???</span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function SectionHeader({ section }: { section: Section }) {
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
      <button className={`link small ${confirm ? 'warn' : ''}`} onClick={() => (confirm ? apply((x) => deleteSection(x, section.id)) : setConfirm(true))}>
        {confirm ? L.confirmDelete : L.deleteLabel}
      </button>
    </div>
  );
}
