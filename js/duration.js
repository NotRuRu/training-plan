// Works out when a workout really ended. Kept apart from the screen code so it can be tested.

import { FINISH_GRACE_MS, MAX_PLAUSIBLE_WORKOUT_MS } from './constants.js';

/**
 * startedAt:  when the first set was ticked (ms)
 * doneTimes:  when each ticked set was ticked (ms). Sets saved before this update have no time.
 * now:        the moment Finish was tapped
 *
 *  - Finish tapped soon after the last set      -> the workout ended now
 *  - Finish tapped much later (it was forgotten) -> the workout ended at the last set
 *  - Still longer than any real workout          -> the duration is unknown (0), like the CSV import
 */
export function workoutEndTime(startedAt, doneTimes, now = Date.now()) {
  const times = doneTimes.filter(Number.isFinite);
  let endedAt = now;

  if (times.length) {
    const lastSet = Math.max(...times);
    if (now - lastSet > FINISH_GRACE_MS) endedAt = lastSet;
  }
  if (endedAt - startedAt > MAX_PLAUSIBLE_WORKOUT_MS) endedAt = startedAt;
  return Math.max(endedAt, startedAt);
}
