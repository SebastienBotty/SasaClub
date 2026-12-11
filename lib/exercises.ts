import { exercises as repdb } from "@repdb/exercises";
import type { Exercise as RepExercise } from "@repdb/exercises";
import type { muscles } from "./activity.ts";
import type { CatalogExercise, EquipmentFilter } from "./workout.ts";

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

const aliases: Record<string, string> = {
  "Barbell_Bench_Press_-_Medium_Grip": "bench-press",
  Dumbbell_Bench_Press: "db-bench-press", Butterfly: "pec-deck", Cable_Crossover: "cable-fly", Pushups: "push-up",
  Pullups: "pull-up", "Wide-Grip_Lat_Pulldown": "lat-pulldown", Seated_Cable_Rows: "seated-cable-row", Bent_Over_Barbell_Row: "barbell-row",
  Dumbbell_Shoulder_Press: "dumbbell-shoulder-press", Machine_Shoulder_Military_Press: "machine-shoulder-press",
  Side_Lateral_Raise: "lateral-raise", Face_Pull: "face-pull", Barbell_Curl: "barbell-curl", Hammer_Curls: "hammer-curl",
  Preacher_Curl: "barbell-preacher-curl", Triceps_Pushdown: "tricep-pushdown",
  "Close-Grip_Barbell_Bench_Press": "close-grip-bench-press", Crunches: "crunches",
  Cable_Crunch: "cable-crunch", Hanging_Leg_Raise: "hanging-leg-raise", Plank: "plank",
  Barbell_Squat: "squat", Leg_Press: "leg-press", Leg_Extensions: "leg-extension", Dumbbell_Lunges: "db-lunge",
  Romanian_Deadlift: "romanian-deadlift", Lying_Leg_Curls: "leg-curl", Seated_Leg_Curl: "seated-leg-curl",
  Barbell_Hip_Thrust: "hip-thrust", Barbell_Glute_Bridge: "barbell-glute-bridge", Glute_Kickback: "glute-kickback",
  Single_Leg_Glute_Bridge: "single-leg-glute-bridge", Standing_Calf_Raises: "standing-calf-raise",
  Seated_Calf_Raise: "seated-calf-raise", Running_Treadmill: "treadmill-running", Bicycling_Stationary: "stationary-bike",
  Elliptical_Trainer: "elliptical-trainer", Rowing_Stationary: "rowing-machine",
};

const muscleGroups: Record<string, Muscle> = {
  pectoralis_major: "pectoraux", latissimus_dorsi: "dos", erector_spinae: "dos", rhomboids: "dos",
  trapezius: "dos", quadratus_lumborum: "dos",
  anterior_deltoid: "epaules", lateral_deltoid: "epaules", posterior_deltoid: "epaules", infraspinatus_teres_minor: "epaules",
  biceps_brachii: "biceps", brachialis: "biceps", brachioradialis: "biceps", forearm_flexors: "biceps", forearm_extensors: "biceps",
  triceps_brachii: "triceps", rectus_abdominis: "abdos", transverse_abdominis: "abdos", obliques: "abdos",
  quadriceps: "quadriceps", adductors: "quadriceps", hip_flexors: "quadriceps", hamstrings: "ischios",
  gluteus_maximus: "fessiers", gluteus_medius: "fessiers", abductors: "fessiers",
  gastrocnemius: "mollets", soleus: "mollets", tibialis_anterior: "mollets",
};

