// Spec §10: warm-ups only on the first exercise in a session for its primary muscle.
export function warmupAllowed(entries, index, exercisesById) {
  const muscle = exercisesById[entries[index]?.exerciseId]?.primaryMuscle;
  if (!muscle) return false;
  for (let i = 0; i < index; i++) {
    if (exercisesById[entries[i].exerciseId]?.primaryMuscle === muscle) return false;
  }
  return true;
}
