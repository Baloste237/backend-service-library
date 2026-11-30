// Installe chaque paquet publiable depuis son tarball dans un projet vierge (sans .npmrc) puis charge
// chaque point d'entrée en ESM et en CJS. Échoue si une dépendance manque, si un entrée ne se charge pas
// ou si ESM et CJS n'exposent pas les mêmes exports. À exécuter après `pnpm build`.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Dépendances parentes que le projet consommateur installe lui-même (voir le README de chaque paquet).
const CONSUMER_DEPENDENCIES = ['zod@4', 'express@5', '@aws-sdk/client-s3'];

const run = (command, args, cwd) =>
  execFileSync(command, args, { cwd, stdio: 'pipe', shell: process.platform === 'win32' && command !== process.execPath, encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 });

const packages = readdirSync('packages')
  .map((dir) => ({ dir, pkg: JSON.parse(readFileSync(join('packages', dir, 'package.json'), 'utf8')) }))
  .filter(({ pkg }) => !pkg.private);

if (!packages.length) {
  console.log('Aucun paquet publiable.');
  process.exit(0);
}

const root = mkdtempSync(join(tmpdir(), 'check-install-'));
const packs = join(root, 'packs');
const project = join(root, 'projet');
mkdirSync(packs);
mkdirSync(project);

let failed = false;
const fail = (message) => {
  console.error(`  - ${message}`);
  failed = true;
};

try {
  for (const { dir } of packages) run('pnpm', ['pack', '--pack-destination', packs], join('packages', dir));
  const tarballs = readdirSync(packs).map((f) => join(packs, f));

  // Projet vierge : aucun .npmrc, aucun registre privé.
  writeFileSync(join(project, 'package.json'), JSON.stringify({ name: 'projet-vierge', private: true }));
  run('npm', ['install', '--no-audit', '--no-fund', ...tarballs, ...CONSUMER_DEPENDENCIES], project);

  // Points d'entrée à charger : la racine, plus chaque sous-chemin déclaré dans `exports`.
  const entries = [];
  for (const { pkg } of packages) {
    entries.push(pkg.name);
    for (const key of Object.keys(pkg.exports ?? {})) {
      if (key !== '.' && key !== './package.json') entries.push(`${pkg.name}/${key.slice(2)}`);
    }
  }

  writeFileSync(
    join(project, 'esm.mjs'),
    `const out = {};\nfor (const name of ${JSON.stringify(entries)}) out[name] = Object.keys(await import(name)).sort();\nconsole.log(JSON.stringify(out));\n`,
  );
  writeFileSync(
    join(project, 'cjs.cjs'),
    `const out = {};\nfor (const name of ${JSON.stringify(entries)}) out[name] = Object.keys(require(name)).sort();\nconsole.log(JSON.stringify(out));\n`,
  );

  const esm = JSON.parse(run(process.execPath, ['esm.mjs'], project));
  const cjs = JSON.parse(run(process.execPath, ['cjs.cjs'], project));

  for (const name of entries) {
    const a = (esm[name] ?? []).filter((k) => k !== 'default');
    const b = (cjs[name] ?? []).filter((k) => k !== 'default');
    if (!a.length) fail(`${name} : aucun export en ESM`);
    else if (JSON.stringify(a) !== JSON.stringify(b)) fail(`${name} : exports différents entre ESM et CJS`);
    else console.log(`${name} : ${a.length} export(s) ESM et CJS OK`);
  }
} catch (error) {
  fail(`échec de l'installation ou du chargement : ${String(error.stderr || error.stdout || error.message).slice(0, 800)}`);
} finally {
  rmSync(root, { recursive: true, force: true });
}

process.exit(failed ? 1 : 0);
