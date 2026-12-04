// Wordwell — hand-in program for the make.fun game entry.
//
// What this does, in plain terms: it assembles the submission folder.
// It takes the playable game that lives in the `game/` folder next to this
// file, plus any preview pictures in the sibling `screenshots/` folder,
// copies both into an output directory, and then asks the vendored
// make.fun library (vendor/makefun-game.ts) to summarise that folder as
// a "dossier" — a single JSON document describing every file, which is
// written to `dossier.json` in the same output directory. The scorer
// later rebuilds the dossier from the submitted folders and compares,
// so this program's only real job is to stage the folders faithfully
// and record the library's verdict.
//
// Running it locally (from this repository's root):
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// MAKEFUN_OUTPUT_DIR chooses where the submission folder goes; when it
// is not set, the program writes to /output, which is where the scoring
// environment expects to find it. Node 22 runs this TypeScript file
// directly — there is no build step and nothing to install, because the
// code only uses the Node standard library.
//
// If the library refuses the folder (a file too large, a screenshot
// that is not really a PNG or JPEG, a missing index.html, and so on),
// the program does not just relay the refusal: it walks the staged
// folders itself, lists every rule it can find broken, prints that
// report to stderr, and exits with a failing status so the problem is
// obvious instead of buried.

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  INDEX_HTML_MAX_BYTES,
} from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

// The folder this file lives in; the game and its screenshots are its
// siblings in the repository, wherever the repository itself sits.
const repoDir = dirname(fileURLToPath(import.meta.url));

// Where the submission is staged: the caller's choice, else /output.
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The limits this entry is judged against. They mirror the bounty's
// gate: how much source text the dossier may quote, how many preview
// pictures there may be and how large each may be, and the bounds on
// the game folder's file count, total size, and longest file path.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Stage the output directory: a fresh home for the game copy, the
// screenshots copy, and the dossier written at the end.
mkdirSync(outDir, { recursive: true });

// The game goes in whole, exactly as it sits in the repository.
cpSync(join(repoDir, 'game'), join(outDir, 'game'), { recursive: true });

// Screenshots are optional in the repository but the output folder
// always gets its screenshots directory; copy over whatever previews
// the repository holds, file by file, so nothing extra sneaks in.
const shotsDest = join(outDir, 'screenshots');
mkdirSync(shotsDest, { recursive: true });
const shotsSrc = join(repoDir, 'screenshots');
if (existsSync(shotsSrc)) {
  for (const name of readdirSync(shotsSrc)) {
    cpSync(join(shotsSrc, name), join(shotsDest, name), { recursive: true });
  }
}

// ------------------------------------------------------------------
// The failure report. When the library refuses the staged folder, the
// helpers below re-check the same rules by hand so the person running
// this sees every problem at once, not just the first one the library
// happened to trip over.
// ------------------------------------------------------------------

/** One broken rule, phrased for a human reading stderr. */
type Problem = string;

/** Every entry under a directory, as paths relative to that directory. */
function walkRelative(root: string): { files: string[]; dirs: string[] } {
  const files: string[] = [];
  const dirs: string[] = [];
  const pending: string[] = [''];
  while (pending.length > 0) {
    const rel = pending.pop() as string;
    const here = rel === '' ? root : join(root, rel);
    for (const entry of readdirSync(here, { withFileTypes: true })) {
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (entry.isDirectory()) {
        dirs.push(childRel);
        pending.push(childRel);
      } else {
        files.push(childRel);
      }
    }
  }
  return { files, dirs };
}

/** Check the staged game folder against the game caps, collecting problems. */
function gameProblems(): Problem[] {
  const problems: Problem[] = [];
  const gameDir = join(outDir, 'game');
  if (!existsSync(gameDir)) {
    problems.push('game/: the output has no game directory at all.');
    return problems;
  }
  const { files, dirs } = walkRelative(gameDir);
  const entryCount = files.length + dirs.length;
  if (caps.game_max_files !== undefined && entryCount > caps.game_max_files) {
    problems.push(
      `game/: ${entryCount} files and directories, over the ${caps.game_max_files} allowed.`,
    );
  }
  let totalBytes = 0;
  for (const rel of files) {
    totalBytes += statSync(join(gameDir, rel)).size;
    const pathBytes = Buffer.byteLength(rel, 'utf8');
    if (caps.game_path_max_bytes !== undefined && pathBytes > caps.game_path_max_bytes) {
      problems.push(
        `game/${rel}: path is ${pathBytes} bytes, over the ${caps.game_path_max_bytes} allowed.`,
      );
    }
  }
  if (caps.game_max_bytes !== undefined && totalBytes > caps.game_max_bytes) {
    problems.push(
      `game/: files total ${totalBytes} bytes, over the ${caps.game_max_bytes} allowed.`,
    );
  }
  // The dossier cannot exist without the game's front page, and the
  // page itself has a size ceiling of its own.
  if (!files.includes('index.html')) {
    problems.push('game/index.html: missing — the game needs its page at the top of game/.');
  } else {
    const pageBytes = statSync(join(gameDir, 'index.html')).size;
    if (pageBytes > INDEX_HTML_MAX_BYTES) {
      problems.push(
        `game/index.html: ${pageBytes} bytes, over the ${INDEX_HTML_MAX_BYTES} a page may be.`,
      );
    }
  }
  return problems;
}

/** The opening bytes that mark a file as a PNG or a JPEG image. */
const PNG_OPENING = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_OPENING = [0xff, 0xd8, 0xff];

/** Whether a buffer starts with one of the given byte sequences. */
function startsWithBytes(buf: Buffer, opening: number[]): boolean {
  return buf.length >= opening.length && opening.every((b, i) => buf[i] === b);
}

/** Check the staged screenshots against their caps, collecting problems. */
function screenshotProblems(): Problem[] {
  const problems: Problem[] = [];
  const shotsDir = join(outDir, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/: the output has no screenshots directory at all.');
    return problems;
  }
  const { files } = walkRelative(shotsDir);
  const shotCaps = caps.screenshots;
  if (shotCaps !== undefined && files.length > shotCaps.max) {
    problems.push(
      `screenshots/: ${files.length} files, over the ${shotCaps.max} allowed.`,
    );
  }
  for (const rel of files) {
    const full = join(shotsDir, rel);
    const size = statSync(full).size;
    if (shotCaps !== undefined && size > shotCaps.max_bytes) {
      problems.push(
        `screenshots/${rel}: ${size} bytes, over the ${shotCaps.max_bytes} allowed per image.`,
      );
    }
    // An image is judged by what it is, not by its name: the first
    // bytes must be a PNG or JPEG signature.
    const head = readFileSync(full).subarray(0, PNG_OPENING.length);
    if (!startsWithBytes(head, PNG_OPENING) && !startsWithBytes(head, JPEG_OPENING)) {
      problems.push(
        `screenshots/${rel}: does not start with PNG or JPEG magic bytes, so it is not an image the dossier can hold.`,
      );
    }
  }
  return problems;
}

// Build the dossier from the staged folders and record it. A refusal
// from the library (a DossierError) earns the full hand-checked report
// above; anything else going wrong is a bug here, so it is rethrown.
try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: the dossier was refused: ${err.message}`);
  const problems = [...gameProblems(), ...screenshotProblems()];
  if (problems.length === 0) {
    console.error('main.ts: a hand re-check of the output found no further rule violations.');
  } else {
    console.error('main.ts: problems found in the output:');
    for (const problem of problems) console.error(`  - ${problem}`);
  }
  process.exitCode = 1;
}