const equipmentNames: Record<string, string> = {
  ab_wheel: "Roue abdominale", air_bike: "Vélo à air", barbell: "Barre", bicycle: "Vélo", cable: "Poulie",
  dumbbell: "Haltères", ez_bar: "Barre EZ", flat_bench: "Banc", kettlebell: "Kettlebell", plates: "Disques",
  trap_bar: "Barre hexagonale", pull_up_bar: "Barre de traction", dip_station: "Barres parallèles",
  resistance_band: "Élastique", loop_band: "Élastique", medicine_ball: "Médecine-ball",
  leg_curl: "Machine leg curl", leg_extension: "Machine leg extension", leg_press: "Presse à cuisses",
  hack_squat: "Machine hack squat", pec_deck: "Pec deck", smith_machine: "Smith machine",
  treadmill: "Tapis", elliptical: "Elliptique", rower: "Rameur", stationary_bike: "Vélo d’intérieur",
  stair_climber: "Escalier", plyo_box: "Box", jump_rope: "Corde à sauter", rings: "Anneaux",
};

function equipmentGroups(source: RepExercise): EquipmentFilter[] {
  const { equipment = "", id, is_bodyweight } = source;
  const result: EquipmentFilter[] = [];
  if (equipment === "cable") result.push("cable");
  if (equipment.includes("machine") || /^(air_bike|pec_deck|hack_squat|leg_press|leg_curl|leg_extension|treadmill|elliptical|rower|stationary_bike|stair_climber|ski_erg)$/.test(equipment)) result.push("machine");
  if (equipment === "flat_bench" || /bench|hip-thrust|skull-crusher|preacher-curl|incline.*(?:press|fly)|decline.*(?:press|fly)/.test(id)) result.push("bench");
  if (/^(barbell|dumbbell|ez_bar|kettlebell|trap_bar|plates|medicine_ball|slam_ball|sandbag)$/.test(equipment)) result.push("free");
  if (is_bodyweight || !equipment) result.push("bodyweight");
  return result.length ? result : ["other"];
}

const legacy = Object.entries(groups).flatMap(([muscle, entries]) =>
  entries.map(([id, name, equipment]) => ({ id, name, equipment, muscle: muscle as Muscle })));
const legacyBySource = new Map(legacy.filter(({ id }) => aliases[id]).map((entry) => [aliases[entry.id], entry]));

export const exercises: CatalogExercise[] = repdb.map((source) => {
  const existing = legacyBySource.get(source.id);
  const targets = source.category === "cardio" ? ["cardio" as const] :
    (source.primary_muscles ?? []).map((id) => muscleGroups[id]).filter(Boolean);
  const group = [...new Set([...(existing ? [existing.muscle] : []), ...targets])];
  const { main, start, peak } = source.images.flat;
  const pictures = (main ? [main] : [start, peak]).flatMap((path) =>
    path ? [`/dessins-repdb/${path.split("/").at(-1)}`] : []);
  return {
    id: existing?.id ?? `repdb:${source.id}`,
    name: existing?.name ?? source.name_en,
    searchName: source.name_en,
    equipment: existing?.equipment ?? (source.equipment
      ? equipmentNames[source.equipment] ?? source.equipment.replaceAll("_", " ")
      : "Poids du corps"),
    muscles: group,
    metric: existing ? existing.muscle === "cardio" ? "cardio" : existing.id === "Plank" ? "time" : "strength" :
      source.category === "cardio" ? "cardio" : source.force_type === "static" || source.category === "stretching" ? "time" : "strength",
    filters: equipmentGroups(source),
    pictures,
  };
});

for (const { id, name, equipment, muscle } of legacy) {
  if (legacyBySource.has(aliases[id])) continue;
  const filter = equipment === "Poulie" ? "cable" : equipment === "Tapis" || equipment === "Machine" ? "machine" :
    equipment === "Poids du corps" ? "bodyweight" : "free";
  const usesBench = ["Cable_Preacher_Curl", "EZ-Bar_Skullcrusher", "Barbell_Seated_Calf_Raise"].includes(id);
  exercises.push({
    id, name, equipment, searchName: name, muscles: [muscle], filters: usesBench ? [filter, "bench"] : [filter],
    pictures: [`/dessins-exercices/${id}.webp`],
    metric: muscle === "cardio" ? "cardio" : id === "Plank" ? "time" : "strength",
  });
}

export const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
