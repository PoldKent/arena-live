import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../tools/publicar-release.sh', import.meta.url));
const options = { skip: process.platform === 'win32' && 'el script corre en Linux' };

// Un repositorio de mentira y un «gh» que solo anota lo que se le pide.
function run({ releases = [], program = 'app', parts = false, version = '1.23.0', after = {}, env = {}, latest = 'v1.22.1' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'arena-release-'));
  try {
    const repo = join(dir, 'repo'), bin = join(dir, 'bin'), log = join(dir, 'gh.log');
    const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const put = files => { for (const [name, text] of Object.entries(files)) { mkdirSync(dirname(join(repo, name)), { recursive: true }); writeFileSync(join(repo, name), text); } git('add', '-A'); git('commit', '-qm', 'x'); return git('rev-parse', 'HEAD'); };
    mkdirSync(repo); mkdirSync(bin);
    git('init', '-qb', 'main');
    const built = put({ '.github/workflows/a.yml': '1', 'index.html': '1', 'creador-de-narradores/x': '1' });
    const head = Object.keys(after).length ? put(after) : built;
    git('remote', 'add', 'origin', repo);
    git('checkout', '-q', '--detach', built);
    writeFileSync(join(dir, 'list.json'), JSON.stringify(releases)); writeFileSync(join(dir, 'app.exe'), 'x'); if (parts) writeFileSync(join(dir, 'app.exe.partes.json'), '{}'); writeFileSync(join(dir, 'notes.md'), 'x'); writeFileSync(log, '');
    writeFileSync(join(bin, 'gh'), `#!/bin/sh\nif [ "$1" = api ]; then case "$2" in */latest) echo "${latest}"; exit;; esac; cat "${dir}/list.json"; else echo "$*" >> "${log}"; fi\n`); chmodSync(join(bin, 'gh'), 0o755);
    const result = spawnSync('bash', [script, program, version, join(dir, 'app.exe'), join(dir, 'notes.md')],
      { cwd: repo, encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, GITHUB_SHA: built, GITHUB_REPOSITORY: 'a/b', BORRADOR: '0', ...env } });
    return { status: result.status, out: result.stdout + result.stderr, calls: readFileSync(log, 'utf8').trim().split('\n').filter(Boolean), built, head };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const published = tag => ({ tag_name: tag, draft: false });

test('publica la app como última solo después de subir el .exe', options, () => {
  const { status, calls, built, out } = run({ releases: [published('v1.22.1'), published('creador-v2.0.0')] });
  assert.equal(status, 0, out);
  assert.equal(calls.length, 2);
  assert.match(calls[0], new RegExp(`^release create v1\\.23\\.0 .*app\\.exe --draft --prerelease=false --target ${built}`));
  assert.equal(calls[1], 'release edit v1.23.0 --draft=false --latest');
});

test('la lista de trozos se sube junto al .exe', options, () => {
  assert.match(run({ parts: true }).calls[0], /app\.exe \S*app\.exe\.partes\.json --draft/);
  assert.match(run({ parts: true, releases: [{ tag_name: 'v1.23.0', draft: true }] }).calls[0], /^release upload v1\.23\.0 .*\.partes\.json --clobber/);
});

test('un borrador que ya existe se actualiza y se publica; con BORRADOR=1 espera', options, () => {
  const releases = [{ tag_name: 'v1.23.0', draft: true }];
  assert.match(run({ releases }).calls.at(-1), /--draft=false --latest$/);
  const waiting = run({ releases, env: { BORRADOR: '1' } });
  assert.equal(waiting.status, 0);
  assert.ok(waiting.calls.length && !waiting.calls.some(call => call.includes('--draft=false')));
});

test('el Creador se publica como release normal y nunca como la última', options, () => {
  const { calls } = run({ program: 'creador', version: '2.0.0', releases: [published('v9.0.0')] });
  assert.match(calls[0], /^release create creador-v2\.0\.0 .*--prerelease=false /);
  assert.equal(calls[1], 'release edit creador-v2.0.0 --draft=false --latest=false');
  const marked = run({ program: 'creador', version: '2.0.1', releases: [{ ...published('creador-v2.0.1'), prerelease: true }] });
  assert.deepEqual(marked.calls, ['release edit creador-v2.0.1 --prerelease=false --latest=false']);
});

test('si GitHub pone al Creador como la última, la app vuelve a serlo', options, () => {
  const { calls } = run({ program: 'creador', version: '2.0.2', latest: 'creador-v2.0.2', releases: [published('v1.9.0'), published('v1.22.1')] });
  assert.equal(calls.at(-1), 'release edit v1.22.1 --latest');
});

test('no toca una versión publicada ni publica una más vieja que la actual', options, () => {
  assert.deepEqual(run({ releases: [published('v1.23.0')] }).calls, []);
  assert.deepEqual(run({ version: '1.9.0', releases: [published('v1.10.0')] }).calls, []);
});

test('si main cambió un flujo apunta al commit de main, salvo que el programa también cambiara', options, () => {
  const same = run({ after: { '.github/workflows/a.yml': '2', 'creador-de-narradores/x': '2' } });
  assert.equal(same.status, 0, same.out);
  assert.notEqual(same.head, same.built);
  assert.ok(same.calls[0].includes(`--target ${same.head}`));
  const changed = run({ after: { '.github/workflows/a.yml': '2', 'index.html': '2' } });
  assert.equal(changed.status, 1);
  assert.deepEqual(changed.calls, []);
});
