export interface GameSettings {
  stickScale: number;
  btnScale: number;
  touchOpacity: number;
  hapticsEnabled: boolean;
  qualityMode: 'high' | 'perf';
}

const SETTINGS_STORAGE_KEY = 'between_settings_v1';

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  stickScale: 1.0,
  btnScale: 1.0,
  touchOpacity: 0.8,
  hapticsEnabled: true,
  qualityMode: 'high',
};

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function loadGameSettings(): GameSettings {
  const base: GameSettings = { ...DEFAULT_GAME_SETTINGS };
  try {
    if (typeof window === 'undefined' || !window.localStorage) return base;
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<GameSettings> | null;
    if (!parsed || typeof parsed !== 'object') return base;
    base.stickScale = clampNum(parsed.stickScale, 0.75, 1.35, base.stickScale);
    base.btnScale = clampNum(parsed.btnScale, 0.75, 1.3, base.btnScale);
    base.touchOpacity = clampNum(parsed.touchOpacity, 0.4, 1.0, base.touchOpacity);
    base.hapticsEnabled = typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : base.hapticsEnabled;
    base.qualityMode = parsed.qualityMode === 'perf' ? 'perf' : 'high';
  } catch {
    // Ignore storage read errors
  }
  return base;
}

export function saveGameSettings(settings: GameSettings): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage write errors
  }
}

export function applySettingsToDom(settings: GameSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--stick-scale', String(settings.stickScale));
  root.style.setProperty('--btn-scale', String(settings.btnScale));
  root.style.setProperty('--touch-opacity', String(settings.touchOpacity));
}
