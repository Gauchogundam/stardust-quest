// Skin registry. Every folder under src/skins/<id>/ with an index.ts that default-exports a Skin
// is picked up automatically. To add a skin: copy src/skins/magic to src/skins/<new-id>, edit it.
import type { Skin } from './types';

const modules = import.meta.glob<{ default: Skin }>('./*/index.ts*', { eager: true });

export const skins: Record<string, Skin> = {};
for (const mod of Object.values(modules)) skins[mod.default.id] = mod.default;

export const DEFAULT_SKIN_ID = 'magic';

export function getSkin(id: string): Skin {
  return skins[id] ?? skins[DEFAULT_SKIN_ID];
}

export type { Skin } from './types';
