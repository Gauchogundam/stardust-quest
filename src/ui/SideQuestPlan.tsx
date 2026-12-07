import type { PlanDay, PlannedSideQuest } from '../core';

/** After accepting a side quest: two big buttons to put it on today's or tomorrow's list, then its status. */
export function SideQuestPlanButtons({ plan, today, dayEnded, onAdd, onRemove, doneNote }: {
  plan: PlannedSideQuest | undefined;
  today: string;
  dayEnded: boolean;
  onAdd: (when: PlanDay) => void;
  onRemove: () => void;
  doneNote?: string;
}) {
  if (!plan) {
    return (
      <div className="choice-buttons side-plan-buttons">
        <button type="button" className="btn choice-btn" data-plan="today" disabled={dayEnded} onClick={() => onAdd('today')}>Add to today</button>
        <button type="button" className="btn choice-btn" data-plan="tomorrow" onClick={() => onAdd('tomorrow')}>Add to tomorrow</button>
      </div>
    );
  }
  const isToday = plan.forDate === today;
  if (plan.doneOn) {
    return <p className="side-plan-status good"><strong>✓ Side quest done{doneNote ? `, ${doneNote}` : ''}</strong></p>;
  }
  return (
    <div className="side-plan-status">
      <strong>{isToday ? '✓ Added to today' : '📅 Added to tomorrow'}</strong>
      <span className="small muted">{isToday ? " It's in Today's list, tick it off there." : ' It will be in tomorrow\'s list.'}</span>
      {!(isToday && dayEnded) && <button type="button" className="link small" onClick={onRemove}>Remove</button>}
    </div>
  );
}
