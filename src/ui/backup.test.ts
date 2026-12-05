import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createInitialState } from '../core';
import { backupFileName, checkBackup, makeBackup, restoreBackup } from './backup';

const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() { return mem.size; },
    key: (i: number) => [...mem.keys()][i] ?? null,
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
  } as Storage;
});
afterEach(() => { delete (globalThis as { localStorage?: Storage }).localStorage; });

describe('backup export and import', () => {
  it('exports only stardust-quest keys and restores them', () => {
    mem.set('stardust-quest:v1', JSON.stringify(createInitialState('2026-12-05')));
    mem.set('stardust-quest-geo-v1', '{"lat":50.4}');
    mem.set('other-app', 'x');
    const b = makeBackup(new Date('2026-12-05T10:00:00'));
    expect(Object.keys(b.data).sort()).toEqual(['stardust-quest-geo-v1', 'stardust-quest:v1']);
    expect(checkBackup(JSON.parse(JSON.stringify(b)))).toBeNull();
    mem.clear();
    mem.set('stardust-quest-notify-v1', 'old');
    mem.set('other-app', 'keep');
    restoreBackup(b);
    expect(mem.get('stardust-quest-geo-v1')).toBe('{"lat":50.4}');
    expect(mem.has('stardust-quest-notify-v1')).toBe(false);
    expect(mem.get('other-app')).toBe('keep');
    expect(backupFileName(new Date('2026-12-05T10:00:00'))).toBe('stardust-quest-backup-2026-12-05.json');
  });
  it('rejects files that are not a backup, in plain words', () => {
    expect(checkBackup({})).toMatch(/isn't a Stardust Quest backup/);
    expect(checkBackup({ app: 'stardust-quest', data: {} })).toMatch(/no game progress/);
    expect(checkBackup({ app: 'stardust-quest', data: { 'stardust-quest:v1': '{bad' } })).toMatch(/damaged/);
  });
});
