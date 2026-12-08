// The rule that decides your next weight. Kept apart from the screen code
// so it can be tested on its own.
//
//   Hit the TOP of the rep range on every set, two workouts in a row  -> weight goes up
//   Miss the BOTTOM of the rep range, two workouts in a row           -> weight drops 10%

import { repRangeTop, repRangeBottom, roundToHalf } from './utils.js';

/**
 * Updates one exercise after a finished workout.
 * `doneSets` are the sets that were ticked: { kg, reps, warmup }.
 *
 * Returns what changes for next time, or null when nothing does:
 *   { type: 'increase', name, from, to, reason }   the weight went up
 *   { type: 'decrease', name, from, to, reason }   the weight dropped 10%
 *   { type: 'ready',    name, from, to, reason }   the top of the range was hit twice, but this
 *                                                  exercise has no weight jump (pull-ups, planks),
 *                                                  so the app can only tell you it is time to progress
 */
export function updateExerciseAfterWorkout(exercise, doneSets) {
  const workingSets = doneSets.filter(set => !set.warmup);
  if (!workingSets.length) return null;

  exercise.lastSets = doneSets.map(set => ({ kg: set.kg || 0, reps: set.reps || 0 }));

  const lastWorkingSet = workingSets[workingSets.length - 1];
  if (lastWorkingSet.kg) exercise.weight = lastWorkingSet.kg;   // follow what you actually lifted
  const liftedWeight = exercise.weight;

  const hitTheTop = workingSets.length >= exercise.sets
    && workingSets.every(set => set.reps >= repRangeTop(exercise.repRange));
  const missedTheBottom = workingSets.some(set => set.reps < repRangeBottom(exercise.repRange));

  exercise.hitStreak = hitTheTop ? (exercise.hitStreak || 0) + 1 : 0;
  exercise.missStreak = missedTheBottom ? (exercise.missStreak || 0) + 1 : 0;

  if (exercise.hitStreak >= 2) {
    exercise.hitStreak = 0;
    if (exercise.increment > 0) {
      exercise.weight = roundToHalf(exercise.weight + exercise.increment);
      return {
        type: 'increase', name: exercise.name, from: liftedWeight, to: exercise.weight,
        reason: 'You hit the top of the rep range two workouts in a row.',
      };
    }
    return {
      type: 'ready', name: exercise.name, from: liftedWeight, to: liftedWeight,
      reason: 'You hit the top of the rep range two workouts in a row. Add weight or try a harder variation.',
    };
  }

  if (exercise.missStreak >= 2 && exercise.weight > 0) {
    exercise.weight = roundToHalf(exercise.weight * 0.9);
    exercise.missStreak = 0;
    return {
      type: 'decrease', name: exercise.name, from: liftedWeight, to: exercise.weight,
      reason: 'You missed the bottom of the rep range two workouts in a row, so the weight drops 10%.',
    };
  }
  return null;
}
