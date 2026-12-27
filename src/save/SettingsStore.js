const KEY = 'west-up-village.settings';
const VERSION = 1;

export const DEFAULT_SETTINGS = Object.freeze({
  version: VERSION,
  quality: null, // null = detect from the device
  sensitivity: 1,
  showStats: false,
  timeMode: 'cycle',
});

function sanitize(data) {
  const sensitivity = Number(data.sensitivity);
  return {
    version: VERSION,
    quality: ['low', 'medium', 'high', 'ultra'].includes(data.quality) ? data.quality : null,
    sensitivity: sensitivity >= 0.4 && sensitivity <= 2 ? sensitivity : 1,
    showStats: data.showStats === true,
    timeMode: ['cycle', 'morning', 'noon', 'evening', 'night'].includes(data.timeMode) ? data.timeMode : 'cycle',
  };
}

/** Browser storage can be blocked or throw; callers always get usable settings. */
export function getStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadSettings(storage) {
  try {
    const data = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (!data || data.version !== VERSION) return { ...DEFAULT_SETTINGS };
    return sanitize(data);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(storage, settings) {
  try {
    storage?.setItem(KEY, JSON.stringify(sanitize(settings)));
    return Boolean(storage);
  } catch {
    return false;
  }
}
