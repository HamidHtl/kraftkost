// Lädt Übungsfotos (Anfangs- und Endposition) aus free-exercise-db (Unlicense, gemeinfrei)
// und verkleinert sie nach public/exercises/. Aufruf: npm run db:images
// Nur eindeutig passende Bilder werden zugeordnet; Übungen ohne Treffer zeigen nur Text.
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';

export const MAP = {
  'bb-squat': 'Barbell_Squat',
  'leg-press': 'Leg_Press',
  'hack-squat': 'Hack_Squat',
  'db-lunge': 'Dumbbell_Lunges',
  'goblet-squat': 'Goblet_Squat',
  'leg-extension': 'Leg_Extensions',
  'leg-curl': 'Lying_Leg_Curls',
  rdl: 'Romanian_Deadlift',
  'hip-thrust': 'Barbell_Hip_Thrust',
  'cable-kickback': 'One-Legged_Cable_Kickback',
  abductor: 'Thigh_Abductor',
  'standing-calf': 'Standing_Calf_Raises',
  'seated-calf': 'Seated_Calf_Raise',
  'legpress-calf': 'Calf_Press_On_The_Leg_Press_Machine',
  'bench-press': 'Barbell_Bench_Press_-_Medium_Grip',
  'db-bench': 'Dumbbell_Bench_Press',
  'incline-db': 'Incline_Dumbbell_Press',
  'chest-press': 'Machine_Bench_Press',
  'cable-fly': 'Cable_Crossover',
  'pec-deck': 'Butterfly',
  deadlift: 'Barbell_Deadlift',
  'lat-pulldown': 'Wide-Grip_Lat_Pulldown',
  'seated-row': 'Seated_Cable_Rows',
  'db-row': 'One-Arm_Dumbbell_Row',
  'bb-row': 'Bent_Over_Barbell_Row',
  'machine-row': 'Leverage_Iso_Row',
  'back-ext': 'Hyperextensions_Back_Extensions',
  'face-pull': 'Face_Pull',
  ohp: 'Standing_Military_Press',
  'db-shoulder-press': 'Seated_Dumbbell_Press',
  'machine-shoulder': 'Machine_Shoulder_Military_Press',
  'lateral-raise': 'Side_Lateral_Raise',
  'bb-curl': 'Barbell_Curl',
  'db-curl': 'Dumbbell_Alternate_Bicep_Curl',
  'hammer-curl': 'Hammer_Curls',
  'cable-curl': 'Standing_Biceps_Cable_Curl',
  'preacher-curl': 'Machine_Preacher_Curls',
  pushdown: 'Triceps_Pushdown_-_Rope_Attachment',
  'overhead-ext': 'Cable_Rope_Overhead_Triceps_Extension',
  skullcrusher: 'Lying_Dumbbell_Tricep_Extension',
  'close-bench': 'Close-Grip_Barbell_Bench_Press',
  'dip-machine': 'Dip_Machine',
  'cable-crunch': 'Cable_Crunch',
  'ab-machine': 'Ab_Crunch_Machine',
  pallof: 'Pallof_Press',
  'wood-chop': 'Standing_Cable_Wood_Chop',
  'air-squat': 'Bodyweight_Squat',
  'jump-squat': 'Freehand_Jump_Squat',
  'split-squat': 'Split_Squats',
  'glute-bridge': 'Butt_Lift_Bridge',
  'single-bridge': 'Single_Leg_Glute_Bridge',
  'donkey-kick': 'Glute_Kickback',
  pushup: 'Pushups',
  'wide-pushup': 'Push-Up_Wide',
  'tricep-pushup': 'Push-Ups_-_Close_Triceps_Position',
  'arm-circles': 'Arm_Circles',
  superman: 'Superman',
  plank: 'Plank',
  'side-plank': 'Side_Bridge',
  crunch: 'Crunches',
  'reverse-crunch': 'Reverse_Crunch',
  'dead-bug': 'Dead_Bug',
  'bicycle-crunch': 'Air_Bike',
  'mountain-climber': 'Mountain_Climbers',
  shadowbox: 'Shadow_Boxing',
  'jump-rope': 'Rope_Jumping',
  'jumping-jack': 'Jumping_Jacks',
  'russian-twist': 'Russian_Twist',
  inchworm: 'Inchworm',
  'farmer-walk': 'Farmers_Walk',
  'cable-row-high': 'Cable_Rope_Rear-Delt_Rows'
};

mkdirSync('public/exercises', { recursive: true });
const done = [];
const failed = [];
const entries = Object.entries(MAP);
for (let i = 0; i < entries.length; i += 8) {
  await Promise.all(
    entries.slice(i, i + 8).map(async ([id, src]) => {
      try {
        for (const n of [0, 1]) {
          const res = await fetch(`${BASE}${src}/${n}.jpg`, { signal: AbortSignal.timeout(30000) });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          await sharp(Buffer.from(await res.arrayBuffer())).resize({ width: 400, withoutEnlargement: true }).webp({ quality: 60 }).toFile(`public/exercises/${id}-${n}.webp`);
        }
        done.push(id);
      } catch (e) {
        failed.push(`${id} (${src}): ${e.message}`);
      }
    })
  );
}
writeFileSync('src/data/exerciseImages.json', JSON.stringify(done.sort()));
console.log(`${done.length} Übungen mit Bildern, ${failed.length} Fehler`);
if (failed.length) console.log(failed.join('\n'));
