// Backup: export chosen parts of your data to a file, and import a file
// by ADDING what is missing (nothing is ever overwritten or deleted).

import { state, saveData } from './state.js';
import { createId, sameText, toDateKey, toFiniteNumber } from './utils.js';
import { MEAL_TAGS, DUPLICATE_WINDOW_MS } from './constants.js';
import { migrateData, isNewerVersion, CURRENT_VERSION } from './migrate.js';
import { renderScreen } from './navigation.js';

// The buttons in the Backup card. `key` is the name of the part inside state.data.
export const BACKUP_PARTS = [
  { key: 'folders', label: 'Workouts' },
  { key: 'history', label: 'History' },
  { key: 'meals', label: 'Meals' },
  { key: 'shoppingList', label: 'Shoplist' },
  { key: 'bodyweight', label: 'Bodyweight' },
];

const selectedKeys = () => BACKUP_PARTS
  .map(part => part.key)
  .filter(key => state.backupSelection[key]);

// A file saying "1000000000 sets" would freeze the workout screen, so sets are capped.
const MAX_IMPORTED_SETS = 20;

const summaryLine = (label, added, skipped) =>
  `${label}: ${added} added${skipped ? `, ${skipped} skipped` : ''}`;

/* ==========================================================================
   Export
   ========================================================================== 
*/

export function exportSelectedData() {
  const keys = selectedKeys();
  if (!keys.length) return alert('Select at least one thing to export.');

  const backup = { app: 'back-to-fit', version: CURRENT_VERSION, exportedAt: Date.now() };
  keys.forEach(key => { backup[key] = state.data[key]; });
  if (keys.includes('shoppingList')) backup.currency = state.data.currency;

  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }));
  link.download = 'back-to-fit-' + toDateKey(Date.now()) + '.json';
  link.click();
}

/* ==========================================================================
   Import
   ========================================================================== 
*/

export function importBackupFile(file) {
  file.text().then(text => {
    let parsed = null;
    try { parsed = JSON.parse(text); } catch (error) { /* handled below */ }
    if (isNewerVersion(parsed)) {
      return alert('That backup was made by a newer version of Back to Fit. Update the app first, then import it again.');
    }

    let backup = null;
    try { backup = migrateData(parsed); } catch (error) { /* handled below */ }

    const hasAnyPart = backup && BACKUP_PARTS.some(part => Array.isArray(backup[part.key]));
    if (!hasAnyPart) return alert('That file is not a Back to Fit backup.');

    const keys = selectedKeys().filter(key => Array.isArray(backup[key]));
    if (!keys.length) return alert('The file has nothing that matches your selection.');

    // Take over the file's currency only when your own list is still empty
    if (keys.includes('shoppingList') && !state.data.shoppingList.length && backup.currency) {
      state.data.currency = backup.currency;
    }

    const report = [];
    if (keys.includes('folders')) report.push(mergeWorkouts(backup.folders));
    if (keys.includes('history')) report.push(mergeHistory(backup.history));
    if (keys.includes('meals')) report.push(mergeMeals(backup.meals));
    if (keys.includes('shoppingList')) report.push(mergeShoppingList(backup.shoppingList));
    if (keys.includes('bodyweight')) report.push(mergeBodyweight(backup.bodyweight));

    saveData();
    renderScreen('progress');
    alert('Import finished\n\n' + report.join('\n'));
  });
}

/* ----- Cleaning. A backup file is not trusted: only plain strings and numbers get through. ----- */

/** Sets of one exercise: numbers only (kg and reps can never carry text or markup). */
export function sanitizeSets(sets, { withWarmupFlag = true } = {}) {
  if (!Array.isArray(sets)) return [];
  return sets
    .filter(set => set && typeof set === 'object')
    .map(set => {
      const clean = { kg: Math.max(0, toFiniteNumber(set.kg)), reps: Math.max(0, toFiniteNumber(set.reps)) };
      if (withWarmupFlag) clean.warmup = Boolean(set.warmup);
      return clean;
    });
}

/** One finished workout, rebuilt from scratch with only the fields the app uses. Returns null when unusable. */
export function sanitizeHistoryEntry(entry) {
  if (!entry || typeof entry !== 'object' || !Array.isArray(entry.exercises)) return null;
  if (!Number.isFinite(entry.startedAt) || !Number.isFinite(entry.endedAt)) return null;

  return {
    id: String(entry.id ?? '').replace(/[^\w-]/g, '') || createId(),   // letters, digits, _ and - only
    name: String(entry.name || 'Workout'),
    startedAt: entry.startedAt,
    endedAt: Math.max(entry.endedAt, entry.startedAt),
    volume: Math.max(0, toFiniteNumber(entry.volume)),
    exercises: entry.exercises
      .filter(exercise => exercise && typeof exercise === 'object')
      .map(exercise => ({ name: String(exercise.name || 'Exercise'), sets: sanitizeSets(exercise.sets) }))
      .filter(exercise => exercise.sets.length),
  };
}

/* ----- The merge functions. Each returns a one-line summary. ----- */

/** Folders are matched by name (or position). A workout is skipped when you already
 *  have one with the same name and the same exercises, and added as "(imported)"
 *  when only the name matches. 
 */
