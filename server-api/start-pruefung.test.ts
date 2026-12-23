import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { DEV_DEVICES, hasUrlCredentials, isLocalHostHeader, isLoopbackHost, startProblems } from './start-pruefung.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOCAL = { host: '127.0.0.1', trustProxy: false };
const GOOD_TOKEN = 'test-geraete-token-0123456789';

test('isLoopbackHost: nur dieser Rechner', () => {
  for (const host of ['127.0.0.1', '127.1.2.3', 'localhost', 'LOCALHOST', '::1', '[::1]']) assert.ok(isLoopbackHost(host), host);
  for (const host of ['0.0.0.0', '::', '192.168.1.5', '10.0.0.1', 'localhost.example', '127.0.0.1.example', '']) assert.ok(!isLoopbackHost(host), host);
});

test('isLocalHostHeader: mit und ohne Port, sonst nichts', () => {
  for (const host of ['127.0.0.1:3000', '127.0.0.1', 'localhost:3187', '[::1]:3000', '[::1]']) assert.ok(isLocalHostHeader(host), host);
  for (const host of [undefined, '', 'angreifer.example', 'kunibert.example:443', '192.168.1.5:3000', 'localhost.angreifer.example:3000']) assert.ok(!isLocalHostHeader(host), String(host));
});

test('Entwicklung: nur auf diesem Rechner und nicht hinter einem Proxy', () => {
  for (const NODE_ENV of [undefined, '', 'development', 'test']) {
    assert.deepEqual(startProblems({ NODE_ENV }, LOCAL), []);
    assert.match(startProblems({ NODE_ENV }, { ...LOCAL, host: '0.0.0.0' })[0], /HOST=127\.0\.0\.1/);
    assert.match(startProblems({ NODE_ENV }, { ...LOCAL, trustProxy: 'loopback' })[0], /NODE_ENV=production ist|NODE_ENV=production Pflicht/);
  }
});

test('ein Tippfehler in NODE_ENV ist kein stiller Entwicklungsmodus', () => {
  for (const NODE_ENV of ['Production', 'prod', 'production ', 'live']) {
    const problems = startProblems({ NODE_ENV }, LOCAL);
    assert.equal(problems.length, 1, NODE_ENV);
    assert.match(problems[0], /NODE_ENV/);
  }
});

test('Betrieb: kein öffentliches und kein kurzes Geräte-Token', () => {
  const start = (token: string | undefined, id: string | undefined = 'pi-1') =>
    startProblems({ NODE_ENV: 'production', PICASTAI_DEVICE_ID: id, PICASTAI_DEVICE_TOKEN: token }, { host: '0.0.0.0', trustProxy: 'loopback' });
  assert.deepEqual(start(GOOD_TOKEN), []);
  assert.deepEqual(start(undefined), [], 'ohne Token gibt es das Gerät nicht');
  for (const dev of DEV_DEVICES) assert.match(start(dev.token)[0], /öffentlich im Repo/);
  assert.match(start('kurz-1234')[0], /zu kurz/);
  assert.match(startProblems({ NODE_ENV: 'production', KUNIBERT_DEVICE_ID: 'pi-1', KUNIBERT_DEVICE_TOKEN: 'kurz-1234' }, LOCAL)[0], /zu kurz/, 'auch unter dem alten Namen');
  assert.deepEqual(startProblems({ PICASTAI_DEVICE_ID: 'pi-1', PICASTAI_DEVICE_TOKEN: DEV_DEVICES[0].token }, LOCAL), [], 'am eigenen Rechner erlaubt');
});

test('Schlüssel mit eingefügtem Zeilenumbruch und Adressen mit Passwort: Meldung ohne den Wert', () => {
  const problems = startProblems({ NODE_ENV: 'production' }, {
    ...LOCAL,
    anthropicApiKey: 'test-schluessel\n1234', sttApiKey: 'test-„schluessel“', ttsApiKey: 'test-schluessel-1234',
    sttUrl: 'https://name:geheim@sprache.example/v1', ttsUrl: 'https://sprache.example/v1', anthropicBaseUrl: 'https://api.anthropic.com', pocketTtsUrl: null,
  });
  assert.equal(problems.length, 3);
  assert.match(problems.join('\n'), /ANTHROPIC_API_KEY[\s\S]*PICASTAI_STT_API_KEY[\s\S]*PICASTAI_STT_URL/);
  assert.doesNotMatch(problems.join('\n'), /geheim|schluessel|sprache\.example/);
  assert.ok(hasUrlCredentials('http://nur-name@host'));
  for (const url of [null, undefined, '', 'kein url', 'https://host/pfad@teil']) assert.ok(!hasUrlCredentials(url));
});

/** Startet den echten Server mit einer Einstellung, mit der er nicht laufen darf; liefert Rückgabewert und Ausgabe. */
async function startAndExit(env: Record<string, string>): Promise<{ code: number | null; output: string }> {
  const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
    cwd: ROOT, env: { PATH: process.env.PATH || '', PORT: '0', ...(process.env.HOME ? { HOME: process.env.HOME } : {}), ...env }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (chunk: Buffer) => (output += chunk));
  child.stderr.on('data', (chunk: Buffer) => (output += chunk));
  const guard = setTimeout(() => child.kill('SIGKILL'), 60_000);
  const code = await new Promise<number | null>((resolve) => child.once('exit', resolve));
  clearTimeout(guard);
  return { code, output };
}

test('der echte Server startet mit bekannten Tokens nicht für das ganze Netz', async () => {
  const [open, typo] = await Promise.all([startAndExit({ HOST: '0.0.0.0' }), startAndExit({ NODE_ENV: 'Production', PICASTAI_DEVICE_TOKEN: 'geheim-geheim-geheim', PICASTAI_DEVICE_ID: 'pi-1' })]);
  assert.equal(open.code, 1, open.output);
  assert.match(open.output, /HOST=127\.0\.0\.1/);
  assert.equal(typo.code, 1, typo.output);
  assert.match(typo.output, /Tippfehler/);
  for (const { output } of [open, typo]) assert.doesNotMatch(output, /läuft auf|geheim-geheim/);
});
