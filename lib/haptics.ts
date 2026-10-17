/** Tiny vibration cues for touch interactions. `navigator.vibrate` only exists on
 * Android browsers — iOS Safari and desktops silently ignore these. */
function vibrate(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(pattern);
  }
}

export const haptics = {
  tap: () => vibrate(8),
  success: () => vibrate([10, 40, 10]),
  warning: () => vibrate(25),
};
