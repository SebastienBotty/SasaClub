import type { muscles } from "./activity.ts";

type Muscle = keyof typeof muscles;

const groups = {
  pectoraux: [
    ["Barbell_Bench_Press_-_Medium_Grip", "Développé couché", "Barre"],
    ["Dumbbell_Bench_Press", "Développé couché avec haltères", "Haltères"],
    ["Butterfly", "Pec deck", "Machine"],
    ["Cable_Crossover", "Écarté à la poulie", "Poulie"],
    ["Pushups", "Pompes", "Poids du corps"],
  ],
  dos: [
    ["Pullups", "Tractions", "Poids du corps"],
    ["Wide-Grip_Lat_Pulldown", "Tirage vertical", "Poulie"],
    ["Seated_Cable_Rows", "Tirage horizontal", "Poulie"],
    ["Bent_Over_Barbell_Row", "Rowing barre", "Barre"],
  ],
  epaules: [
    ["Dumbbell_Shoulder_Press", "Développé épaules avec haltères", "Haltères"],
    ["Machine_Shoulder_Military_Press", "Développé épaules à la machine", "Machine"],
    ["Side_Lateral_Raise", "Élévations latérales", "Haltères"],
    ["Face_Pull", "Face pull", "Poulie"],
  ],
  biceps: [
    ["Barbell_Curl", "Curl barre", "Barre"],
    ["Hammer_Curls", "Curl marteau", "Haltères"],
    ["Cable_Preacher_Curl", "Curl au pupitre à la poulie", "Poulie"],
    ["Preacher_Curl", "Curl au pupitre avec barre", "Barre"],
  ],
  triceps: [
    ["Triceps_Pushdown", "Extension à la poulie", "Poulie"],
    ["EZ-Bar_Skullcrusher", "Barre au front", "Barre EZ"],
    ["Dips_-_Triceps_Version", "Dips triceps", "Poids du corps"],
    ["Close-Grip_Barbell_Bench_Press", "Développé couché prise serrée", "Barre"],
  ],
  abdos: [
    ["Crunches", "Crunch", "Poids du corps"],
    ["Cable_Crunch", "Crunch à la poulie", "Poulie"],
    ["Hanging_Leg_Raise", "Relevé de jambes suspendu", "Poids du corps"],
    ["Plank", "Gainage", "Poids du corps"],
  ],
  quadriceps: [
    ["Barbell_Squat", "Squat barre", "Barre"],
    ["Leg_Press", "Presse à cuisses", "Machine"],
    ["Leg_Extensions", "Leg extension", "Machine"],
    ["Dumbbell_Lunges", "Fentes avec haltères", "Haltères"],
  ],
  ischios: [
    ["Romanian_Deadlift", "Soulevé de terre roumain", "Barre"],
    ["Lying_Leg_Curls", "Leg curl allongé", "Machine"],
    ["Seated_Leg_Curl", "Leg curl assis", "Machine"],
  ],
  fessiers: [
    ["Barbell_Hip_Thrust", "Hip thrust", "Barre"],
    ["Barbell_Glute_Bridge", "Pont fessier à la barre", "Barre"],
    ["Glute_Kickback", "Extension de hanche au sol", "Poids du corps"],
    ["Single_Leg_Glute_Bridge", "Pont fessier sur une jambe", "Poids du corps"],
  ],
  mollets: [
    ["Standing_Calf_Raises", "Extensions mollets debout", "Machine"],
    ["Seated_Calf_Raise", "Extensions mollets assis", "Machine"],
    ["Barbell_Seated_Calf_Raise", "Extensions mollets assis à la barre", "Barre"],
  ],
  cardio: [
    ["Running_Treadmill", "Course sur tapis", "Tapis"],
    ["Walking_Treadmill", "Marche sur tapis", "Tapis"],
    ["Bicycling_Stationary", "Vélo d’intérieur", "Vélo"],
    ["Elliptical_Trainer", "Vélo elliptique", "Elliptique"],
    ["Rowing_Stationary", "Rameur", "Rameur"],
  ],
} satisfies Record<Muscle, string[][]>;

export const exercises = Object.entries(groups).flatMap(([muscle, entries]) =>
  entries.map(([id, name, equipment]) => ({
    id, name, equipment, muscle: muscle as Muscle,
    metric: muscle === "cardio" ? "cardio" : id === "Plank" ? "time" : "strength",
  })));

export const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
