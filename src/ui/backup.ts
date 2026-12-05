// Backup: everything is stored on this device only (localStorage). Export makes a JSON file; import puts it back.
const PREFIX = 'stardust-quest';
const GAME_KEY = 'stardust-quest:v1';

export interface BackupFile { app: 'stardust-quest'; version: 1; exportedAt: string; data: Record<string, string> }

export function makeBackup(now = new Date()): BackupFile {
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(PREFIX)) data[k] = localStorage.getItem(k) ?? '';
  }
  return { app: 'stardust-quest', version: 1, exportedAt: now.toISOString(), data };
}

export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `stardust-quest-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

/** Check a backup file. Returns a plain-words problem, or null when it looks right. */
export function checkBackup(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object') return "That file isn't a Stardust Quest backup.";
  const b = raw as Partial<BackupFile>;
  if (b.app !== 'stardust-quest' || !b.data || typeof b.data !== 'object') return "That file isn't a Stardust Quest backup.";
  const game = (b.data as Record<string, unknown>)[GAME_KEY];
  if (typeof game !== 'string') return 'That backup has no game progress in it.';
  try {
    const g = JSON.parse(game);
    if (g?.version !== 1 || !g.day || !g.tools) return "That backup's game progress looks damaged.";
  } catch {
    return "That backup's game progress looks damaged.";
  }
  return null;
}

/** Replace this device's saved data with the backup. Only stardust-quest keys are touched. */
export function restoreBackup(b: BackupFile): void {
  const old: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(PREFIX)) old.push(k);
  }
  for (const k of old) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(b.data)) if (k.startsWith(PREFIX) && typeof v === 'string') localStorage.setItem(k, v);
}
