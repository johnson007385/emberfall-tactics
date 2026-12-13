// Emberfall Tactics — hand-in program. Copies game/ and screenshots/
// from this repository into the output directory and writes the dossier
// with the kit's buildDossier, byte for byte as the gate rebuilds it.
// MAKEFUN_OUTPUT_DIR stands in for /output outside the grader.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

for (const part of ['game', 'screenshots']) {
  const destination = join(outputDir, part);
  rmSync(destination, { recursive: true, force: true });
  mkdirSync(destination, { recursive: true });
  cpSync(join(repoRoot, part), destination, { recursive: true });
}

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log('Emberfall Tactics handed in: game/, screenshots/, dossier.json (' +
  dossier.length + ' bytes).');
