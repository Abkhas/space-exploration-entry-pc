// Static universe data. Every number the game reports is derived here.

export const STAR = {
  name: 'KARTHA',
  radius: 232,
  corona: 296,
  heat: 348,
};

// angle: degrees around KARTHA (world x/z plane). dist: world units from KARTHA.
export const SYSTEMS = [
  { id: 'helios',  name: 'HELIOS PRIME',  angle: 165, dist: 312, map: [107, 91],  sites: 3, derelicts: 1, anomalies: 2, units: 120, reached: 3, relics: 0, kind: 'rock',  radius: 30, palette: ['#2b1c12', '#6d3f22', '#c07a3c', '#e8b677', '#f6d7a6'], moon: true,  ring: false },
  { id: 'vesk',    name: 'VESK',          angle: 205, dist: 430, map: [102, 68],  sites: 4, derelicts: 2, anomalies: 2, units: 210, reached: 4, relics: 0, kind: 'gas',   radius: 46, palette: ['#2e2118', '#7d5a3c', '#c79a6c', '#efd5ad', '#fdf0d8'], moon: false, ring: true  },
  { id: 'caelum',  name: 'CAELUM',        angle: 250, dist: 520, map: [121, 43],  sites: 4, derelicts: 2, anomalies: 3, units: 230, reached: 4, relics: 1, kind: 'ice',   radius: 31, palette: ['#0f1c26', '#2c4a5c', '#6792a4', '#a9cbd2', '#e6f2f3'], moon: true,  ring: false },
  { id: 'thrum',   name: 'THRUM',         angle: 300, dist: 412, map: [154, 53],  sites: 5, derelicts: 2, anomalies: 2, units: 245, reached: 5, relics: 1, kind: 'rust',  radius: 27, palette: ['#25100a', '#6b2a14', '#b14f26', '#dd8a52', '#f3c79a'], moon: false, ring: false },
  { id: 'ossuary', name: 'OSSUARY',       angle: 335, dist: 600, map: [180, 63],  sites: 5, derelicts: 3, anomalies: 3, units: 360, reached: 5, relics: 1, kind: 'bone',  radius: 34, palette: ['#1a1712', '#4b4438', '#8d826d', '#c9bda4', '#efe6d2'], moon: false, ring: true  },
  { id: 'nimbus',  name: 'NIMBUS',        angle: 20,  dist: 500, map: [176, 98],  sites: 4, derelicts: 1, anomalies: 3, units: 120, reached: 3, relics: 0, kind: 'gas',   radius: 39, palette: ['#0e1d20', '#274a4b', '#5b8f8a', '#a4cfc2', '#e2f2e7'], moon: false, ring: false },
  { id: 'veil',    name: "KARTHA'S VEIL", angle: 55,  dist: 662, map: [167, 128], sites: 6, derelicts: 3, anomalies: 3, units: 395, reached: 5, relics: 1, kind: 'ember', radius: 30, palette: ['#170d09', '#4d1a0c', '#a63a12', '#e4772c', '#ffc07a'], moon: false, ring: false },
  { id: 'peri',    name: 'PERIHELION',    angle: 110, dist: 700, map: [117, 137], sites: 6, derelicts: 2, anomalies: 4, units: 265, reached: 5, relics: 1, kind: 'molten', radius: 29, palette: ['#1d0b06', '#661d07', '#c4460f', '#f58a2c', '#ffe0a0'], moon: false, ring: false },
  { id: 'farwell', name: 'THE FAR WELL',  angle: 140, dist: 742, map: [91, 122],  sites: 5, derelicts: 2, anomalies: 2, units: 235, reached: 4, relics: 1, kind: 'deep',  radius: 52, palette: ['#080f1b', '#173858', '#2f6a86', '#7fb4c4', '#d8eef2'], moon: true,  ring: true  },
];

for (const s of SYSTEMS) {
  const a = (s.angle * Math.PI) / 180;
  s.x = Math.cos(a) * s.dist;
  s.z = Math.sin(a) * s.dist;
  s.fields = s.sites - s.derelicts;
}

