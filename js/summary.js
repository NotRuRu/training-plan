// The popup after you finish a workout: time, volume, new personal bests and
// what changes for next time. buildSummary is plain data (testable); the popup is below it.

import { saveData } from './state.js';
import { escapeHtml, formatDuration, formatVolume, sameText } from './utils.js';
import { createModal, isCloseClick, showForm } from './ui.js';

/* ==========================================================================
   The numbers
   ========================================================================== 
*/

/** Estimated one-rep max (Epley formula). Lets 60 kg x 6 and 65 kg x 3 be compared fairly. */
export const estimateOneRepMax = (kg, reps) => (reps <= 1 ? kg : kg * (1 + reps / 30));

const strength = set => (set.kg > 0 ? estimateOneRepMax(set.kg, set.reps) : 0);

/** Is set `a` better than set `b`? Weighted sets compare by estimated max. For bodyweight sets (0 kg) more reps win. */
function beats(a, b) {
  if (!b) return true;
  if (strength(a) !== strength(b)) return strength(a) > strength(b);
  return strength(a) === 0 && a.reps > b.reps;
}

/**
 * entry:           the finished workout, as saved in History
 * previousHistory: History from BEFORE this workout (a first-ever exercise is not a "personal best")
 * changes:         what updateExerciseAfterWorkout returned for each exercise that changes
 */
export function buildSummary(entry, previousHistory, changes = []) {
  const personalBests = [];

  entry.exercises.forEach(exercise => {
    const todaysSets = exercise.sets.filter(set => !set.warmup);
    const todaysBest = todaysSets.reduce((best, set) => (beats(set, best) ? set : best), null);
    if (!todaysBest) return;

    let earlierBest = null;
    let doneBefore = false;
    previousHistory.forEach(old => old.exercises.forEach(oldExercise => {
      if (!sameText(oldExercise.name, exercise.name)) return;
      oldExercise.sets.filter(set => !set.warmup).forEach(set => {
        doneBefore = true;
        if (beats(set, earlierBest)) earlierBest = set;
      });
    }));

    if (doneBefore && beats(todaysBest, earlierBest)) {
      personalBests.push({ name: exercise.name, kg: todaysBest.kg, reps: todaysBest.reps });
    }
  });

  const setCount = entry.exercises.reduce((sum, exercise) => sum + exercise.sets.filter(set => !set.warmup).length, 0);
  return {
    name: entry.name,
    durationMs: entry.endedAt - entry.startedAt,
    volume: entry.volume,
    setCount,
    personalBests,
    changes,
  };
}

/* ==========================================================================
   The popup
   ========================================================================== 
*/

const kgLabel = kg => (kg ? `${kg} kg` : 'Bodyweight');

/** "30 kg → 32.5 kg". For "ready" with no weight chosen yet there is no arrow to show. */
function describeChange(change) {
  if (change.type === 'ready' && !change.exercise.weight) return 'Ready to progress';
  return `${kgLabel(change.from)} → ${kgLabel(change.exercise.weight)}`;
}

function renderChange(change, index) {
  return `
    <div class="summary-change">
      <div class="summary-row">
        <span>${escapeHtml(change.name)}</span>
        <b class="summary-change-text">${escapeHtml(describeChange(change))}</b>
      </div>
      <p class="summary-note">${escapeHtml(change.reason)}</p>
      <button class="button-link" data-action="change-weight" data-change-index="${index}">Change</button>
    </div>`;
}

export function showSummaryPopup(summary) {
  const duration = summary.durationMs > 0 ? formatDuration(summary.durationMs) : '–';
  const volume = summary.volume > 0 ? formatVolume(summary.volume) : '–';

  const personalBests = summary.personalBests.length ? `
    <div class="summary-section">
      <h3>New personal bests</h3>
      ${summary.personalBests.map(best => `
        <div class="summary-row">
          <span>${escapeHtml(best.name)}</span>
          <b>${best.kg ? escapeHtml(best.kg) + ' kg' : 'BW'} × ${escapeHtml(best.reps)}</b>
        </div>`).join('')}
      <p class="summary-note">Ranked by estimated one-rep max.</p>
    </div>` : '';

  const changes = summary.changes.length ? `
    <div class="summary-section">
      <h3>Next time</h3>
      ${summary.changes.map(renderChange).join('')}
    </div>` : '';

  const { backdrop, close } = createModal(`
    <div class="popup-header">
      <span class="popup-header-spacer"></span>
      <h2>Workout complete</h2>
      <span class="popup-header-spacer"></span>
    </div>
    <p class="summary-subtitle">${escapeHtml(summary.name)}</p>
    <div class="stats-row">
      <div class="stat"><span class="stat-value">${escapeHtml(duration)}</span><span class="stat-label">Time</span></div>
      <div class="stat"><span class="stat-value">${escapeHtml(volume)}</span><span class="stat-label">Volume (kg)</span></div>
      <div class="stat"><span class="stat-value">${summary.setCount}</span><span class="stat-label">Sets</span></div>
    </div>
    ${personalBests}
    ${changes}
    <button class="button-primary" data-action="close">Done</button>`);

  backdrop.onclick = event => {
    if (isCloseClick(event, backdrop)) return close();

    const button = event.target.closest('[data-action="change-weight"]');
    if (!button) return;
    const change = summary.changes[Number(button.dataset.changeIndex)];
    const row = button.closest('.summary-change');
    showForm({
      title: change.name,
      fields: [{ name: 'weight', label: 'Weight for next time (kg, 0 = bodyweight)', type: 'number', value: change.exercise.weight }],
      onSave: values => {
        change.exercise.weight = Math.max(0, values.weight);
        saveData();
        row.querySelector('.summary-change-text').textContent = describeChange(change);
      },
    });
  };
}
