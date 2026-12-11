export const storageKey = 'festival-clock.harbor-sound-2027.v1';
const zones = new Set(['festival', 'local', 'utc']);

export function readPreferences(serialized, validIds) {
  try {
    const value = JSON.parse(serialized);
    if (value?.version === 1) {
      return {
        zone: zones.has(value.zone) ? value.zone : 'festival',
        saved: new Set(Array.isArray(value.saved) ? value.saved.filter((id) => validIds.has(id)) : []),
      };
    }
  } catch {
    // Treat inaccessible or malformed data as a fresh plan.
  }
  return { zone: 'festival', saved: new Set() };
}

export function serializePreferences({ zone, saved }) {
  return JSON.stringify({ version: 1, zone, saved: [...saved] });
}

export function resolveZone(choice, festival, local = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  if (choice === 'utc') return 'UTC';
  if (choice === 'local' && local) return local;
  return festival;
}
