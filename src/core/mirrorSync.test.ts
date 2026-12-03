import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildActions, flattenAny, flattenApiPage } from '../../scripts/mirror-actions-lib.mjs';
import { MIRROR_ACTIONS } from './mirror';

const rows = JSON.parse(readFileSync('scripts/fixtures/mirror-connector-rows.json', 'utf8'));

describe('sync script (Notion rows to app JSON)', () => {
  it('connector rows become the bundled JSON exactly', () => {
    const actions = buildActions(flattenAny(rows));
    expect(actions.map(({ id, text, stage, mode, feelings, order }) => ({ id, text, stage, mode, feelings, order }))).toEqual(MIRROR_ACTIONS);
    expect(actions).toHaveLength(17);
  });
  it('public API page shape gives the same result', () => {
    const page = {
      id: '42b35102-3fa2-81cf-b8cf-f7a2af553000',
      properties: {
        Action: { title: [{ plain_text: 'Wear {feeling}' }] },
        Stage: { number: 2 },
        Mode: { select: { name: 'Just this stage' } },
        Feeling: { multi_select: [{ name: 'Overwhelm' }] },
        Active: { checkbox: true },
        Order: { number: 3 },
        Notes: { rich_text: [] },
      },
    };
    expect(buildActions([flattenApiPage(page)])).toEqual([{ id: 'a2af553000', text: 'Wear {feeling}', stage: 2, mode: 'stage', feelings: ['overwhelm'], order: 3 }]);
  });
  it('skips inactive rows, empty text and rows without a stage; sorts by stage then order', () => {
    const base = { id: 'x', action: 'a', stage: 1, mode: 'Stays on', feelings: [] as string[], active: true, order: 1, notes: '' };
    const out = buildActions([
      { ...base, id: '3', stage: 2, order: 1 },
      { ...base, id: '2', order: 2 },
      { ...base, id: '1', order: 1 },
      { ...base, id: 'off', active: false },
      { ...base, id: 'blank', action: '  ' },
      { ...base, id: 'nostage', stage: null },
    ]);
    expect(out.map((a) => a.id)).toEqual(['1', '2', '3']);
  });
});
