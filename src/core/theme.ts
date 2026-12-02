import { DAY_STARTS_HOUR, NIGHT_STARTS_HOUR } from './rules';
import type { ThemeMode, ThemeOverride } from './types';

/** Day or night look for a local hour (0-23), unless the tester forces one. */
export function resolveThemeMode(hour: number, override: ThemeOverride = 'auto'): ThemeMode {
  if (override !== 'auto') return override;
  return hour >= DAY_STARTS_HOUR && hour < NIGHT_STARTS_HOUR ? 'day' : 'night';
}
