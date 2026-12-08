// Changing the folder list: add, delete, reorder, and move workouts around.
// These only change the data (no screens), so they can be tested on their own.
//
// The open folder is remembered by its position (data.openFolderIndex), so every
// change that shifts positions has to fix that number too. That is done here.

export function addFolder(data, name) {
  data.folders.push({ name, workouts: [] });
  data.openFolderIndex = data.folders.length - 1;
  return data.openFolderIndex;
}

/** Swaps a folder with its neighbour. direction: -1 = up, 1 = down. Returns false at the ends. */
export function moveFolder(data, index, direction) {
  const target = index + direction;
  if (!data.folders[index] || !data.folders[target]) return false;

  [data.folders[index], data.folders[target]] = [data.folders[target], data.folders[index]];
  if (data.openFolderIndex === index) data.openFolderIndex = target;
  else if (data.openFolderIndex === target) data.openFolderIndex = index;
  return true;
}

/** Removes a folder and its workouts (History is kept). Stops a running workout that lived in it. */
export function deleteFolder(data, index) {
  const [removed] = data.folders.splice(index, 1);
  if (!removed) return false;

  const session = data.activeSession;
  if (session && removed.workouts.some(workout => workout.id === session.workoutId)) data.activeSession = null;

  if (data.openFolderIndex === index) data.openFolderIndex = null;
  else if (data.openFolderIndex > index) data.openFolderIndex -= 1;
  return true;
}

/** Moves a workout to the end of another folder and opens that folder. */
export function moveWorkoutToFolder(data, workoutId, targetIndex) {
  const target = data.folders[targetIndex];
  const source = data.folders.find(folder => folder.workouts.some(workout => workout.id === workoutId));
  if (!target || !source || source === target) return false;

  const workout = source.workouts.find(candidate => candidate.id === workoutId);
  source.workouts = source.workouts.filter(candidate => candidate !== workout);
  target.workouts.push(workout);
  data.openFolderIndex = targetIndex;
  return true;
}

/** Swaps a workout with its neighbour inside its folder. direction: -1 = up, 1 = down. */
export function moveWorkoutInFolder(folder, workoutId, direction) {
  const from = folder.workouts.findIndex(workout => workout.id === workoutId);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= folder.workouts.length) return false;

  [folder.workouts[from], folder.workouts[to]] = [folder.workouts[to], folder.workouts[from]];
  return true;
}
