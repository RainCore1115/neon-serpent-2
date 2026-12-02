#!/usr/bin/env node
/**
 * make.fun arcade-game entry point.
 *
 * Copies the repo's game/ and screenshots/ into the output directory and writes
 * dossier.json there via vendor/makefun-game.ts.
 *
 * Usage:
 *   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
 *
 * Output directory defaults to /output when MAKEFUN_OUTPUT_DIR is unset.
 */
import { existsSync } from 'node:fs';
import { cp, lstat, mkdir, open, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_MAGIC = [0xff, 0xd8, 0xff];
const SCREENSHOT_NAME = /^[a-z0-9][a-z0-9._-]*\.(png|jpe?g)$/;

function describe(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

async function collectGameProblems(gameDir: string, problems: string[]): Promise<void> {
  const pathCap = Math.min(caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES, GAME_PATH_MAX_BYTES);

  let rootStat;
  try {
    rootStat = await stat(gameDir);
  } catch {
    problems.push('game/: missing');
    return;
  }
  if (!rootStat.isDirectory()) {
    problems.push('game/: not a directory');
    return;
  }

  let fileCount = 0;
  let byteCount = 0;

  const walk = async (dir: string, rel: string): Promise<void> => {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch (err) {
      problems.push(`game/${rel || '.'}: unreadable (${describe(err)})`);
      return;
    }
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

    for (const entry of entries) {
      const relPath = rel ? `${rel}/${entry.name}` : entry.name;
      const absPath = path.join(dir, entry.name);
      fileCount += 1;

      const relBytes = Buffer.byteLength(relPath, 'utf8');
      if (relBytes > pathCap) {
        problems.push(`game/${relPath}: path is ${relBytes} bytes (max ${pathCap})`);
      }

      let entryStat;
      try {
        entryStat = await lstat(absPath);
      } catch (err) {
        problems.push(`game/${relPath}: unreadable (${describe(err)})`);
        continue;
      }

      if (entryStat.isSymbolicLink()) {
        problems.push(`game/${relPath}: symbolic link`);
        continue;
      }
      if (entryStat.isDirectory()) {
        await walk(absPath, relPath);
        continue;
      }
      if (!entryStat.isFile()) {
        problems.push(`game/${relPath}: special file`);
        continue;
      }
      byteCount += entryStat.size;
    }
  };

  await walk(gameDir, '');

  if (fileCount > caps.game_max_files) {
    problems.push(`game/: ${fileCount} entries (max ${caps.game_max_files})`);
  }
  if (byteCount > caps.game_max_bytes) {
    problems.push(`game/: ${byteCount} bytes (max ${caps.game_max_bytes})`);
  }

  const indexPath = path.join(gameDir, 'index.html');
  try {
    const indexStat = await stat(indexPath);
    if (!indexStat.isFile()) {
      problems.push('game/index.html: not a regular file');
    } else if (indexStat.size > INDEX_HTML_MAX_BYTES) {
      problems.push(`game/index.html: ${indexStat.size} bytes (max ${INDEX_HTML_MAX_BYTES})`);
    }
  } catch {
    problems.push('game/index.html: missing');
  }
}

async function collectScreenshotProblems(shotsDir: string, problems: string[]): Promise<void> {
  let entries;
  try {
    entries = await readdir(shotsDir, { withFileTypes: true });
  } catch {
    return;
  }

  const maxImages = Math.min(caps.screenshots.max, DOSSIER_MAX_IMAGES);
  const maxBytes = Math.min(caps.screenshots.max_bytes, DOSSIER_MAX_BYTES);

  const names = entries
    .map((entry) => entry.name)
    .filter((name) => !name.startsWith('.'))
    .sort();

  let imageCount = 0;

  for (const name of names) {
    const absPath = path.join(shotsDir, name);

    let entryStat;
    try {
      entryStat = await lstat(absPath);
    } catch (err) {
      problems.push(`screenshots/${name}: unreadable (${describe(err)})`);
      continue;
    }

    if (!entryStat.isFile()) {
      problems.push(`screenshots/${name}: not a regular file`);
      continue;
    }

    imageCount += 1;
    if (imageCount > maxImages) {
      problems.push(`screenshots/${name}: image #${imageCount} exceeds max ${maxImages}`);
    }
    if (entryStat.size > maxBytes) {
      problems.push(`screenshots/${name}: ${entryStat.size} bytes (max ${maxBytes})`);
    }
    if (!SCREENSHOT_NAME.test(name)) {
      problems.push(`screenshots/${name}: bad name`);
    }

    const head = Buffer.alloc(8);
    try {
      const handle = await open(absPath, 'r');
      try {
        await handle.read(head, 0, 8, 0);
      } finally {
        await handle.close();
      }
    } catch (err) {
      problems.push(`screenshots/${name}: unreadable (${describe(err)})`);
      continue;
    }

    const isPng = PNG_MAGIC.every((byte, index) => head[index] === byte);
    const isJpeg = JPEG_MAGIC.every((byte, index) => head[index] === byte);
    if (!isPng && !isJpeg) {
      problems.push(`screenshots/${name}: not a PNG or JPEG`);
    }
  }
}

async function reportRefusals(outDir: string, err: DossierError): Promise<void> {
  const problems: string[] = [];
  await collectGameProblems(path.join(outDir, 'game'), problems);
  await collectScreenshotProblems(path.join(outDir, 'screenshots'), problems);

  const lines: string[] = ['dossier refused:', ''];
  if (problems.length === 0) {
    lines.push('  (no additional problems found)');
  } else {
    for (const problem of problems) lines.push(`  - ${problem}`);
  }
  lines.push('', err.message, '');
  process.stderr.write(lines.join('\n'));
}

async function main(): Promise<void> {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  await mkdir(outDir, { recursive: true });

  const here = path.dirname(fileURLToPath(import.meta.url));
  const gameSrc = path.join(here, 'game');
  const shotsSrc = path.join(here, 'screenshots');

  if (existsSync(gameSrc)) {
    await cp(gameSrc, path.join(outDir, 'game'), { recursive: true });
  }

  await mkdir(path.join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(shotsSrc)) {
    await cp(shotsSrc, path.join(outDir, 'screenshots'), { recursive: true });
  }

  try {
    const dossier = await buildDossier(outDir, caps);
    await writeFile(path.join(outDir, 'dossier.json'), `${JSON.stringify(dossier, null, 2)}\n`);
  } catch (err) {
    if (err instanceof DossierError) {
      await reportRefusals(outDir, err);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

await main();
