// Veil Survey entry program: copies game/ and screenshots/ to the output
// directory and writes dossier.json with buildDossier from vendor/makefun-game.ts.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const rootDir = new URL('.', import.meta.url).pathname;

function copyDir(name) {
  const src = join(rootDir, name);
  const dest = join(outDir, name);
  if (!existsSync(src)) throw new Error(`missing ${name}/ in repository`);
  cpSync(src, dest, { recursive: true });
}

mkdirSync(outDir, { recursive: true });
// Clear any previous output contents so the dossier matches exactly what ships.
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}
copyDir('game');
copyDir('screenshots');
try {
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
console.log(`Veil Survey written to ${outDir}`);
