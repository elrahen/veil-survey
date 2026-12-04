// Veil Survey: every tuning number, colour and label in one place. The view is a
// fixed 1280x720 logical frame; the renderer scales it to the window, so no rule
// below depends on the screen size. The sector itself is much larger than the view.

export const VIEW = { width: 1280, height: 720 };
export const SECTOR = { width: 5600, height: 3800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** How long one in-fiction day lasts, in real seconds, for the mission clock. */
export const SOL_SECONDS = 45;

export const SHIP = {
  radius: 14,
  thrust: 300,
  maxSpeed: 360,
  drag: 0.4,
  fuelBurn: 1.7,
  scanCost: 2,
};

export const SCAN = { range: 300, seconds: 1.4 };

export const SURVEY_TOTAL = 14;

export const START = { fuel: 100, hull: 100, data: 0, salvage: 0 };

/** Refuel rates, per second, beside a station or inside a gas giant's rings. */
export const REFUEL = { station: 26, scoop: 13 };

export const PALETTE = {
  space: '#070b18',
  spaceFar: '#0d1430',
  panel: '#101827',
  panelEdge: '#3a4a66',
  text: '#eaf0fa',
  muted: '#93a3bd',
  gold: '#f2c94c',
  data: '#5eead4',
  fuel: '#f59e0b',
  hull: '#4ade80',
  danger: '#f87171',
  scan: '#7dd3fc',
  waypoint: '#f472b6',
  ship: '#f8fafc',
  flame: '#fb923c',
};

export const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
export const FONT_MONO = '"SF Mono", "Cascadia Code", Consolas, monospace';

/** Where the best survey total is kept between visits (this browser only). */
export const BEST_KEY = 'veil-survey.best-data';
