// Small storage interface. v1 = localStorage. To move to Supabase later, write another
// class that implements StorageAdapter and pass it to <GameProvider storage={...}>.
import { STARTING_PIECES, coerceThemeOverride, normaliseDetails, normalisePlans, createInitialState, defaultSettings, migrateStory, planMirrorDay, planSpellDay, problemById, repairStory, type GameState } from '../core';

export interface StorageAdapter {
  load(): Promise<GameState | null>;
  save(state: GameState): Promise<void>;
  clear(): Promise<void>;
}

const KEY = 'stardust-quest:v1';

/** Saves from before the short titles stored the long opposite as the goal feeling: keep it as goalLong, use the short title. */
function migratePersona(p: GameState['persona']): GameState['persona'] {
  const prob = problemById(p.problemId);
  const goalLong = typeof p.goalLong === 'string' ? p.goalLong : '';
  p = normaliseDetails(p); // new detail fields: filled in empty, nothing else touched
  if (prob && p.goalFeeling && p.goalFeeling !== prob.oppositeTitle) {
    return { ...p, goalLong: goalLong || p.goalFeeling, goalFeeling: prob.oppositeTitle };
  }
  return { ...p, goalLong };
}

export class LocalStorageAdapter implements StorageAdapter {
  constructor(private key = KEY) {}

  async load(): Promise<GameState | null> {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return null;
      const data = JSON.parse(raw) as Partial<GameState>;
      if (data.version !== 1 || !data.day || !data.tools) return null;
      // Fill in anything added since the save was written.
      const base = createInitialState(data.day.dayKey);
      // Saves from the first test build had a single spellToolId and no added-today list.
      const oldDay = data.day as GameState['day'] & { spellToolId?: string | null };
      const story = migrateStory(data.story, oldDay);
      const popped = oldDay.storyPopup;
      const storyPopup: GameState['day']['storyPopup'] = popped === 'end' || (typeof popped === 'number' && Number.isFinite(popped)) ? popped : null;
      const doneToday = oldDay.steps ? Object.values(oldDay.steps).filter((st) => st.status === 'done').length : 0;
      // storyAtStart only exists on line-index saves; chapter-era days would have 0 from newer code cloning, so recompute after migrate.
      const hadLineIndex = data.story && typeof (data.story as { line?: unknown }).line === 'number';
      const storyAtStart = hadLineIndex && typeof oldDay.storyAtStart === 'number' && Number.isFinite(oldDay.storyAtStart)
        ? Math.max(0, oldDay.storyAtStart)
        : Math.max(0, story.line - doneToday);
      const day = {
        ...base.day,
        ...oldDay,
        spellToolIds: Array.isArray(oldDay.spellToolIds) ? oldDay.spellToolIds : oldDay.spellToolId ? [oldDay.spellToolId] : [],
        addedTools: Array.isArray(oldDay.addedTools) ? oldDay.addedTools : [],
        completedAt: oldDay.completedAt && typeof oldDay.completedAt === 'object' ? oldDay.completedAt : {},
        outfit: oldDay.outfit && typeof oldDay.outfit.pieces === 'object' ? { pieces: { ...oldDay.outfit.pieces } } : base.day.outfit,
        visit: oldDay.visit && typeof oldDay.visit === 'object' ? { ...base.day.visit, ...oldDay.visit } : base.day.visit,
        mirror: oldDay.mirror && Array.isArray(oldDay.mirror.actionIds) ? { stage: oldDay.mirror.stage || 1, actionIds: oldDay.mirror.actionIds, counted: oldDay.mirror.counted === true } : base.day.mirror,
        storyAtStart,
        storyPopup,
      };
      delete (day as { spellToolId?: unknown }).spellToolId;

      // Round 3: the pasted music link is gone (replaced by the track list).
      const settings = { ...defaultSettings, ...data.settings } as GameState['settings'] & { musicUrl?: unknown };
      settings.themeOverride = coerceThemeOverride(settings.themeOverride);
      delete settings.musicUrl;
      // repairStory: the line index never drops below an ended day's envelope, and unlock dates are rebuilt for the Story tab.
      return repairStory(planSpellDay(planMirrorDay({
        ...base,
        ...data,
        day,
        settings,
        // A tool that is open in the new list stays open; saves keep their own pins, stars and sections.
        tools: Object.fromEntries(
          Object.entries(base.tools).map(([id, t]) => {
            const old = data.tools?.[id];
            return [id, old ? { ...t, ...old, unlocked: old.unlocked || t.unlocked } : t];
          }),
        ),
        persona: migratePersona({ ...base.persona, ...data.persona, look: { ...base.persona.look, ...data.persona?.look }, abilities: Array.isArray(data.persona?.abilities) ? data.persona.abilities : [] }),
        lifetime: { ...base.lifetime, ...data.lifetime },
        mirror: { completedDays: Math.max(0, Number(data.mirror?.completedDays) || 0) },
        // Older saves had a scene chapter; convert it to a line index (previous scenes fully read, plus today's old visible lines).
        story,
        // side quests added to a day (new): older saves start with none; accepted visit quests keep their state and get the new buttons
        plannedQuests: normalisePlans(data.plannedQuests),
        // Older saves had no wardrobe: start pieces are always owned, chest finds and saved looks are kept.
        wardrobe: {
          owned: [...new Set([...STARTING_PIECES, ...(Array.isArray(data.wardrobe?.owned) ? data.wardrobe.owned : [])])],
          looks: Array.isArray(data.wardrobe?.looks) ? data.wardrobe.looks : [],
          looksOnly: data.wardrobe?.looksOnly === true,
        },
      } as GameState)));
    } catch {
      return null;
    }
  }

  async save(state: GameState): Promise<void> {
    try {
      localStorage.setItem(this.key, JSON.stringify(state));
    } catch {
      /* storage full or blocked: the app still works for this session */
    }
  }

  async clear(): Promise<void> {
    try {
      localStorage.removeItem(this.key);
    } catch {
      /* ignore */
    }
  }
}
