// More persona fields to fill out on Me: pronouns, who I want to become, values, strengths, habit, my why, favourites.
// Every field is optional. Suggestion chips come from src/data/personaSuggestions.json (SAMPLE wording for Katja to replace).
import data from '../data/personaSuggestions.json';
import type { PersonaState } from './persona';

export type DetailKey = 'pronouns' | 'becoming' | 'values' | 'strengths' | 'habit' | 'why' | 'favourites';
export const DETAIL_KEYS: DetailKey[] = ['pronouns', 'becoming', 'values', 'strengths', 'habit', 'why', 'favourites'];
export type DetailKind = 'text' | 'pick' | 'text-add';

export interface DetailField {
  key: DetailKey;
  label: string;
  hint: string;
  kind: DetailKind;
  max: number;
  sample: boolean;
  suggestions: string[];
}

export const DETAIL_FIELDS: DetailField[] = DETAIL_KEYS.map((key) => {
  const f = (data.fields as Record<string, Omit<DetailField, 'key'>>)[key];
  return { key, ...f };
});
export const detailField = (k: DetailKey) => DETAIL_FIELDS.find((f) => f.key === k)!;

/** Longest a single typed list item (a value or a strength) may be. */
export const ITEM_MAX = 24;

export interface PersonaDetails {
  pronouns: string;
  becoming: string;
  values: string[];
  strengths: string[];
  habit: string;
  why: string;
  favourites: string;
}

export const emptyDetails = (): PersonaDetails => ({ pronouns: '', becoming: '', values: [], strengths: [], habit: '', why: '', favourites: '' });

const isList = (k: DetailKey): k is 'values' | 'strengths' => detailField(k).kind === 'pick';

/** Fill in anything missing and fix wrong types, keeping every value that is already there. Used when a save loads. */
export function normaliseDetails<T extends object>(p: T): T & PersonaDetails {
  const out: Record<string, unknown> = { ...(p as Record<string, unknown>) };
  for (const f of DETAIL_FIELDS) {
    const v = (p as Record<string, unknown>)[f.key];
    if (f.kind === 'pick') out[f.key] = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.slice(0, ITEM_MAX)).slice(0, f.max) : [];
    else out[f.key] = typeof v === 'string' ? v.slice(0, f.max) : '';
  }
  return out as unknown as T & PersonaDetails;
}

type HasPersona = { persona: PersonaState };

/** Set a one-line field. Over-long text is trimmed to the field's limit. */
export function setDetailText<S extends HasPersona>(s: S, key: DetailKey, text: string): S {
  const f = detailField(key);
  if (isList(key)) return s;
  return { ...s, persona: { ...s.persona, [key]: text.slice(0, f.max) } };
}

/** Tap a suggestion chip. A one-line field is replaced; Favourites adds to the end (no repeats). Value and strength chips toggle. */
export function applySuggestion<S extends HasPersona>(s: S, key: DetailKey, suggestion: string): S {
  const f = detailField(key);
  if (f.kind === 'pick') return toggleDetailItem(s, key as 'values' | 'strengths', suggestion);
  if (f.kind === 'text-add') {
    const cur = String(s.persona[key] ?? '');
    const parts = cur.split(',').map((x) => x.trim()).filter(Boolean);
    if (parts.some((x) => x.toLowerCase() === suggestion.toLowerCase())) return s;
    const next = [...parts, suggestion].join(', ');
    return next.length > f.max ? s : setDetailText(s, key, next);
  }
  return setDetailText(s, key, suggestion);
}

/** Add or remove a chip in Values or Strengths; the pick over the limit is ignored. Works for typed items too. */
export function toggleDetailItem<S extends HasPersona>(s: S, key: 'values' | 'strengths', item: string): S {
  const f = detailField(key);
  const clean = item.trim().slice(0, ITEM_MAX);
  if (!clean) return s;
  const list = s.persona[key];
  const has = list.some((x) => x.toLowerCase() === clean.toLowerCase());
  if (!has && list.length >= f.max) return s;
  const next = has ? list.filter((x) => x.toLowerCase() !== clean.toLowerCase()) : [...list, clean];
  return { ...s, persona: { ...s.persona, [key]: next } };
}

export function detailFilled(p: PersonaDetails, key: DetailKey): boolean {
  const v = p[key];
  return Array.isArray(v) ? v.length > 0 : v.trim().length > 0;
}

export const detailsFilledCount = (p: PersonaDetails) => DETAIL_KEYS.filter((k) => detailFilled(p, k)).length;

/** What to show on the closed row of a field. */
export function detailSummary(p: PersonaDetails, key: DetailKey): string {
  const v = p[key];
  return Array.isArray(v) ? v.join(', ') : v.trim();
}
