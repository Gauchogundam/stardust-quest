export interface FlatRow { id: string; action: string; stage: number | null; mode: string; feelings: string[]; active: boolean; order: number; notes: string }
export interface SyncedAction { id: string; text: string; stage: number; mode: 'stays' | 'stage'; feelings: string[]; order: number }
export function flattenApiPage(page: unknown): FlatRow;
export function flattenConnectorRow(row: unknown): FlatRow;
export function flattenAny(raw: unknown): FlatRow[];
export function buildActions(rows: FlatRow[]): SyncedAction[];
export function buildFile(actions: SyncedAction[], source: string, syncedAt: string): { source: string; syncedAt: string; actions: SyncedAction[] };
