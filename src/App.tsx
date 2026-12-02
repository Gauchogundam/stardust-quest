import { useState } from 'react';
import type { StepId } from './core';
import { EndOfDay } from './ui/EndOfDay';
import { Me } from './ui/Me';
import { StarJar } from './ui/StarJar';
import { StepSheet } from './ui/StepSheet';
import { Toolbox } from './ui/Toolbox';
import { Today } from './ui/Today';
import { useGame } from './ui/store';

type Tab = 'today' | 'toolbox' | 'jar' | 'me';

export default function App() {
  const { skin } = useGame();
  const L = skin.labels;
  const [tab, setTab] = useState<Tab>('today');
  const [step, setStep] = useState<StepId | null>(null);
  const [eod, setEod] = useState(false);

  const tabs: { id: Tab; icon: string; label: string }[] = [
    { id: 'today', icon: skin.icons.today, label: L.tabToday },
    { id: 'toolbox', icon: skin.icons.toolbox, label: L.tabToolbox },
    { id: 'jar', icon: skin.icons.jar, label: L.tabJar },
    { id: 'me', icon: skin.icons.me, label: L.tabMe },
  ];

  return (
    <div className="app">
      {tab === 'today' && <Today openStep={setStep} openEnd={() => setEod(true)} />}
      {tab === 'toolbox' && <Toolbox />}
      {tab === 'jar' && <StarJar />}
      {tab === 'me' && <Me openEnd={() => setEod(true)} />}

      <nav className="tabbar" aria-label="Main">
        {tabs.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            <span className="tab-icon" aria-hidden>{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {step && <StepSheet id={step} onClose={() => setStep(null)} />}
      {eod && <EndOfDay onClose={() => setEod(false)} />}
    </div>
  );
}
