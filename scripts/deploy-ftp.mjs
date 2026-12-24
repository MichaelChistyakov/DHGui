/**
 * Upload dist/ to FTP (credentials from .env — never commit).
 *
 * Incremental via `.dist-md5-prev.json`.
 * Force full tree: DEPLOY_FTP_FULL=1 npm run deploy:ftp
 *
 * Credentials are read from `.env` in the project root; set FTP_ENV_FILE to a path
 * (relative to the root or absolute) to load them from another env file instead.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const distDir = resolve(root, 'dist');
const hashFile = resolve(root, '.dist-md5-prev.json');

function loadEnvFile(path) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq < 0) continue;
    const key = t.slice(0, eq).trim();
    let val = t.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env) || process.env[key] === '') {
      process.env[key] = val;
    }
  }
}

loadEnvFile(resolve(root, '.env'));
// Optional external env file with the same keys (e.g. shared hosting account)
if (process.env.FTP_ENV_FILE) {
  loadEnvFile(resolve(root, process.env.FTP_ENV_FILE));
}

const host = process.env.FTP_HOST?.trim();
const user = process.env.FTP_USER?.trim();
const pass = process.env.FTP_PASS ?? '';
const remoteDir = (process.env.FTP_REMOTE_DIR || '').replace(/\\/g, '/').replace(/\/+$/, '');
const port = Number(process.env.FTP_PORT || 21);
const secure =
  String(process.env.FTP_SECURE || 'false').toLowerCase() === 'true' ||
  String(process.env.FTP_SECURE) === '1';
const forceFull =
  String(process.env.DEPLOY_FTP_FULL || '') === '1' ||
  String(process.env.DEPLOY_FTP_FULL || '').toLowerCase() === 'true';

function fail(msg) {
  console.error(`[deploy:ftp] ${msg}`);
  process.exit(1);
}

if (!host || !user || !remoteDir) {
  fail('Set FTP_HOST, FTP_USER, FTP_REMOTE_DIR in .env (see .env.example).');
}
if (!existsSync(distDir)) {
  fail('dist/ missing — run `npm run build` first.');
}

function md5File(abs) {
  return createHash('md5').update(readFileSync(abs)).digest('hex');
}

async function walkFiles(dir, acc = []) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const ent of entries) {
    const abs = join(dir, ent.name);
    if (ent.isDirectory()) await walkFiles(abs, acc);
    else if (ent.isFile()) acc.push(abs);
  }
  return acc;
}

async function connect(Client) {
  const client = new Client(180_000);
  client.ftp.verbose = false;
  await client.access({ host, port, user, password: pass, secure });
  return client;
}

async function uploadOne(client, rel) {
  const local = join(distDir, rel);
  const remote = `${remoteDir}/${rel}`.replaceAll('\\', '/');
  const remoteParent = dirname(remote).replaceAll('\\', '/');
  await client.ensureDir(remoteParent);
  await client.uploadFrom(local, remote);
}

async function main() {
  let Client;
  try {
    ({ Client } = await import('basic-ftp'));
  } catch {
    fail('Install basic-ftp: `npm i -D basic-ftp`');
  }

  const hasPrev = existsSync(hashFile) && !forceFull;
  const prev = hasPrev ? JSON.parse(readFileSync(hashFile, 'utf8')) : {};
  const next = {};
  const files = await walkFiles(distDir);
  const changed = [];

  for (const abs of files) {
    const rel = relative(distDir, abs).replaceAll('\\', '/');
    const hash = md5File(abs);
    next[rel] = hash;
    if (prev[rel] !== hash) changed.push(rel);
  }

  // Always refresh shell if present so cache-busted loaders stay in sync.
  for (const f of ['index.html', 'assets/index.js', 'assets/index.css', 'assets/DHGui.js']) {
    if (next[f] && !changed.includes(f)) changed.push(f);
  }

  if (!changed.length) {
    console.log('[deploy:ftp] nothing changed — skip upload');
    writeFileSync(hashFile, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
    return;
  }

  console.log(
    `[deploy:ftp] ${changed.length} files → ftp://${host}:${port}${remoteDir}/` +
      (hasPrev ? '' : ' (first run / full)')
  );

  let client = await connect(Client);
  try {
    await client.ensureDir(remoteDir);
    for (const rel of changed) {
      let attempt = 0;
      for (;;) {
        attempt += 1;
        try {
          await uploadOne(client, rel);
          console.log(`  + ${rel}`);
          break;
        } catch (err) {
          const msg = err?.message || String(err);
          if (attempt >= 4) throw err;
          console.warn(`  ! ${rel} failed (${msg}) — reconnect ${attempt}/3`);
          try {
            client.close();
          } catch {
            /* ignore */
          }
          await new Promise((r) => setTimeout(r, 1500 * attempt));
          client = await connect(Client);
          await client.ensureDir(remoteDir);
        }
      }
    }
    writeFileSync(hashFile, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
    console.log('[deploy:ftp] done');
  } finally {
    try {
      client.close();
    } catch {
      /* ignore */
    }
  }
}

main().catch((err) => {
  console.error('[deploy:ftp]', err?.message || err);
  process.exit(1);
});
