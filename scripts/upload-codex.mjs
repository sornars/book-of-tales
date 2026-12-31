import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';

const AVAILABLE_GAMES = {
  futureking: {
    slug: 'futureking',
    defaultGameId: 'arthurian',
    talesPath: 'apps/futureking/public/tales.json',
  },
  scheherazade: {
    slug: 'scheherazade',
    defaultGameId: 'arabian',
    talesPath: 'apps/scheherazade/public/tales.json',
    requireExtrasKeys: ['encounterTables', 'reactionMatrices'],
  },
};

const STATE_FILE_REL = 'data/.codex-upload-state.json';

function parseArgs(argv) {
  let bucket = process.env.CODEX_R2_BUCKET || 'book-of-tales-codex';
  let dryRun = false;
  let ifChanged = false;
  let quietIfUnchanged = false;
  const selectedGames = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--if-changed') {
      ifChanged = true;
    } else if (arg === '--quiet-if-unchanged') {
      quietIfUnchanged = true;
    } else if (arg === '--bucket') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        throw new Error('Missing bucket name after --bucket.');
      }
      bucket = next;
      i += 1;
    } else if (arg.startsWith('--bucket=')) {
      bucket = arg.slice('--bucket='.length);
      if (!bucket) {
        throw new Error('Bucket name cannot be empty.');
      }
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: npm run upload:codex [-- futureking|scheherazade ...] [--bucket <name>] [--if-changed] [--quiet-if-unchanged] [--dry-run]',
      );
      process.exit(0);
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown flag "${arg}".`);
    } else if (Object.hasOwn(AVAILABLE_GAMES, arg)) {
      if (!selectedGames.includes(arg)) {
        selectedGames.push(arg);
      }
    } else {
      throw new Error(
        `Unknown game "${arg}". Expected one of: ${Object.keys(AVAILABLE_GAMES).join(', ')}.`,
      );
    }
  }

  return {
    bucket,
    dryRun,
    ifChanged,
    quietIfUnchanged,
    games: selectedGames.length > 0 ? selectedGames : Object.keys(AVAILABLE_GAMES),
  };
}

function readUploadState(statePath) {
  if (!fs.existsSync(statePath)) {
    return {};
  }
  try {
    const raw = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

function writeUploadState(statePath, state) {
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
}

function runWranglerPut(bucket, objectKey, filePath) {
  const isWin = process.platform === 'win32';
  const cmd = isWin ? 'npx.cmd' : 'npx';
  const args = [
    'wrangler',
    'r2',
    'object',
    'put',
    `${bucket}/${objectKey}`,
    `--file=${filePath}`,
    '--content-type=application/json',
    '--remote',
  ];

  const result = spawnSync(cmd, args, {
    stdio: 'inherit',
    shell: isWin,
  });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`Wrangler upload failed for ${bucket}/${objectKey} (exit ${result.status}).`);
  }
}

function main() {
  const { bucket, dryRun, ifChanged, quietIfUnchanged, games } = parseArgs(
    process.argv.slice(2),
  );
  const repoRoot = process.cwd();
  const statePath = path.resolve(repoRoot, STATE_FILE_REL);
  const state = readUploadState(statePath);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-upload-'));

  try {
    for (const gameKey of games) {
      const cfg = AVAILABLE_GAMES[gameKey];
      const absTalesPath = path.resolve(repoRoot, cfg.talesPath);

      if (!fs.existsSync(absTalesPath)) {
        if (ifChanged) {
          if (!quietIfUnchanged) {
            console.log(`[${cfg.slug}] skipping (no local ${cfg.talesPath}).`);
          }
          continue;
        }
        throw new Error(
          `Missing ${cfg.talesPath}. Generate or place the local tales.json before uploading.`,
        );
      }

      const rawBuffer = fs.readFileSync(absTalesPath);
      const sha256 = crypto.createHash('sha256').update(rawBuffer).digest('hex');
      const lastUploadedSha = state?.[bucket]?.[cfg.slug];

      if (ifChanged && lastUploadedSha === sha256) {
        if (!quietIfUnchanged) {
          console.log(`[${cfg.slug}] unchanged (sha256=${sha256.slice(0, 12)}...), skipping.`);
        }
        continue;
      }

      const parsed = JSON.parse(rawBuffer.toString('utf8'));
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !parsed.entries ||
        typeof parsed.entries !== 'object' ||
        Array.isArray(parsed.entries)
      ) {
        throw new Error(`Invalid codex dataset in ${cfg.talesPath}: missing entries object.`);
      }

      const entryCount = Object.keys(parsed.entries).length;
      if (entryCount === 0) {
        throw new Error(`Invalid codex dataset in ${cfg.talesPath}: entries cannot be empty.`);
      }

      const extras =
        parsed.extras && typeof parsed.extras === 'object' && !Array.isArray(parsed.extras)
          ? parsed.extras
          : null;

      if (Array.isArray(cfg.requireExtrasKeys)) {
        for (const reqKey of cfg.requireExtrasKeys) {
          const val = extras ? extras[reqKey] : null;
          if (!val || typeof val !== 'object' || Array.isArray(val) || Object.keys(val).length === 0) {
            throw new Error(
              `Invalid codex dataset in ${cfg.talesPath}: missing or empty extras.${reqKey}. Re-run parse_tales.py with matrices.json attached before uploading.`,
            );
          }
        }
      }

      const encounterTableCount =
        extras?.encounterTables &&
        typeof extras.encounterTables === 'object' &&
        !Array.isArray(extras.encounterTables)
          ? Object.keys(extras.encounterTables).length
          : undefined;
      const reactionMatrixCount =
        extras?.reactionMatrices &&
        typeof extras.reactionMatrices === 'object' &&
        !Array.isArray(extras.reactionMatrices)
          ? Object.keys(extras.reactionMatrices).length
          : undefined;
      const soloQuestCount = Array.isArray(extras?.soloQuests)
        ? extras.soloQuests.length
        : undefined;
      const anniversary40EntryCount =
        extras?.anniversary40?.entries &&
        typeof extras.anniversary40.entries === 'object' &&
        !Array.isArray(extras.anniversary40.entries)
          ? Object.keys(extras.anniversary40.entries).length
          : undefined;

      const rawMeta = parsed.meta && typeof parsed.meta === 'object' ? parsed.meta : {};
      const uploadedAt = new Date().toISOString();
      const metaPayload = {
        gameId: typeof rawMeta.gameId === 'string' && rawMeta.gameId ? rawMeta.gameId : cfg.defaultGameId,
        sha256,
        entryCount,
        ...(encounterTableCount !== undefined ? { encounterTableCount } : {}),
        ...(reactionMatrixCount !== undefined ? { reactionMatrixCount } : {}),
        ...(soloQuestCount !== undefined ? { soloQuestCount } : {}),
        ...(anniversary40EntryCount !== undefined ? { anniversary40EntryCount } : {}),
        generatedAt:
          typeof rawMeta.generatedAt === 'string' && rawMeta.generatedAt
            ? rawMeta.generatedAt
            : uploadedAt,
        uploadedAt,
        bytes: rawBuffer.byteLength,
      };

      const talesObjectKey = `${cfg.slug}/tales.json`;
      const metaObjectKey = `${cfg.slug}/meta.json`;
      const tempMetaPath = path.join(tempDir, `${cfg.slug}.meta.json`);
      fs.writeFileSync(tempMetaPath, `${JSON.stringify(metaPayload, null, 2)}\n`, 'utf8');

      const summaryParts = [];
      if (encounterTableCount !== undefined || reactionMatrixCount !== undefined) {
        summaryParts.push(`tables=${encounterTableCount ?? 0}`);
        summaryParts.push(`matrices=${reactionMatrixCount ?? 0}`);
      }
      if (soloQuestCount !== undefined) {
        summaryParts.push(`soloQuests=${soloQuestCount}`);
      }
      if (anniversary40EntryCount !== undefined) {
        summaryParts.push(`anniversary40Entries=${anniversary40EntryCount}`);
      }
      const extrasSummary = summaryParts.length > 0 ? `, ${summaryParts.join(', ')}` : '';

      console.log(
        `[${cfg.slug}] ${entryCount} entries${extrasSummary}, ${rawBuffer.byteLength} bytes, sha256=${sha256.slice(0, 12)}...`,
      );

      if (dryRun) {
        console.log(`  dry-run: would put ${bucket}/${talesObjectKey} <- ${cfg.talesPath}`);
        console.log(`  dry-run: would put ${bucket}/${metaObjectKey} <- ${JSON.stringify(metaPayload)}`);
      } else {
        // Upload tales.json first so clients checking meta.json never see a hash ahead of its payload.
        console.log(`  uploading ${bucket}/${talesObjectKey}...`);
        runWranglerPut(bucket, talesObjectKey, absTalesPath);
        console.log(`  uploading ${bucket}/${metaObjectKey}...`);
        runWranglerPut(bucket, metaObjectKey, tempMetaPath);

        if (!state[bucket] || typeof state[bucket] !== 'object') {
          state[bucket] = {};
        }
        state[bucket][cfg.slug] = sha256;
        writeUploadState(statePath, state);
      }
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main();
