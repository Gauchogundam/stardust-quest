import { wandCharged, type StepId } from './core';
import { EndOfDay } from './ui/EndOfDay';
import { Me } from './ui/Me';
import { StarJar } from './ui/StarJar';
import { StoryLog } from './ui/StoryLog';
import { StepSheet } from './ui/StepSheet';
import { ToolDetail } from './ui/ToolDetail';
import { Toolbox } from './ui/Toolbox';
import { Today } from './ui/Today';
import { Onboarding } from './ui/Onboarding';
import { SpellSwap } from './ui/SpellSwap';
import { StoryPopup, VisitSheet } from './ui/Visit';
import { ChoicePopup } from './ui/Choice';
import { SunriseScene } from './ui/Sunrise';
import { PersonaFlow } from './ui/PersonaFlow';
import { Backdrop } from './ui/common';
import { useGame } from './ui/store';
import { Sparkles, useFeedback } from './ui/feedback';
import { useNav, type Tab } from './ui/nav';
import { useVisualViewportInset } from './ui/viewport';

export default function App() {
  const { state: s, skin } = useGame();
  const L = skin.labels;
  const { nav, push, goBack } = useNav();
  const { tab, step, toolId, eod, pickMode, spellSwap, visit } = nav;
  useFeedback(s);
  useVisualViewportInset();

  const startPick = () => push({ persona: null, spellSwap: false, visit: false, step: null, toolId: null, eod: false, eodNight: false, popup: null, pickMode: true, tab: 'toolbox' });
  const donePick = () => push({ persona: null, spellSwap: false, visit: false, pickMode: false, tab: 'today', step: 'spell', toolId: null, eod: false, eodNight: false, popup: null });
  const openStep = (id: StepId) => {
    push({ persona: null, tab: 'today', step: id, toolId: null, eod: false, eodNight: false, popup: null, pickMode: false, spellSwap: false, visit: false });
  };
  const goTab = (t: Tab) => {
    if (t === tab && !step && !toolId && !eod && !pickMode && !nav.popup && !spellSwap && !visit) return;
    push({ persona: null, tab: t, step: null, toolId: null, eod: false, eodNight: false, popup: null, pickMode: false, spellSwap: false, visit: false });
  };

  const tabs: { id: Tab; icon: string; label: string }[] = [
    { id: 'today', icon: skin.icons.today, label: L.tabToday },
    { id: 'toolbox', icon: skin.icons.toolbox, label: L.tabToolbox },
    { id: 'jar', icon: skin.icons.jar, label: L.tabJar },
    { id: 'story', icon: skin.icons.story, label: L.tabStory },
    { id: 'me', icon: skin.icons.me, label: L.tabMe },
  ];

  return (
    <div className="app" data-boost={wandCharged(s) ? 'on' : 'off'}>
      <Backdrop />
      {tab === 'today' && <Today openStep={openStep} openEnd={() => push({ eod: true, eodNight: false, popup: null })} openTool={(id) => push({ toolId: id, eod: false, eodNight: false, popup: null })} />}
      {tab === 'toolbox' && <Toolbox pickMode={pickMode} onPickDone={donePick} openTool={(id) => push({ toolId: id, eod: false, eodNight: false, popup: null })} />}
      {tab === 'jar' && <StarJar />}
      {tab === 'story' && <StoryLog />}
      {tab === 'me' && <Me openEnd={() => push({ eod: true, eodNight: false, popup: null })} />}

      <nav className="tabbar" aria-label="Main">
        {tabs.map((t) => (
          <button key={t.id} className={tab === t.id && !step && !toolId && !eod ? 'on' : ''} aria-current={tab === t.id && !step && !toolId && !eod ? 'page' : undefined} onClick={() => goTab(t.id)}>
            <span className="tab-icon" aria-hidden>{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {step && <StepSheet id={step} onClose={goBack} onPickTools={startPick} />}
      {spellSwap && <SpellSwap />}
      {visit && <VisitSheet onClose={goBack} />}
      {toolId && <ToolDetail id={toolId} onClose={goBack} />}
      {eod && <EndOfDay onClose={goBack} />}
      {nav.persona !== null && <PersonaFlow />}
      <Onboarding />
      <Sparkles />
      <StoryPopup />
      <ChoicePopup />
      <SunriseScene />
    </div>
  );
}
