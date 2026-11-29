// Muscle list, starter exercise library, default settings. Spec §8.

export const MUSCLES = [
  'Chest', 'Front Delts', 'Side Delts', 'Rear Delts', 'Lats/Upper Back', 'Traps', 'Lower Back',
  'Biceps', 'Triceps', 'Forearms', 'Abs', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Adductors',
];

const ex = (id, name, primaryMuscle, secondaryMuscles = [], isBodyweight = false) =>
  ({ id, name, primaryMuscle, secondaryMuscles, isBodyweight, archived: false });

export const STARTER_EXERCISES = [
  // Chest
  ex('bench-press', 'Bench Press', 'Chest', ['Triceps', 'Front Delts']),
  ex('incline-bench-press', 'Incline Bench Press', 'Chest', ['Front Delts', 'Triceps']),
  ex('db-bench-press', 'Dumbbell Bench Press', 'Chest', ['Triceps', 'Front Delts']),
  ex('incline-db-press', 'Incline Dumbbell Press', 'Chest', ['Front Delts', 'Triceps']),
  ex('cable-fly', 'Cable Fly', 'Chest', ['Front Delts']),
  ex('machine-chest-press', 'Machine Chest Press', 'Chest', ['Triceps', 'Front Delts']),
  ex('push-up', 'Push-Up', 'Chest', ['Triceps', 'Front Delts'], true),
  ex('dip', 'Dip', 'Chest', ['Triceps', 'Front Delts'], true),
  // Shoulders
  ex('overhead-press', 'Overhead Press', 'Front Delts', ['Triceps', 'Side Delts']),
  ex('db-shoulder-press', 'Dumbbell Shoulder Press', 'Front Delts', ['Triceps', 'Side Delts']),
  ex('lateral-raise', 'Lateral Raise', 'Side Delts'),
  ex('cable-lateral-raise', 'Cable Lateral Raise', 'Side Delts'),
  ex('rear-delt-fly', 'Rear Delt Fly', 'Rear Delts', ['Traps']),
  ex('face-pull', 'Face Pull', 'Rear Delts', ['Traps']),
  // Back
  ex('pull-up', 'Pull-Up', 'Lats/Upper Back', ['Biceps'], true),
  ex('chin-up', 'Chin-Up', 'Lats/Upper Back', ['Biceps'], true),
  ex('lat-pulldown', 'Lat Pulldown', 'Lats/Upper Back', ['Biceps']),
  ex('barbell-row', 'Barbell Row', 'Lats/Upper Back', ['Biceps', 'Rear Delts', 'Lower Back']),
  ex('db-row', 'Dumbbell Row', 'Lats/Upper Back', ['Biceps', 'Rear Delts']),
  ex('seated-cable-row', 'Seated Cable Row', 'Lats/Upper Back', ['Biceps', 'Rear Delts']),
  ex('chest-supported-row', 'Chest-Supported Row', 'Lats/Upper Back', ['Biceps', 'Rear Delts']),
  ex('shrug', 'Shrug', 'Traps', ['Forearms']),
  ex('deadlift', 'Deadlift', 'Lower Back', ['Glutes', 'Hamstrings', 'Traps', 'Forearms']),
  ex('back-extension', 'Back Extension', 'Lower Back', ['Glutes', 'Hamstrings']),
  // Arms
  ex('barbell-curl', 'Barbell Curl', 'Biceps', ['Forearms']),
  ex('db-curl', 'Dumbbell Curl', 'Biceps', ['Forearms']),
  ex('hammer-curl', 'Hammer Curl', 'Biceps', ['Forearms']),
  ex('triceps-pushdown', 'Triceps Pushdown', 'Triceps'),
  ex('overhead-triceps-extension', 'Overhead Triceps Extension', 'Triceps'),
  ex('skull-crusher', 'Skull Crusher', 'Triceps'),
  ex('close-grip-bench', 'Close-Grip Bench Press', 'Triceps', ['Chest', 'Front Delts']),
  // Legs
  ex('back-squat', 'Back Squat', 'Quads', ['Glutes', 'Adductors', 'Lower Back']),
  ex('front-squat', 'Front Squat', 'Quads', ['Glutes', 'Abs']),
  ex('leg-press', 'Leg Press', 'Quads', ['Glutes', 'Adductors']),
  ex('bulgarian-split-squat', 'Bulgarian Split Squat', 'Quads', ['Glutes', 'Adductors']),
  ex('leg-extension', 'Leg Extension', 'Quads'),
  ex('romanian-deadlift', 'Romanian Deadlift', 'Hamstrings', ['Glutes', 'Lower Back']),
  ex('lying-leg-curl', 'Lying Leg Curl', 'Hamstrings'),
  ex('seated-leg-curl', 'Seated Leg Curl', 'Hamstrings'),
  ex('hip-thrust', 'Hip Thrust', 'Glutes', ['Hamstrings']),
  ex('adductor-machine', 'Adductor Machine', 'Adductors'),
  ex('standing-calf-raise', 'Standing Calf Raise', 'Calves'),
  ex('seated-calf-raise', 'Seated Calf Raise', 'Calves'),
  // Core
  ex('hanging-leg-raise', 'Hanging Leg Raise', 'Abs', [], true),
  ex('cable-crunch', 'Cable Crunch', 'Abs'),
];

export const DEFAULT_SETTINGS = {
  bodyweight: null,
  deloadWeightPct: 80,
  deloadSetFraction: 2 / 3,
  rpeEnabled: false,
  lastBackupAt: null,
};
