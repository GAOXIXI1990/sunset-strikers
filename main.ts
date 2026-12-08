// Sunset Strikers — make.fun hand-in program (Node 22, stdlib only).
//
// The game is plain static files under game/ (game/index.html and its ES
// modules, no library, no network request). This program copies game/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces (see the kit's RULES.txt, "The gate").
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Every refusal buildDossier would make, one line each, so a local run
// names all of them instead of stopping at the first.
function findRefusals() {
  const problems = [];
  const gameDir = join(out, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (dir, rel) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = rel ? `${rel}/${entry.name}` : entry.name;
      entries += 1;
      if (Buffer.byteLength(path) > CAPS.game_path_max_bytes) {
        problems.push(`game/${path}: path is over ${CAPS.game_path_max_bytes} bytes`);
      }
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full, path);
      else if (entry.isFile()) bytes += lstatSync(full).size;
      else problems.push(`game/${path}: not a plain file or directory`);
    }
  };
  if (!existsSync(gameDir)) problems.push('game/ is missing');
  else walk(gameDir, '');
  if (entries > CAPS.game_max_files) problems.push(`game/ holds ${entries} entries (max ${CAPS.game_max_files})`);
  if (bytes > CAPS.game_max_bytes) problems.push(`game/ is ${bytes} bytes (max ${CAPS.game_max_bytes})`);
  const index = join(gameDir, 'index.html');
  if (!existsSync(index)) problems.push('game/index.html is missing');
  else if (lstatSync(index).size > 1048576) problems.push('game/index.html is over 1 MiB');

  const shotsDir = join(out, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) problems.push(`screenshots/${name}: bad name`);
      const full = join(shotsDir, name);
      if (lstatSync(full).size > CAPS.screenshots.max_bytes) problems.push(`screenshots/${name} is over 256 KiB`);
      const head = readFileSync(full).subarray(0, 8);
      const isPng = head.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither PNG nor JPEG`);
    }
  }
  return problems;
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, CAPS));
  console.log('dossier.json written');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const found = findRefusals();
  console.error('main.ts: no dossier.json written: buildDossier refuses this entry:');
  for (const line of found.length > 0 ? found : [err.message]) console.error(`  ${line}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}