export const RELIC_NAMES = [
  'THE LONG NOON',
  'THE ASH PSALTER',
  'THE HELIO CHART',
  'THE KARTHA LAMENT',
  'THE GRAVE TIDE',
  'THE FAR LEDGER',
];

export const DERELICT_NAMES = [
  'SS ASHEN CREED', 'SS VELLUM', 'THE COLD AUDIT', 'SS PALIMPSEST',
  "THE WIDOW'S PURSE", 'SS GRAVE TIDE', 'THE LONG DEBT', 'SS MORDANT WAKE',
  'THE HOLLOW TITHE', 'SS NINTH VIGIL', 'THE SALT LEDGER', 'SS QUIET HAND',
  'THE BONE MARKET', 'SS LAST ARGUMENT', 'THE DROWNED BELL', 'SS CINDER WAKE',
  'THE EVEN KEEL', 'SS HOLLOW MASS',
];

export const FIELD_NAMES = [
  'ASHFALL FIELD', 'THE SHINGLE', 'LOW ORBIT CACHE', 'CORONA DRIFT', 'THE GLEAN',
  'SALT FLATS', 'BROKEN LADDER', 'THE TURN', 'EMBER SHOAL', 'GLASS WEEK',
  'THE COLD SEAM', 'HALF LIGHT', 'THE RENDER', 'QUIET YARD', 'TALLOW BELT',
  'THE SLOW FALL', 'CINDER REEF', 'LOW CHAPEL', 'THE THIN VEIN', 'PALE MARKET',
  'THE LONG SCRAPE', 'DEAD RECKONING', 'THE LAST PICK', 'HOLLOW SHORE',
];

export const ANOMALY_NAMES = [
  'LONG NOON ECHO', 'THE SLOW FLARE', 'A DOOR, OPEN', 'THE HUSH', 'NINE BELLS',
  'THE BENT LIGHT', 'COLD SING', 'THE SECOND SUN', 'A TIDE THAT NEVER TURNS',
  'THE QUIET ENGINE', 'WHAT THE DUST KNOWS', 'THE LONG WAY ROUND',
  'KARTHA DREAMS', 'THE GRAVE ORBIT', 'A MEASURE OF SALT', 'THE LAST WEATHER',
  'THE ASH CHOIR', 'SOMETHING LIKE RAIN', 'THE HELD BREATH', 'THE FAR SHORE',
  'THE EMPTY THRONE', 'THE RED MIGRATION', 'THE THIRD SHADOW', 'THE FINAL TALLY',
];

// Deterministic PRNG so layout is identical every load.
export function rng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SITES = [];
{
  let derelictI = 0;
  let fieldI = 0;
  let anomalyI = 0;
  const relicSystems = ['caelum', 'thrum', 'ossuary', 'veil', 'peri', 'farwell'];
  SYSTEMS.forEach((sys, si) => {
    const r = rng(1000 + si * 77);
    let n = 0;
    const total = sys.sites;
    const relicHere = relicSystems.includes(sys.id) ? 1 : 0;
    for (let i = 0; i < total; i++) {
      const isDerelict = i < sys.derelicts;
      const a = r() * Math.PI * 2;
      const d = sys.radius * (2.0 + r() * 1.9);
      const site = {
        id: `s${si}_${i}`,
        index: SITES.length,
        system: sys.id,
        type: isDerelict ? 'derelict' : 'field',
        name: isDerelict ? DERELICT_NAMES[derelictI++ % DERELICT_NAMES.length] : FIELD_NAMES[fieldI++ % FIELD_NAMES.length],
        x: sys.x + Math.cos(a) * d,
        z: sys.z + Math.sin(a) * d,
        y: (r() - 0.5) * 6,
        value: isDerelict ? 100 : 10 + Math.round(r() * 20),
        relic: null,
        visited: false,
        boarded: false,
        spin: r() * Math.PI * 2,
        scale: 0.8 + r() * 0.5,
      };
      if (isDerelict && relicHere && n === 0) {
        site.relic = RELIC_NAMES[relicSystems.indexOf(sys.id)];
      }
      if (isDerelict) n++;
      SITES.push(site);
    }

    // anomalies orbit further out and are not part of the 42 salvage sites
    for (let i = 0; i < sys.anomalies; i++) {
      const a = r() * Math.PI * 2;
      const d = sys.radius * (3.6 + r() * 1.8);
      SITES.push({
        id: `a${si}_${i}`,
        index: SITES.length,
        system: sys.id,
        type: 'anomaly',
        name: ANOMALY_NAMES[anomalyI++ % ANOMALY_NAMES.length],
        x: sys.x + Math.cos(a) * d,
        z: sys.z + Math.sin(a) * d,
        y: 2 + r() * 8,
        value: 0,
        relic: null,
        visited: false,
        boarded: false,
        spin: r() * Math.PI * 2,
        scale: 1,
      });
    }
  });
}

