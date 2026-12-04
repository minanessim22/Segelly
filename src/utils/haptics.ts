/**
 * Small, optional haptic confirmation for native-feeling primary interactions.
 * Android browsers expose the Vibration API; iOS simply ignores it.
 */
export function tapFeedback(duration = 8): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(duration);
    }
  } catch {
    // Vibration is a progressive enhancement.
  }
}
