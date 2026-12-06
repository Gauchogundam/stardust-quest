import { useEffect, useState } from 'react';
import { CHEST_REWARDS, formatSunTime, joulesForLevel, pieceById, unopenedChests, updateSettings, type ThemeOverride } from '../core';
import { requestBrowserLocation } from './geo';
import { BackupCard } from './BackupCard';
import { REPLAY_SUNRISE_EVENT } from './Sunrise';
import { skins } from '../skins';
import { Gauge, SampleTag, Segmented } from './common';
import { useGame } from './store';
import { Credits } from './StepSheet';
import { MyDay, ReminderSettings } from './notify';
import { PersonaCard } from './PersonaFlow';
import { useNav } from './nav';

export function Me({ openEnd }: { openEnd: () => void }) {
  const { state: s, skin, apply, resetData, forceNewDay, rewindStoryTester } = useGame();
  const [confirmRewind, setConfirmRewind] = useState(false);
  const L = skin.labels;
  const { push } = useNav();
  const [confirmReset, setConfirmReset] = useState(false);
  const need = joulesForLevel(s.level);
  const opened = s.chests.filter((c) => c.opened);
  const waiting = unopenedChests(s);

  return (
    <div className="screen">
      <header className="top">
        <h1>{skin.icons.me} {L.meTitle}</h1>
      </header>

      <section className="card center" data-me="level">
        <h2>{skin.icons.level} {L.levelName} {s.level}</h2>
        <Gauge fraction={s.levelJoules / need} level={s.level} caption={L.eodGauge(s.levelJoules, need)} instant />
      </section>

      <section className="card stats">
        <div><span>{skin.icons.joule}</span><strong>{s.totalJoules}</strong><em>{L.totalJoules}</em></div>
        <div><span>{skin.icons.stardust}</span><strong>{Math.round(s.lifetime.stardustEarned)}</strong><em>{L.lifetimeEarned}</em></div>
        <div><span>{skin.icons.star}</span><strong>{s.stars.length}</strong><em>{L.starsCaught}</em></div>
      </section>

      <MyDay />

      <ThemeCard />

      <PersonaCard edit={() => push({ persona: 0 })} />

      <section className="card">
        <h2>🎁 {L.rewardsTitle}</h2>
        {s.chests.length === 0 && <p className="muted small">{L.rewardsEmpty}</p>}
        {waiting.length > 0 && (
          <button className="btn small" onClick={openEnd}>📦 {L.rewardWaiting} ({waiting.length})</button>
        )}
        <ul className="reward-list">
          {opened.map((c) => (
            <li key={c.id}>
              <span className="step-icon">{skin.rewards[c.rewardType].icon}</span>
              <span className="grow">
                <span className="step-name">{L.levelName} {c.level}: {CHEST_REWARDS[c.rewardType].title} {CHEST_REWARDS[c.rewardType].sample && <SampleTag />}</span>
                <span className="step-sub">{CHEST_REWARDS[c.rewardType].text}{c.pieceId && pieceById(c.pieceId) ? ` + ${pieceById(c.pieceId)!.emoji} ${pieceById(c.pieceId)!.name}` : ''}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>🔔 Sound and buzz</h2>
        <label className="setting">
          <input type="checkbox" checked={s.settings.feedbackMuted} onChange={(e) => apply((x) => updateSettings(x, { feedbackMuted: e.target.checked }))} />
          <span><strong>Mute sound and buzz</strong><em>No chime and no vibration when you finish a step or open a letter or chest. Sparkles still show (unless your phone asks for reduced motion).</em></span>
        </label>
      </section>

      <section className="card">
        <h2>🎵 {L.musicCreditsTitle}</h2>
        <Credits />
      </section>
      <ReminderSettings />
      <BackupCard />

      <section className="card">
        <h2>⚙️ {L.settingsTitle}</h2>
        <p className="muted small">{L.testerNote}</p>

        <label className="setting">
          <input type="checkbox" checked={s.settings.fastTimers} onChange={(e) => apply((x) => updateSettings(x, { fastTimers: e.target.checked }))} />
          <span><strong>{L.settingFast}</strong><em>{L.settingFastHelp}</em></span>
        </label>
        {/* HOOK: combined Momentum + Movement mode. The flag lives in settings; the flow is not built yet. */}
        <label className="setting disabled">
          <input type="checkbox" disabled checked={s.settings.combineMomentumMovement} readOnly />
          <span><strong>{L.settingCombine}</strong><em>{L.settingCombineHelp}</em></span>
        </label>

        {Object.keys(skins).length > 1 && (
          <label className="field">
            <span>{L.skinLabel}</span>
            <select className="select" value={s.settings.skinId} onChange={(e) => apply((x) => updateSettings(x, { skinId: e.target.value }))}>
              {Object.values(skins).map((k) => (
                <option key={k.id} value={k.id}>{k.name}</option>
              ))}
            </select>
          </label>
        )}

        <div className="setting-actions">
          <button className="btn" onClick={forceNewDay}>{L.settingNewDay}</button>
          <p className="muted small">{L.settingNewDayHelp}</p>
          <button className="btn" data-tester="replay-sunrise" onClick={() => window.dispatchEvent(new Event(REPLAY_SUNRISE_EVENT))}>{L.settingReplaySunrise}</button>
          <p className="muted small">{L.settingReplaySunriseHelp}</p>
          <button className={`btn ${confirmRewind ? 'armed' : ''}`} data-tester="rewind-story" onClick={() => (confirmRewind ? (rewindStoryTester(), setConfirmRewind(false)) : setConfirmRewind(true))}>
            {confirmRewind ? L.settingRewindStoryConfirm : L.settingRewindStory}
          </button>
          <p className="muted small">{L.settingRewindStoryHelp}</p>
          <button className={`btn danger ${confirmReset ? 'armed' : ''}`} onClick={() => (confirmReset ? (resetData(), setConfirmReset(false)) : setConfirmReset(true))}>
            {confirmReset ? L.settingResetConfirm : L.settingReset}
          </button>
        </div>
        <p className="muted small version-note">{L.appName} · v0.1 test</p>
      </section>
    </div>
  );
}

function ThemeCard() {
  const { state: s, skin, apply, mode, sun, geo } = useGame();
  const L = skin.labels;
  const choice = s.settings.themeOverride;
  useEffect(() => {
    if (choice === 'auto' && !geo.asked) void requestBrowserLocation();
  }, [choice, geo.asked]);
  return (
    <section className="card" data-me="theme">
      <h2>{L.settingTheme}</h2>
      <p className="muted small">{L.settingThemeHelp}</p>
      <Segmented<ThemeOverride>
        value={choice}
        onChange={(v) => {
          apply((x) => updateSettings(x, { themeOverride: v }));
          if (v === 'auto' && !geo.asked) void requestBrowserLocation();
        }}
        options={[
          { id: 'auto', label: L.themeAuto },
          { id: 'day', label: L.themeDay },
          { id: 'night', label: L.themeNight },
        ]}
      />
      <p className="small" data-theme-now={mode}>{mode === 'night' ? L.themeNowNight : L.themeNowDay}</p>
      {choice === 'auto' && sun && <p className="muted small">{L.themeAutoSunset(formatSunTime(sun.sunset))}</p>}
      {choice === 'auto' && !sun && <p className="muted small">{L.themeAutoPolar}</p>}
      {choice === 'auto' && !geo.asked && (
        <div className="theme-location">
          <p className="muted small">{L.themeLocationWhy}</p>
          <button type="button" className="btn small" onClick={() => void requestBrowserLocation()}>{L.themeLocationShare}</button>
        </div>
      )}
      {choice === 'auto' && geo.asked && geo.source === 'timezone' && (
        <p className="muted small">{L.themeLocationDenied}</p>
      )}
    </section>
  );
}
