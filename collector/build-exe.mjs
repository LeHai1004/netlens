/**
 * Builds standalone zero-clone NetLens Local Agent artifacts:
 *   1. collector/dist/netlens-collector.cjs          (cross-platform single-file Node script)
 *   2. collector/dist/netlens-collector-win-x64.exe  (standalone Windows x64 Node 24 SEA executable)
 *   3. collector/dist/SHA256SUMS.txt                 (verifiable SHA-256 checksums)
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(__dirname, 'dist');
const BUNDLE_CJS = path.join(DIST_DIR, 'netlens-collector.cjs');
const SEA_CONFIG = path.join(DIST_DIR, 'sea-config.json');
const SEA_BLOB = path.join(DIST_DIR, 'sea-prep.blob');
const EXE_OUT = path.join(DIST_DIR, 'netlens-collector-win-x64.exe');
const CHECKSUMS_OUT = path.join(DIST_DIR, 'SHA256SUMS.txt');

const NPX_BIN = process.platform === 'win32' ? 'npx.cmd' : 'npx';

function sha256File(filePath) {
  const hash = createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function run(cmd, args, cwd = ROOT) {
  console.log(`> ${cmd} ${args.join(' ')}`);
  execFileSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32' && cmd.endsWith('.cmd'),
  });
}

fs.mkdirSync(DIST_DIR, { recursive: true });

// 1. Bundle collector/entry-standalone.ts + zod + src/lib/core/* into one self-contained CJS file
const localEsbuild = path.join(
  ROOT,
  'video',
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'esbuild.cmd' : 'esbuild'
);
const esbuildCmd = fs.existsSync(localEsbuild) ? localEsbuild : NPX_BIN;
const esbuildArgs = [
  ...(esbuildCmd === NPX_BIN ? ['--yes', 'esbuild'] : []),
  'collector/entry-standalone.ts',
  '--bundle',
  '--platform=node',
  '--target=node24',
  '--format=cjs',
  '--minify',
  `--outfile=${BUNDLE_CJS}`,
];
run(esbuildCmd, esbuildArgs);

// 2. Generate Node 24 SEA blob
fs.writeFileSync(
  SEA_CONFIG,
  JSON.stringify(
    {
      main: BUNDLE_CJS,
      output: SEA_BLOB,
      disableExperimentalSEAWarning: true,
      useCodeCache: false,
    },
    null,
    2
  )
);
run(process.execPath, ['--experimental-sea-config', SEA_CONFIG]);

// 3. Copy Node 24 runtime executable and inject SEA blob via postject
fs.copyFileSync(process.execPath, EXE_OUT);
run(NPX_BIN, [
  '--yes',
  'postject',
  EXE_OUT,
  'NODE_SEA_BLOB',
  SEA_BLOB,
  '--sentinel-fuse',
  'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2',
]);

// Clean temporary build files
fs.rmSync(SEA_CONFIG, { force: true });
fs.rmSync(SEA_BLOB, { force: true });

// 4. Write SHA256SUMS.txt
const exeHash = sha256File(EXE_OUT);
const cjsHash = sha256File(BUNDLE_CJS);
fs.writeFileSync(
  CHECKSUMS_OUT,
  `${exeHash}  netlens-collector-win-x64.exe\n${cjsHash}  netlens-collector.cjs\n`,
  'utf8'
);

const exeMb = (fs.statSync(EXE_OUT).size / (1024 * 1024)).toFixed(2);
const cjsKb = (fs.statSync(BUNDLE_CJS).size / 1024).toFixed(1);
console.log('');
console.log(`Built ${EXE_OUT} (${exeMb} MB)`);
console.log(`Built ${BUNDLE_CJS} (${cjsKb} KB)`);
console.log(`Built ${CHECKSUMS_OUT}`);
