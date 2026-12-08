// The app's memory.
//   state.data          everything that is saved on the phone
//   state.openWorkoutId, mealFilter, backupSelection   things that only matter right now
//
// Other files import `state` and read or change state.data, then call saveData().

import { migrateData, isNewerVersion, fillMissingParts } from './migrate.js';
import { createExampleData } from './example-data.js';
import { showSaveWarning } from './ui.js';

export const STORAGE_KEY = 'back-to-fit-data';
// Where the app saved data before version 0.5. It is only ever READ, never deleted,
// so the old copy stays on the phone as a safety net.
export const OLD_STORAGE_KEY = 'btf2';

export const state = {
  data: null,
  openWorkoutId: null,   // which workout screen is showing (null = the folder list)
  mealFilter: 'All',     // selected meal tag chip
  saveBlocked: false,    // true when the saved data is from a newer app version: nothing is saved, so it stays safe
  backupSelection: { folders: true, history: true, meals: true, shoppingList: true, bodyweight: true },
};

function readSavedJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch (error) {
    return null;
  }
}

/** Reads the saved data, converting it if it is in the old format. */
export function loadData() {
  const saved = readSavedJson(STORAGE_KEY);
  if (saved && typeof saved === 'object') {
    if (isNewerVersion(saved)) {
      state.saveBlocked = true;   // not ours to touch: saving now would erase it
      return createExampleData();
    }
    return fillMissingParts(migrateData(saved));
  }

  const oldSave = readSavedJson(OLD_STORAGE_KEY);
  if (oldSave && typeof oldSave === 'object') return fillMissingParts(migrateData(oldSave));

  return createExampleData();
}

/** Saves everything. Returns false (and shows a warning) when the phone refuses. */
export function saveData() {
  if (state.saveBlocked) return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
    return true;
  } catch (error) {
    console.warn('Could not save data', error);
    if (typeof document !== 'undefined') showSaveWarning();
    return false;
  }
}

/** Looks a workout up by id. Returns { folder, workout }, or {} when it is gone. */
export function findWorkout(workoutId) {
  for (const folder of state.data.folders) {
    const workout = folder.workouts.find(candidate => candidate.id === workoutId);
    if (workout) return { folder, workout };
  }
  return {};
}