// ---- ledger ---------------------------------------------------------------
export const LEDGER = (() => {
  const rows = SYSTEMS.map((s) => ({
    name: s.name,
    sites: s.sites,
    derelicts: s.derelicts,
    anomalies: s.anomalies,
    units: s.units,
    relics: s.relics,
    reached: s.reached,
  }));
  const totals = rows.reduce(
    (a, r) => ({
      sites: a.sites + r.sites,
      derelicts: a.derelicts + r.derelicts,
      anomalies: a.anomalies + r.anomalies,
      units: a.units + r.units,
      relics: a.relics + r.relics,
      reached: a.reached + r.reached,
    }),
    { sites: 0, derelicts: 0, anomalies: 0, units: 0, relics: 0, reached: 0 },
  );
  totals.fields = totals.sites - totals.derelicts;
  totals.fieldUnits = totals.units - totals.derelicts * 100;
  return { rows, totals };
})();

export const TARGETS = [
  { name: 'THE MORDANT WAKE', type: 'DERELICT · OSSUARY', dist: '2.1 AU', fuel: '12 F', clock: '34s', relic: true },
  { name: 'ASHFALL FIELD', type: 'SALVAGE FIELD · VESK', dist: '3.4 AU', fuel: '9 F', clock: '26s', relic: false },
  { name: 'LOW CHAPEL', type: 'DERELICT · CAELUM', dist: '6.2 AU', fuel: '22 F', clock: '61s', relic: false },
];

export const SHOWCASE_LOG = [
  { t: '06:14', k: 'RELIC', v: 'THE ASH PSALTER — THRUM', relic: true },
  { t: '05:52', k: 'HOLD', v: '+100 UNITS — SS VELLUM', relic: false },
  { t: '05:31', k: 'ANOMALY', v: 'LONG NOON ECHO — PERIHELION', relic: false },
  { t: '05:07', k: 'FIELD', v: '+120 UNITS — ASHFALL FIELD', relic: false },
];

export const SHOWCASE = {
  day: 5,
  shipTime: '06:18',
  fuel: 54,
  fuelMax: 100,
  hull: 82,
  salvage: 2180,
  sitesFound: 38,
  sitesTotal: 42,
  relics: 6,
  score: 31400,
  best: 35900,
  countdown: 178, // 02:58
  countdownMax: 288,
  derelictsBoarded: 18,
  anomalies: 24,
  systems: 9,
};

export const START = {
  day: 3,
  shipTime: '04:12',
  fuel: 86,
  fuelMax: 100,
  hull: 100,
  salvage: 0,
  sitesFound: 0,
  sitesTotal: 42,
  relics: 0,
  score: 0,
  best: 35900,
  countdown: 300,
  countdownMax: 300,
  derelictsBoarded: 0,
  anomalies: 0,
  systems: 9,
};

// How far through the showcase run we are (used to light up map nodes etc.)
export const SHOWCASE_VISITED = new Set(
  SITES.filter((s) => s.type !== 'anomaly')
    .slice()
    .sort((a, b) => {
      // derelicts first so 18 boarded + 20 fields reached = 38
      const rank = (s) => (s.type === 'derelict' ? 0 : 1);
      return rank(a) - rank(b) || a.index - b.index;
    })
    .slice(0, 38)
    .map((s) => s.id),
);

// ---- formatting -----------------------------------------------------------
export function fmt(n) {
  return Math.round(n).toLocaleString('en-US');
}
export function clock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
