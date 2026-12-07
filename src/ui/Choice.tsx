// Story choices and story side quests. Big two-button taps (no swipe) that work one-handed.
// After picking, a 5-second undo toast catches mistaps; then the choice is locked.
import {
  CHARACTERS, CHOICE_UNDO_MS, activePlan, addSideQuest, choiceAvailable, currentNode, dismissChoicePrompt, nodeById, pickChoice, removeSideQuest, storyRef, todayOf, todaySideQuests, undoLastChoice,
} from '../core';
import { SideQuestPlanButtons } from './SideQuestPlan';
import { SampleTag } from './common';
import { useGame } from './store';
import { useToast } from './toast';
import { Silhouette } from './Visit';

/** The two choice buttons for the fork that is due. Used by the popup and the Story tab. */
export function ChoiceButtons({ onPicked }: { onPicked?: () => void }) {
  const { state: s, apply } = useGame();
  const { showUndo } = useToast();
  const node = currentNode(s);
  if (!node || !choiceAvailable(s)) return null;
  const pick = (k: 'A' | 'B', label: string) => {
    apply((x) => pickChoice(x, k, Date.now()));
    showUndo(label, () => apply((x) => undoLastChoice(x, Date.now())), { message: `You chose: ${label}`, ms: CHOICE_UNDO_MS });
    onPicked?.();
  };
  return (
    <div className="choice-buttons">
      {node.choices.slice(0, 2).map((c, i) => {
        const k = i === 0 ? 'A' : 'B';
        return (
          <button key={k} type="button" className="btn choice-btn" data-choice={k} onClick={() => pick(k, c.label)}>
            {c.label}
          </button>
        );
      })}
    </div>
  );
}

/** Popup after the first finished step of the day, once a choice is due. "Not now" keeps it waiting in the Story tab. */
export function ChoicePopup() {
  const { state: s, apply } = useGame();
  if (!s.day.choicePrompt || s.day.storyPopup != null || !choiceAvailable(s)) return null;
  const node = currentNode(s)!;
  const c = CHARACTERS[node.character];
  const later = () => apply(dismissChoicePrompt);
  return (
    <div className="popup-scrim story-popup-scrim choice-scrim">
      <div className="popup card story-popup choice-popup" role="dialog" aria-label="A choice is waiting">
        {c && <Silhouette c={c} size={72} />}
        <p className="story-popup-name">{c?.name} {node.sample && <SampleTag />}</p>
        <h2>What happens next?</h2>
        <p className="small muted">Pick one. You can't change it after a few seconds.</p>
        <ChoiceButtons onPicked={later} />
        <button type="button" className="link small choice-later" onClick={later}>Not now (it waits in the Story tab)</button>
      </div>
    </div>
  );
}

/** Optional real-life side quests opened by story choices. At most 2 show; unfinished ones quietly expire. */
export function StorySideQuestCards() {
  const { state: s, apply } = useGame();
  const quests = todaySideQuests(s);
  if (!quests.length) return null;
  return (
    <>
      {quests.map((q) => {
        const sample = !!nodeById(q.node)?.sample;
        const ref = storyRef(q.node, q.pick);
        const plan = activePlan(s, ref);
        return (
          <div key={`${q.node}-${q.pick}`} className="card story-side-quest" data-side-quest={`${q.node}-${q.pick}`}>
            <p className="small story-side-head"><strong>🗺️ Story side quest</strong> {sample && <SampleTag />} {!plan && <span className="muted">optional · {q.daysLeft === 1 ? 'last day' : `${q.daysLeft} days left`}</span>}</p>
            <p>{q.text}</p>
            <SideQuestPlanButtons
              plan={plan}
              today={todayOf(s)}
              dayEnded={s.day.ended}
              doneNote="bonus line unlocked"
              onAdd={(when) => apply((x) => addSideQuest(x, { source: 'story', ref, text: q.text, sample }, when))}
              onRemove={() => plan && apply((x) => removeSideQuest(x, plan.id))}
            />
            {!plan && <p className="small muted">Unlocks a bonus line in the Story tab.</p>}
          </div>
        );
      })}
    </>
  );
}
