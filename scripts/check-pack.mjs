// Liste le contenu de chaque paquet publiable et échoue s'il contient un fichier ou un motif interdit.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const FORBIDDEN_FILES = [/(^|\/)\.env/, /\.(test|spec)\.[jt]sx?$/, /(^|\/)node_modules\//, /\.pem$/, /(^|\/)\.npmrc$/];
const SECRET_PATTERNS = [/npm_[A-Za-z0-9]{36}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /gh[pousr]_[A-Za-z0-9]{36}/];
const REQUIRED = ['package/package.json', 'package/LICENSE', 'package/README.md'];

const dirs = readdirSync('packages');
let failed = false;

for (const dir of dirs) {
  const pkgPath = join('packages', dir, 'package.json');
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  if (pkg.private) continue;

  const out = mkdtempSync(join(tmpdir(), 'pack-'));
  execFileSync('pnpm', ['pack', '--pack-destination', out], { cwd: join('packages', dir), stdio: 'pipe', shell: true });
  const tgz = readdirSync(out).find((f) => f.endsWith('.tgz'));
  const files = execFileSync('tar', ['-tzf', tgz], { cwd: out, encoding: 'utf8' }).split('\n').filter(Boolean);

  const problems = [];
  for (const f of files) if (FORBIDDEN_FILES.some((re) => re.test(f))) problems.push(`fichier interdit : ${f}`);
  for (const r of REQUIRED) if (!files.includes(r)) problems.push(`fichier requis absent : ${r}`);
  for (const f of files.filter((x) => !x.endsWith('/'))) {
    const content = execFileSync('tar', ['-xzOf', tgz, f], { cwd: out, encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 });
    for (const re of SECRET_PATTERNS) if (re.test(content)) problems.push(`secret probable dans ${f}`);
  }

  console.log(`${pkg.name} : ${files.length} fichier(s)${problems.length ? '' : ' OK'}`);
  problems.forEach((p) => console.error(`  - ${p}`));
  if (problems.length) failed = true;
  rmSync(out, { recursive: true, force: true });
}

process.exit(failed ? 1 : 0);
