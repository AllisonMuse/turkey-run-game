// Gobble Run — the hand-in program. Node 22, standard library only.
//
// What it does, end to end:
//   1. Takes the playable game from ./game (static files: index.html plus
//      its ES modules, no build step, no network request) and puts it in
//      the output directory.
//   2. Takes the game's own screenshots from ./screenshots the same way.
//   3. Writes ./dossier.json into the output directory with the vendored
//      make.fun library, so the judge can read the game, its screenshots
//      and its source outline from one file.
//
// The grader runs this program twice and demands byte-identical output, so
// it does nothing time- or order-dependent: plain copies, then the dossier.
//
// Run it locally like this:
//   node serve.ts            # play the game at http://localhost:8080
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand it in here
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(from, to) {
  cpSync(join(repoRoot, from), join(outputDir, to), { recursive: true });
}

function handIn() {
  mkdirSync(outputDir, { recursive: true });
  copyTree('game', 'game');
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) copyTree('screenshots', 'screenshots');

  // The limits mirror the gate's own caps, so a hand-in this program
  // accepts is one the scorer accepts too: at most 4 screenshots of
  // 256 KiB each, at most 993 files and 48 MiB under game/, and no path
  // under game/ longer than 1000 bytes. The dossier text itself is capped
  // at 160 KiB; anything past that is summarised, never silently dropped.
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
}

handIn();
