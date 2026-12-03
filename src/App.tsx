import { useState } from 'react';
import { wandCharged, type StepId } from './core';
import { EndOfDay } from './ui/EndOfDay';
import { Me } from './ui/Me';
import { StarJar } from './ui/StarJar';
import { StepSheet } from './ui/StepSheet';
import { ToolDetail } from './ui/ToolDetail';
import { Toolbox } from './ui/Toolbox';
import { Today } from './ui/Today';
import { Onboarding } from './ui/Onboarding';
import { Backdrop } from './ui/common';
import { useGame } from './ui/store';

type Tab = 'today' | 'toolbox' | 'jar' | 'me';

export default function App() {
  const { state: s, skin } = useGame();
  const L = skin.labels;
  const [tab, setTab] = useState<Tab>('today');
  const [step, setStep] = useState<StepId | null>(null);
  const [eod, setEod] = useState(false);
  const [toolId, setToolId] = useState<string | null>(null);
  // Choosing tools for Spell of the Day happens in the Toolbox, in "pick mode".
  const [pickMode, setPickMode] = useState(false);

  const startPick = () => {
    setStep(null);
    setPickMode(true);
    setTab('toolbox');
  };
  const donePick = () => {
    setPickMode(false);
    setTab('today');
    setStep('spell');
  };
  const openStep = (id: StepId) => {
    // Spell of the Day: no tools yet -> go straight to the Toolbox to choose; otherwise show them with add/edit.
    if (id === 'spell' && s.day.spellToolIds.length === 0 && s.day.steps.spell.status === 'idle' && !s.day.ended) startPick();
    else setStep(id);
  };
  const goTab = (t: Tab) => {
    setPickMode(false);
    setTab(t);
  };

  const tabs: { id: Tab; icon: string; label: string }[] = [
    { id: 'today', icon: skin.icons.today, label: L.tabToday },
    { id: 'toolbox', icon: skin.icons.toolbox, label: L.tabToolbox },
    { id: 'jar', icon: skin.icons.jar, label: L.tabJar },
    { id: 'me', icon: skin.icons.me, label: L.tabMe },
  ];

  return (
    <div className="app" data-boost={wandCharged(s) ? 'on' : 'off'}>
      <Backdrop />
      {tab === 'today' && <Today openStep={openStep} openEnd={() => setEod(true)} openTool={setToolId} />}
      {tab === 'toolbox' && <Toolbox pickMode={pickMode} onPickDone={donePick} openTool={setToolId} />}
      {tab === 'jar' && <StarJar />}
      {tab === 'me' && <Me openEnd={() => setEod(true)} />}

      <nav className="tabbar" aria-label="Main">
        {tabs.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => goTab(t.id)}>
            <span className="tab-icon" aria-hidden>{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {step && <StepSheet id={step} onClose={() => setStep(null)} onPickTools={startPick} />}
      {toolId && <ToolDetail id={toolId} onClose={() => setToolId(null)} />}
      {eod && <EndOfDay onClose={() => setEod(false)} />}
      <Onboarding />
    </div>
  );
}
