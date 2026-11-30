export const SIM = {
  cables: 8,
  points: 56,
  segment: 0.1,
  radius: 0.07,
  plug: 0.5,
  gravity: -9.8,
  damping: 0.994,
  iterations: 10,
  step: 1 / 120,
};

export const PANEL = {
  width: 9.6,
  height: 6.4,
  floor: -4.4,
};

const COLUMNS = [-3.5, -2.1, -0.7, 0.7, 2.1, 3.5];
const ROWS = [1.2, -0.2, -1.6];

const LABELS = [
  "SAW", "SQR", "IN", "CUT", "L", "R",
  "SIN", "SYNC", "RES", "ENV", "FX", "RTN",
  "CV", "GATE", "LFO", "MOD", "SEND", "MIX",
];

export const JACKS = ROWS.flatMap((y, r) =>
  COLUMNS.map((x, c) => ({ x, y, label: LABELS[r * COLUMNS.length + c] }))
);

export const KNOBS = COLUMNS.map((x) => ({ x, y: 2.3 }));

export const MODULES = [
  { title: "OSCILLATOR", x: -2.8 },
  { title: "FILTER", x: 0 },
  { title: "OUTPUT", x: 2.8 },
];

export const COLORS = ["#ff3d8b", "#2ff3d0", "#ffd23f", "#8a5cff", "#ff8a3d", "#3dd6ff", "#b6ff3d", "#ff4d5e"];

export const START_PATCH = [
  [0, 9],
  [2, 15],
  [7, 4],
  [13, 10],
  [6, 8],
  [14, 3],
];
