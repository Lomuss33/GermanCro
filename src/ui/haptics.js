// Short touches of the phone's motor: a tap, a right answer, a mistake.
import { prefersReducedEffects } from "./effects-preference.js";

const PATTERNS = { tap: 8, right: [14, 40, 22], wrong: [36], goal: [20, 50, 20, 50, 60] };

export function buzz(kind) {
  if (prefersReducedEffects() || !window.matchMedia?.("(pointer: coarse)").matches) return;
  try { window.navigator.vibrate?.(PATTERNS[kind]); } catch { /* Not every browser has one. */ }
}
