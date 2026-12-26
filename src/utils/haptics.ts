export type HapticKind =
  | 'hit'
  | 'crit'
  | 'dash'
  | 'parry'
  | 'canister'
  | 'ego'
  | 'hurt'
  | 'bossPhase'
  | 'ui';

const HAPTIC_PATTERNS: Record<HapticKind, number | number[]> = {
  hit: 8,
  crit: 14,
  dash: 10,
  parry: [14, 22, 18],
  canister: [22, 16, 28],
  hurt: 36,
  bossPhase: [24, 28, 34],
  ego: [28, 22, 48, 22, 58],
  ui: 6,
};

let hapticsEnabled = true;
let lastLightPulseMs = 0;

export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabled = enabled;
}

export function hapticPulse(kind: HapticKind): void {
  if (!hapticsEnabled) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  if (kind === 'hit' || kind === 'crit') {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - lastLightPulseMs < 35) return;
    lastLightPulseMs = now;
  }
  try {
    navigator.vibrate(HAPTIC_PATTERNS[kind]);
  } catch {
    // Ignore unsupported vibration API errors
  }
}
