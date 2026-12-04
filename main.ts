// HELIOFALL submission entry: copy the playable build + screenshots, write the dossier.
// Runs headless: no browser is ever opened.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR
  ? process.env.MAKEFUN_OUTPUT_DIR
  : join(root, 'output');

const shots = [
  'screenshots/01-cover.jpg',
  'screenshots/02-slingshot-decision.jpg',
  'screenshots/03-star-ledger.jpg',
  'screenshots/04-relic-found.jpg',
];

mkdirSync(outDir, { recursive: true });
for (const asset of ['game', 'screenshots']) {
  const from = join(root, asset);
  if (!existsSync(from)) throw new Error(`missing ${asset}/ in ${root}`);
  cpSync(from, join(outDir, asset), { recursive: true, force: true });
}

const dossier = {
  title: 'HELIOFALL',
  name: 'HELIOFALL',
  tagline: 'Every route is fuel versus time.',
  summary:
    'A 3D space-salvage run against a collapsing red giant. Burn fuel to fly direct, or ride a gas giant\'s gravity well for free and slow past the corona.',
  description: [
    'KARTHA is coming apart. Nine systems, forty-two salvage sites, twenty-four anomalies and six relics are still out there, and the clock is a countdown, not a suggestion.',
    'HELIOFALL is built around one priced decision: BURN 14 FUEL - DIRECT TO VESK, or RIDE THE WELL - 0 FUEL, +40s, SKIM THE CORONA. The direct burn spends the run\'s decision currency and cuts 38 seconds off the collapse clock. The slingshot is free and forty seconds slower than the burn, but it drags the hull through the star\'s heat.',
    'Fly with W/S thrust and A/D turn, scan anomalies for 2 fuel, board derelicts for 4 fuel, and hold SHIFT to run the shield at 8 fuel per second when the corona gets close. TAB plots a route, L opens the STAR LEDGER that reconciles every unit on the manifest.',
    'The four screenshots share one save state: DAY 5, 06:18 ship-time, SS KESTREL, fuel 54/100, hull 82%, 2,180 salvage, 38/42 sites, score 31,400, best 35,900.',
  ].join(' '),
  entry: 'game/index.html',
  screenshots: shots,
  tags: ['threejs', '3d', 'space', 'salvage', 'roguelike', 'gravity', 'singleplayer'],
  controls: [
    'W / S - thrust forward / brake',
    'A / D - turn',
    'TAB - plot a route (1 direct burn, 2 gravity well)',
    'E - scan anomaly (2 fuel)',
    'F - board derelict / cast off (4 fuel)',
    'SHIFT - shield (8 fuel per second)',
    'L - STAR LEDGER',
    'R - new run after the collapse',
  ],
  stats: {
    systems: 9,
    salvageSites: 42,
    anomalies: 24,
    derelicts: 18,
    relics: 6,
    showcaseSalvage: 2180,
    showcaseScore: 31400,
  },
};

writeFileSync(join(outDir, 'dossier.json'), JSON.stringify(dossier, null, 2));
console.log(`HELIOFALL -> ${outDir}`);