export function mergeWorkouts(importedFolders) {
  const exerciseSignature = exercises => exercises.map(exercise => String(exercise.name).trim().toLowerCase()).join('|');
  let added = 0;
  let skipped = 0;

  importedFolders.forEach((importedFolder, index) => {
    if (!importedFolder || !Array.isArray(importedFolder.workouts)) return;
    let target = state.data.folders.find(folder => sameText(folder.name, importedFolder.name))
      || state.data.folders[index]
      || state.data.folders[0];
    if (!target) {   // you deleted every folder: bring the file's folder along
      target = { name: String(importedFolder.name || 'Folder 1'), workouts: [] };
      state.data.folders.push(target);
    }

    importedFolder.workouts.forEach(workout => {
      if (!workout || !workout.name || !Array.isArray(workout.exercises)) return;

      const exercises = workout.exercises.filter(exercise => exercise && exercise.name).map(exercise => ({
        id: createId(),
        name: String(exercise.name),
        sets: Math.min(MAX_IMPORTED_SETS, Math.max(1, Math.round(toFiniteNumber(exercise.sets) || 3))),
        repRange: String(exercise.repRange || '8-10'),
        weight: Math.max(0, toFiniteNumber(exercise.weight)),
        increment: Math.max(0, toFiniteNumber(exercise.increment)),
        restSeconds: Math.max(0, toFiniteNumber(exercise.restSeconds)) || 90,
        hitStreak: Math.max(0, toFiniteNumber(exercise.hitStreak)),
        missStreak: Math.max(0, toFiniteNumber(exercise.missStreak)),
        lastSets: Array.isArray(exercise.lastSets) ? sanitizeSets(exercise.lastSets, { withWarmupFlag: false }) : null,
      }));

      const sameNamed = target.workouts.filter(existing =>
        sameText(existing.name, workout.name) || sameText(existing.name, workout.name + ' (imported)'));
      if (sameNamed.some(existing => exerciseSignature(existing.exercises) === exerciseSignature(exercises))) {
        skipped++;   // you already have this exact workout
        return;
      }

      const nameTaken = target.workouts.some(existing => sameText(existing.name, workout.name));
      target.workouts.push({ id: createId(), name: nameTaken ? workout.name + ' (imported)' : workout.name, exercises });
      added++;
    });
  });
  return summaryLine('Workouts', added, skipped);
}

/** A workout is a duplicate when its id is already in your history, or when you already
 *  have a workout that started within 30 minutes of it (DUPLICATE_WINDOW_MS). */
export function mergeHistory(importedEntries) {
  const history = state.data.history;
  const knownIds = new Set(history.map(entry => entry.id));
  const startsNearby = startedAt =>
    history.some(entry => Math.abs(entry.startedAt - startedAt) <= DUPLICATE_WINDOW_MS);
  let added = 0;

  importedEntries.forEach(importedEntry => {
    const entry = sanitizeHistoryEntry(importedEntry);
    if (!entry || knownIds.has(entry.id) || startsNearby(entry.startedAt)) return;

    history.push(entry);
    knownIds.add(entry.id);
    added++;
  });
  history.sort((a, b) => b.startedAt - a.startedAt);   // newest first
  return summaryLine('History', added, importedEntries.length - added);
}

/** A meal is a duplicate when you already have one with the same title. */
export function mergeMeals(importedMeals) {
  let added = 0;
  importedMeals.forEach(meal => {
    if (!meal || !meal.name || state.data.meals.some(existing => sameText(existing.name, meal.name))) return;
    state.data.meals.push({
      id: createId(),
      name: String(meal.name),
      description: String(meal.description || ''),
      tag: MEAL_TAGS.includes(meal.tag) ? meal.tag : 'Lunch',
      calories: Math.max(0, toFiniteNumber(meal.calories)),
      protein: Math.max(0, toFiniteNumber(meal.protein)),
      details: String(meal.details || ''),
    });
    added++;
  });
  return summaryLine('Meals', added, importedMeals.length - added);
}

/** An item is a duplicate when you already have one with the same name. Imported items arrive unchecked. */
export function mergeShoppingList(importedItems) {
  let added = 0;
  importedItems.forEach(item => {
    if (!item || !item.name || state.data.shoppingList.some(existing => sameText(existing.name, item.name))) return;
    state.data.shoppingList.push({ id: createId(), name: String(item.name), price: Math.max(0, toFiniteNumber(item.price)), checked: false });
    added++;
  });
  return summaryLine('Shoplist', added, importedItems.length - added);
}

/** A weigh-in is a duplicate when you already logged that date. Your own value wins. */
export function mergeBodyweight(importedEntries) {
  const loggedDates = new Set(state.data.bodyweight.map(entry => entry.date));
  let added = 0;

  importedEntries.forEach(entry => {
    const isValid = entry && /^\d{4}-\d{2}-\d{2}$/.test(entry.date) && toFiniteNumber(entry.weight) > 0;
    if (!isValid || loggedDates.has(entry.date)) return;
    state.data.bodyweight.push({ date: entry.date, weight: toFiniteNumber(entry.weight) });
    loggedDates.add(entry.date);
    added++;
  });
  state.data.bodyweight.sort((a, b) => a.date.localeCompare(b.date));
  return summaryLine('Bodyweight', added, importedEntries.length - added);
}
