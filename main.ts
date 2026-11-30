// Hand in Emberfall Vale: copy game/ and screenshots/ beside this file to /output (or MAKEFUN_OUTPUT_DIR
// outside the grader) and write /output/dossier.json, the summary the judge reads, with buildDossier from
// the vendored make.fun library. Node 22, standard library only, no network.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: text at 160 KiB, at most 4 screenshots of 256 KiB, at most 993 game entries of 48 MiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });

// 1. The game itself: every static file under game/.
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });

// 2. Its screenshots: the first by name is the cover.
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// 3. The dossier the judge reads, written from what was just copied: screenshots first, then the
//    game's source in load order, capped at 160 KiB of text. A refusal exits non-zero here so the
//    hand-in never ships a dossier buildDossier would not have written itself.
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: dossier not written: ' + err.message);
  console.error('main.ts: over a cap named above; shrink the offending file in game/ or screenshots/.');
  process.exitCode = 1;
}
