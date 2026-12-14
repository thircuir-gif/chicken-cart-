/** Phones and tablets: detection, vibration, and the shape of an on-screen pad the input can read. */

/** True on touch-first devices; `?touch=1` / `?touch=0` overrides. */
export function isTouchDevice(
  search: string = typeof location !== 'undefined' ? location.search : '',
  coarse: () => boolean = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches,
): boolean {
  const o = new URLSearchParams(search).get('touch');
  if (o === '1') return true;
  if (o === '0') return false;
  return coarse();
}

/** Buzz the phone briefly where the browser allows it (Android); silently nothing elsewhere (iPhone Safari). */
export function vibrate(ms: number): void {
  try {
    const n = typeof navigator !== 'undefined' ? (navigator as Navigator & { vibrate?: (p: number) => boolean }) : null;
    n?.vibrate?.(ms);
  } catch { /* not allowed */ }
}

export type TouchState = { left: boolean; right: boolean; brake: boolean; drift: boolean; look: boolean };

/** What the input reads from an on-screen pad (player 1 only). */
export interface TouchSource {
  readonly state: TouchState;
  takeItem(): boolean;
  takeView(): boolean;
}
