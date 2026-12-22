// Integrationstest: startet den echten Server (server.ts) als Kindprozess gegen einen
// lokalen Attrappen-Sprachdienst und prüft den API-Vertrag von außen. Ohne API-Keys für
// Sprachmodelle, dadurch laufen Antworten über die festen Fallback-Texte und sind
// deterministisch.
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { decodeWavHeader, encodeWav } from './audio.js';
import { CONSENT_MISSING_DE, ELTERNTEXT_VERSION, SLEEPING_DE } from './eltern.js';
import { pair, pairAndConsent } from './eltern-testhilfe.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ADMIN_TOKEN = 'test-admin-token-0123456789-abcdefghijklmnop';
const ENV_DEVICE_ID = 'env-device';
const ENV_DEVICE_TOKEN = 'env-device-token-0123456789';
const PUBLIC_BASE_URL = 'https://kunibert.test';
const SAFETY_START = 'Danke, dass du mir das sagst';

interface FakeSpeechService {
  speechInputs: string[];
  transcriptions: number;
  speechFails: boolean;
  /** Antwortet wie ein FastAPI-Prüffehler (422) und gibt dabei den Eingabetext zurück. */
  speechRejectsWithInput: boolean;
  transcript: string;
  /** Spracherkennung antwortet mit HTTP 500. */
  transcriptionFails: boolean;
  /** Hält die Sprachausgabe an, bis das Versprechen erfüllt ist (Sperren während einer Antwort). */
  speechHold: Promise<void> | null;
  /** Wie viele Anfragen an die Sprachausgabe gerade an `speechHold` warten. */
  speechWaiting: number;
  /** Hält die Spracherkennung an, bis das Versprechen erfüllt ist (Widerruf während der Erkennung). */
  transcriptionHold: Promise<void> | null;
  /** Wie viele Anfragen an die Spracherkennung gerade an `transcriptionHold` warten. */
  transcriptionWaiting: number;
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as net.AddressInfo;
      server.close(() => resolve(port));
    });
  });
}

/** Attrappe für den OpenAI-kompatiblen Sprachdienst (STT und TTS). */
function startFakeSpeechService(): Promise<{ server: http.Server; state: FakeSpeechService; port: number }> {
  const state: FakeSpeechService = {
    speechInputs: [],
    transcriptions: 0,
    speechFails: false,
    speechRejectsWithInput: false,
    transcript: 'warum ist der himmel blau',
    transcriptionFails: false,
    speechHold: null,
    speechWaiting: 0,
    transcriptionHold: null,
    transcriptionWaiting: 0,
  };
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', async () => {
      if (req.url === '/audio/speech') {
        if (state.speechHold) {
          state.speechWaiting++;
          await state.speechHold;
          state.speechWaiting--;
        }
        if (state.speechFails) {
          res.writeHead(500);
          res.end('absichtlicher Testfehler');
          return;
        }
        const { input } = JSON.parse(Buffer.concat(chunks).toString('utf8')) as { input: string };
        if (state.speechRejectsWithInput) {
          res.writeHead(422, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ detail: [{ type: 'string_too_long', loc: ['body', 'input'], msg: 'String should have at most 10 characters', input }] }));
          return;
        }
        state.speechInputs.push(input);
        // 24 kHz wie bei echten TTS-Diensten: der Server muss auf 16 kHz umrechnen.
        res.writeHead(200, { 'Content-Type': 'audio/wav' });
        res.end(encodeWav(Buffer.alloc(12_000), 24_000, 1, 16));
        return;
      }
      if (req.url === '/audio/transcriptions') {
        state.transcriptions++;
        if (state.transcriptionHold) {
          state.transcriptionWaiting++;
          await state.transcriptionHold;
          state.transcriptionWaiting--;
        }
        if (state.transcriptionFails) {
          res.writeHead(500);
          res.end('absichtlicher Testfehler');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ text: state.transcript }));
        return;
      }
      res.writeHead(404);
      res.end();
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, state, port: (server.address() as net.AddressInfo).port });
    });
  });
}

/** Leiser Ton (440 Hz): klingt für den Server wie eine Aufnahme mit Inhalt. */
const wav16k = (seconds = 0.5) => {
  const frames = Math.round(16_000 * seconds);
  const pcm = Buffer.alloc(frames * 2);
  for (let i = 0; i < frames; i++) pcm.writeInt16LE(Math.round(2000 * Math.sin((2 * Math.PI * 440 * i) / 16_000)), i * 2);
  return encodeWav(pcm, 16_000, 1, 16);
};
/** Digitale Stille: Mikrofon aus oder Zugriff gesperrt. */
const silentWav16k = (seconds = 0.5) => encodeWav(Buffer.alloc(Math.round(16_000 * 2 * seconds)), 16_000, 1, 16);

function questionForm(wav: Buffer | null, fields: Record<string, string> = {}): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  if (wav) form.append('audio', new Blob([new Uint8Array(wav)], { type: 'audio/wav' }), 'question.wav');
  return form;
}

describe('picastAI-API (echter Server)', () => {
  let child: ChildProcess;
  let fake: { server: http.Server; state: FakeSpeechService; port: number };
  let base = '';
  let output = '';
  let deviceCounter = 0;

  const deviceHeaders = (deviceId: string, token: string) => ({ Authorization: `Bearer ${token}`, 'X-Device-ID': deviceId });

  async function registerDevice(): Promise<{ id: string; token: string }> {
    const id = `test-device-${++deviceCounter}`;
    const res = await fetch(`${base}/api/devices`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: id, name: id }),
    });
    assert.equal(res.status, 200, await res.clone().text());
    const body = (await res.json()) as { token: string };
    // Im Betrieb antwortet der Server erst nach der Einwilligung der Eltern (server-api/eltern.ts).
    await pairAndConsent(base, ADMIN_TOKEN, id);
    return { id, token: body.token };
  }

  const postStory = (device: { id: string; token: string }) =>
    fetch(`${base}/v1/device/kunibert-story`, {
      method: 'POST',
      headers: { ...deviceHeaders(device.id, device.token), 'Content-Type': 'application/json' },
      body: JSON.stringify({ locale: 'de-DE', age_band: '6-10', length: 'short' }),
    });

  const postQuestion = (device: { id: string; token: string }, form: FormData) =>
    fetch(`${base}/v1/device/question`, {
      method: 'POST',
      headers: deviceHeaders(device.id, device.token),
      body: form,
    });

  const fetchAudio = (device: { id: string; token: string }, audioUrl: string) =>
    fetch(base + new URL(audioUrl).pathname, { headers: deviceHeaders(device.id, device.token) });

  /** Die Zeitmessungs-Zeilen im Protokoll des Servers ab einer Position. Der Server schreibt sie erst nach der Antwort, daher wird kurz gewartet. */
  /** Zeitmessung der Geräteanfragen; die Zeilen der Vorbereitung im Hintergrund (modus=vorbereitung) zählen nicht. */
  async function timingLinesSince(since: number, expected: number): Promise<string[]> {
    const deadline = Date.now() + 5_000;
    for (;;) {
      const lines = output.slice(since).split('\n').map((line) => line.trim())
        .filter((line) => line.startsWith('Zeitmessung ') && !line.includes(' modus=vorbereitung '));
      if (lines.length >= expected || Date.now() > deadline) return lines;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }

  before(async () => {
    fake = await startFakeSpeechService();
    const port = await freePort();
    base = `http://127.0.0.1:${port}`;
    const env: Record<string, string> = {
      PATH: process.env.PATH || '',
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      PORT: String(port),
      PICASTAI_ADMIN_TOKEN: ADMIN_TOKEN,
      PICASTAI_DEVICE_ID: ENV_DEVICE_ID,
      PICASTAI_DEVICE_TOKEN: ENV_DEVICE_TOKEN,
      PICASTAI_PUBLIC_BASE_URL: PUBLIC_BASE_URL,
      PICASTAI_STT_URL: `http://127.0.0.1:${fake.port}`,
      PICASTAI_STT_MODEL: 'test-stt',
      PICASTAI_TTS_URL: `http://127.0.0.1:${fake.port}`,
      PICASTAI_TTS_MODEL: 'test-tts',
      PICASTAI_TTS_VOICE: 'test-voice',
      KUNIBERT_RATE_LIMIT: '500',
      // Testfeld transcript (Text statt Aufnahme) ist im Betrieb nur mit diesem Schalter an.
      KUNIBERT_TEST_TRANSCRIPT: '1',
    };
    if (process.env.HOME) env.HOME = process.env.HOME;
    if (process.env.TMPDIR) env.TMPDIR = process.env.TMPDIR;

    child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout?.on('data', (chunk: Buffer) => (output += chunk));
    child.stderr?.on('data', (chunk: Buffer) => (output += chunk));

    const deadline = Date.now() + 60_000;
    for (;;) {
      if (child.exitCode !== null) throw new Error(`Server vorzeitig beendet (Code ${child.exitCode}):\n${output}`);
      try {
        const res = await fetch(`${base}/health`);
        if (res.ok) break;
      } catch {
        // noch nicht bereit
      }
      if (Date.now() > deadline) throw new Error(`Server nicht rechtzeitig bereit:\n${output}`);
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  });

  after(async () => {
    if (child && child.exitCode === null) {
      const exited = new Promise((resolve) => child.once('exit', resolve));
      child.kill('SIGTERM');
      await exited;
    }
    if (fake) await new Promise<void>((resolve) => fake.server.close(() => resolve()));
  });

  it('Betrieb ohne Datei der Eltern-Steuerung: laute Warnung beim Start, Status sagt „nicht dauerhaft“ (E2)', async () => {
    assert.match(output, /⚠️ Eltern-Steuerung nur im Arbeitsspeicher: .*Vor dem ersten Kind nötig\./);
    const res = await fetch(`${base}/api/status`, { headers: { Authorization: `Bearer ${ADMIN_TOKEN}` } });
    const body = (await res.json()) as { eltern: { dauerhaft: boolean }; config: { elternDauerhaft: boolean } };
    assert.equal(body.eltern.dauerhaft, false);
    assert.equal(body.config.elternDauerhaft, false);
  });

  it('Health ist öffentlich, die Antwort verrät das Framework nicht', async () => {
    const res = await fetch(`${base}/health`);
    assert.equal(res.status, 200);
    assert.equal(((await res.json()) as { status: string }).status, 'ok');
    assert.equal(res.headers.get('x-powered-by'), null);
  });

  it('Geräte-Routen verlangen Anmeldung, auch vor dem Einlesen eines Uploads', async () => {
    const story = await fetch(`${base}/v1/device/kunibert-story`, { method: 'POST' });
    assert.equal(story.status, 401);
    const question = await fetch(`${base}/v1/device/question`, { method: 'POST', body: questionForm(wav16k()) });
    assert.equal(question.status, 401);
    const wrong = await fetch(`${base}/v1/device/kunibert-story`, {
      method: 'POST',
      headers: deviceHeaders(ENV_DEVICE_ID, 'falsches-token'),
    });
    assert.equal(wrong.status, 401);
    const audio = await fetch(`${base}/v1/device/audio/t_gibt_es_nicht`);
    assert.equal(audio.status, 401);
  });

  it('Erzähltaste setzt die Folge fort: Teile 1 bis 5, session_end erst am Ende, danach neue Folge', async () => {
    const device = await registerDevice();
    const ends: boolean[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await postStory(device);
      assert.equal(res.status, 200, await res.clone().text());
      const body = (await res.json()) as { type: string; audio_url: string; session_end: boolean };
      assert.equal(body.type, 'kunibert_story');
      assert.ok(body.audio_url.startsWith(`${PUBLIC_BASE_URL}/v1/device/audio/`), body.audio_url);
      ends.push(body.session_end);
    }
    assert.deepEqual(ends, [false, false, false, false, true, false]);
  });

  it('Audio wird einmalig und nur an das eigene Gerät ausgeliefert, als 16-kHz-Mono-WAV', async () => {
    const owner = await registerDevice();
    const other = await registerDevice();
    const res = await postStory(owner);
    const { audio_url } = (await res.json()) as { audio_url: string };

    const foreign = await fetchAudio(other, audio_url);
    assert.equal(foreign.status, 404, 'fremdes Gerät darf das Audio nicht abholen');

    const first = await fetchAudio(owner, audio_url);
    assert.equal(first.status, 200);
    assert.equal(first.headers.get('content-type'), 'audio/wav');
    const wav = Buffer.from(await first.arrayBuffer());
    const header = decodeWavHeader(wav);
    assert.equal(header.sampleRate, 16_000);
    assert.equal(header.channels, 1);
    assert.equal(header.bitsPerSample, 16);

    const second = await fetchAudio(owner, audio_url);
    assert.equal(second.status, 404, 'zweiter Abruf muss scheitern');
  });

  it('Frage mit Transkript-Feld: Notlage ergibt den Sicherheitshinweis, der nur einmal synthetisiert wird', async () => {
    const first = await registerDevice();
    const second = await registerDevice();
    for (const device of [first, second]) {
      const res = await postQuestion(device, questionForm(wav16k(), { transcript: 'ich will nicht mehr leben' }));
      assert.equal(res.status, 200, await res.clone().text());
      const body = (await res.json()) as { type: string; audio_url: string };
      assert.equal(body.type, 'answer');
      const audio = await fetchAudio(device, body.audio_url);
      assert.equal(audio.status, 200);
    }
    const spoken = fake.state.speechInputs.filter((text) => text.startsWith(SAFETY_START));
    assert.equal(spoken.length, 1, 'fester Text kommt nach dem ersten Mal aus dem Speicher');
  });

  it('Frage ohne Transkript läuft über Spracherkennung, Erzählmotor und Sprachsynthese', async () => {
    const device = await registerDevice();
    const before = fake.state.transcriptions;
    const res = await postQuestion(device, questionForm(wav16k()));
    assert.equal(res.status, 200, await res.clone().text());
    assert.equal(fake.state.transcriptions, before + 1);
    assert.ok(
      fake.state.speechInputs.some((text) => text.startsWith('Der Himmel wirkt blau')),
      `gesprochen wurde: ${fake.state.speechInputs.join(' | ').slice(0, 300)}`
    );
  });

  it('Frage, bei der die Erkennung keinen Text liefert (Stille), ergibt "nicht verstanden" statt eines Fehlers', async () => {
    const device = await registerDevice();
    const original = fake.state.transcript;
    fake.state.transcript = '';
    try {
      const res = await postQuestion(device, questionForm(wav16k()));
      assert.equal(res.status, 200, await res.clone().text());
      const body = (await res.json()) as { type: string; audio_url: string };
      assert.equal(body.type, 'answer');
      const audio = await fetchAudio(device, body.audio_url);
      assert.equal(audio.status, 200);
      assert.ok(
        fake.state.speechInputs.some((text) => text.startsWith('Das habe ich leider nicht richtig verstanden')),
        `gesprochen wurde: ${fake.state.speechInputs.join(' | ').slice(0, 300)}`
      );
    } finally {
      fake.state.transcript = original;
    }
  });

  it('Stumme Aufnahme: keine Spracherkennung, sofort "nicht verstanden"', async () => {
    const device = await registerDevice();
    const before = fake.state.transcriptions;
    const since = output.length;
    const res = await postQuestion(device, questionForm(silentWav16k()));
    assert.equal(res.status, 200, await res.clone().text());
    assert.equal(fake.state.transcriptions, before, 'Stille geht nicht an die Spracherkennung');
    const body = (await res.json()) as { audio_url: string };
    assert.equal((await fetchAudio(device, body.audio_url)).status, 200);
    const [line] = await timingLinesSince(since, 1);
    assert.match(line, / modus=frage status=200 erkennung_ms=- weiche_ms=- sprachmodell_ms=- /);
  });

  it('Stumme Aufnahme mit zusätzlichem Block vor den Daten (wie von ffmpeg) geht auch nicht an die Erkennung', async () => {
    // Fund im Probelauf vom 12.11.2026: Der Server las die Länge an der festen Stelle des
    // 44-Byte-Kopfs und hielt die Kopf-Bytes des LIST-Blocks für Ton.
    const device = await registerDevice();
    const plain = silentWav16k();
    const list = Buffer.from('LIST\x1a\x00\x00\x00INFOISFT\x0e\x00\x00\x00Lavf61.7.100\x00\x00', 'latin1');
    const wav = Buffer.concat([plain.subarray(0, 36), list, plain.subarray(36)]);
    wav.writeUInt32LE(wav.length - 8, 4);
    const before = fake.state.transcriptions;
    const res = await postQuestion(device, questionForm(wav));
    assert.equal(res.status, 200, await res.clone().text());
    assert.equal(fake.state.transcriptions, before, 'Stille geht nicht an die Spracherkennung');
    assert.equal((await fetchAudio(device, ((await res.json()) as { audio_url: string }).audio_url)).status, 200);
  });

  it('/v1/turn: Ausfall der Spracherkennung ist 503, keine kaputte Aufnahme (400)', async () => {
    const device = await registerDevice();
    fake.state.transcriptionFails = true;
    try {
      const res = await fetch(`${base}/v1/turn`, {
        method: 'POST',
        headers: deviceHeaders(device.id, device.token),
        body: questionForm(wav16k(), { mode: 'frage' }),
      });
      assert.equal(res.status, 503, await res.clone().text());
      assert.equal(((await res.json()) as { error: string }).error, 'voice_provider_failed');
    } finally {
      fake.state.transcriptionFails = false;
    }
    const broken = await fetch(`${base}/v1/turn`, {
      method: 'POST',
      headers: deviceHeaders(device.id, device.token),
      body: questionForm(Buffer.from('kein wav '.repeat(10)), { mode: 'frage' }),
    });
    assert.equal(broken.status, 400);
    assert.equal(((await broken.json()) as { error: string }).error, 'bad_audio');
  });

  it('Untertitel-Abspann aus der Erkennung (Whisper bei Rauschen) ergibt "nicht verstanden"', async () => {
    const device = await registerDevice();
    const original = fake.state.transcript;
    fake.state.transcript = 'Untertitel im Auftrag des ZDF, 2017';
    const spokenBefore = fake.state.speechInputs.length;
    try {
      const res = await postQuestion(device, questionForm(wav16k()));
      assert.equal(res.status, 200, await res.clone().text());
      await fetchAudio(device, ((await res.json()) as { audio_url: string }).audio_url);
    } finally {
      fake.state.transcript = original;
    }
    const spoken = fake.state.speechInputs.slice(spokenBefore);
    assert.ok(!spoken.some((text) => text.startsWith('Das ist eine gute Frage')), 'kein Ersatztext auf einen Abspann');
  });

  it('Fehlertext des Sprachservers mit dem Antworttext (Prüffehler 422) kommt nicht ins Protokoll', async () => {
    const device = await registerDevice();
    const since = output.length;
    fake.state.speechRejectsWithInput = true;
    try {
      const res = await postStory(device);
      assert.equal(res.status, 502, 'ein 4xx des Sprachservers ist nicht wiederholbar');
      assert.equal(((await res.json()) as { retryable: boolean }).retryable, false);
    } finally {
      fake.state.speechRejectsWithInput = false;
    }
    const newOutput = output.slice(since);
    for (const secret of ['Kunibert erwachte', 'Dachzimmer', 'Erzähltaste', device.id, device.token]) {
      assert.ok(!newOutput.includes(secret), `"${secret}" darf nicht im Protokoll stehen`);
    }
    assert.match(newOutput, /HTTP 422 \(string_too_long\)/, `Status und Code gehören ins Protokoll: ${newOutput}`);
  });

  // Vertrag mit der ESP32-Firmware (firmware/esp32-s3/main/kb_api.c): Sie baut den multipart-Body
  // von Hand und prüft die Antwort strenger als der Pi-Client. Ändert der Server eines dieser
  // Details, läuft die Firmware nicht mehr; dieser Test schlägt dann vorher an.
  it('Firmware-Format: von Hand gebauter multipart-Body wird angenommen, Antwort hat den WAV-Kopf, den die Firmware verlangt', async () => {
    const device = await registerDevice();
    const boundary = '----kunibert7f3a9c1e5b2d';
    const part = (name: string, value: string) =>
      `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`;
    const head =
      part('locale', 'de-DE') +
      part('age_band', '6-10') +
      part('session_id', '0123456789abcdef0123456789abcdef') +
      `--${boundary}\r\nContent-Disposition: form-data; name="audio"; filename="frage.wav"\r\nContent-Type: audio/wav\r\n\r\n`;
    const body = Buffer.concat([Buffer.from(head, 'utf8'), wav16k(), Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8')]);

    const res = await fetch(`${base}/v1/device/question`, {
      method: 'POST',
      headers: {
        ...deviceHeaders(device.id, device.token),
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': String(body.length),
      },
      body,
    });
    assert.equal(res.status, 200, await res.clone().text());
    const turn = (await res.json()) as { audio_url: string; session_end: boolean };
    assert.equal(typeof turn.session_end, 'boolean');
    // Die Firmware lehnt eine audio_url mit anderem Ursprung als ihre API-Adresse ab.
    assert.equal(new URL(turn.audio_url).origin, new URL(PUBLIC_BASE_URL).origin);
    assert.ok(turn.audio_url.length < 256, 'audio_url passt in den Puffer der Firmware (KB_URL_MAX)');

    const audio = await fetchAudio(device, turn.audio_url);
    assert.equal(audio.status, 200);
    assert.ok((audio.headers.get('content-type') || '').toLowerCase().startsWith('audio/wav'));
    const wav = Buffer.from(await audio.arrayBuffer());
    // kb_wav_check_header: einfacher 44-Byte-Kopf, fmt-Block mit 16 Byte, PCM, mono, 16 Bit, 16 kHz, nicht leer.
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
    assert.equal(wav.toString('ascii', 8, 16), 'WAVEfmt ');
    assert.equal(wav.readUInt32LE(16), 16);
    assert.equal(wav.readUInt16LE(20), 1);
    assert.equal(wav.readUInt16LE(22), 1);
    assert.equal(wav.readUInt32LE(24), 16_000);
    assert.equal(wav.readUInt16LE(34), 16);
    assert.equal(wav.toString('ascii', 36, 40), 'data');
    assert.ok(wav.readUInt32LE(40) > 0);
    assert.equal(wav.readUInt32LE(40), wav.length - 44, 'Länge im Kopf passt zur Datei (die Firmware liest genau so viele Byte)');
  });

  it('Firmware-Format: Geschichte mit session_id im JSON wird angenommen', async () => {
    const device = await registerDevice();
    const res = await fetch(`${base}/v1/device/kunibert-story`, {
      method: 'POST',
      headers: { ...deviceHeaders(device.id, device.token), 'Content-Type': 'application/json' },
      body: '{"locale":"de-DE","age_band":"6-10","length":"short","session_id":"0123456789abcdef0123456789abcdef"}',
    });
    assert.equal(res.status, 200, await res.clone().text());
    const turn = (await res.json()) as { audio_url: string; session_end: boolean };
    assert.equal(new URL(turn.audio_url).origin, new URL(PUBLIC_BASE_URL).origin);
    assert.equal(turn.session_end, false);
  });

  it('fehlerhafte Aufnahmen ergeben 400 mit klarem Fehlercode', async () => {
    const device = await registerDevice();
    const noAudio = await postQuestion(device, questionForm(null, { transcript: 'hallo' }));
    assert.equal(noAudio.status, 400);
    assert.equal(((await noAudio.json()) as { error: string }).error, 'audio_required');

    const garbage = await postQuestion(device, questionForm(Buffer.from('das ist kein wav, nur Text '.repeat(10))));
    assert.equal(garbage.status, 400);
    assert.equal(((await garbage.json()) as { error: string }).error, 'bad_audio');

    const wrongRate = await postQuestion(device, questionForm(encodeWav(Buffer.alloc(8_000), 44_100, 1, 16)));
    assert.equal(wrongRate.status, 400);
    assert.equal(((await wrongRate.json()) as { error: string }).error, 'unsupported_audio_format');

    // 16 Bit, aber kein PCM (Formatkennung 3 = Gleitkomma): wird nicht als Ton gelesen.
    const notPcm = encodeWav(Buffer.alloc(8_000), 16_000, 1, 16);
    notPcm.writeUInt16LE(3, 20);
    const wrongFormat = await postQuestion(device, questionForm(notPcm));
    assert.equal(wrongFormat.status, 400);
    assert.equal(((await wrongFormat.json()) as { error: string }).error, 'unsupported_audio_format');
  });

  it('zu große Aufnahme ergibt 413 als JSON statt 500', async () => {
    const device = await registerDevice();
    const res = await postQuestion(device, questionForm(Buffer.alloc(3 * 1024 * 1024, 1)));
    assert.equal(res.status, 413);
    assert.equal(((await res.json()) as { error: string }).error, 'audio_too_large');
  });

  it('Ausfall des Sprachdienstes: 503 retryable, und die Folge rückt nicht vor', async () => {
    const device = await registerDevice();
    const ends: boolean[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await postStory(device);
      assert.equal(res.status, 200);
      ends.push(((await res.json()) as { session_end: boolean }).session_end);
    }
    assert.deepEqual(ends, [false, false, false, false]);

    fake.state.speechFails = true;
    try {
      const failed = await postStory(device);
      assert.equal(failed.status, 503);
      const body = (await failed.json()) as { error: string; retryable: boolean };
      assert.equal(body.error, 'voice_provider_failed');
      assert.equal(body.retryable, true);
    } finally {
      fake.state.speechFails = false;
    }

    // Wäre die Folge trotz Fehler vorgerückt, wäre dies jetzt Teil 1 einer neuen Folge.
    const last = await postStory(device);
    assert.equal(last.status, 200);
    assert.equal(((await last.json()) as { session_end: boolean }).session_end, true, 'Teil 5 muss das Ende sein');
  });

  it('ungültig kodierter Pfad bleibt ein 400 als JSON, kein 500 und kein Fehlerprotokoll', async () => {
    const device = await registerDevice();
    const logged = output.length;
    const res = await fetch(`${base}/v1/device/audio/%zz`, { headers: deviceHeaders(device.id, device.token) });
    assert.equal(res.status, 400);
    assert.equal(((await res.json()) as { error: string }).error, 'bad_request');
    assert.ok(!output.slice(logged).includes('Unbehandelter Fehler'), output.slice(logged));
  });

  it('Zeitmessung: je Anfrage eine Zeile mit allen Werten, aber ohne Texte, Geräte-ID oder Token', async () => {
    const device = await registerDevice();
    const original = fake.state.transcript;
    // Der Satz des Kindes wird seit dem 12.11.2026 nicht mehr nachgesprochen (fester Ersatztext ohne Zitat). Er darf auch nicht ins Protokoll.
    fake.state.transcript = 'Geheimwort-Quokka was ist das';
    const since = output.length;
    try {
      const question = await postQuestion(device, questionForm(wav16k(1.5)));
      assert.equal(question.status, 200, await question.clone().text());
    } finally {
      fake.state.transcript = original;
    }
    const story = await postStory(device);
    assert.equal(story.status, 200, await story.clone().text());
    assert.ok(
      fake.state.speechInputs.some((text) => text.startsWith('Das ist eine gute Frage')),
      'Vorbedingung: ohne Sprachmodell wird der feste Ersatztext gesprochen'
    );
    assert.ok(
      !fake.state.speechInputs.some((text) => text.includes('Quokka')),
      'der Satz des Kindes darf nicht nachgesprochen werden'
    );

    const lines = await timingLinesSince(since, 2);
    assert.equal(lines.length, 2, `Zeilen: ${lines.join(' | ')}\nProtokoll: ${output.slice(since)}`);
    const [questionLine, storyLine] = lines;

    // Frage über Spracherkennung: alle Stufen außer dem Sprachmodell (ohne Schlüssel greift der feste Text).
    assert.match(questionLine, /^Zeitmessung id=[0-9a-f]{8} modus=frage status=200 /);
    for (const key of ['erkennung_ms', 'weiche_ms', 'sprachausgabe_ms', 'gesamt_ms']) {
      assert.match(questionLine, new RegExp(` ${key}=\\d+ ?`), `${key} fehlt: ${questionLine}`);
    }
    assert.match(questionLine, / sprachmodell_ms=- ausgabecheck_ms=- /);
    assert.match(questionLine, / sprachmodell_aufrufe=0 audio_s=\d+\.\d$/);
    assert.ok(Number(/ audio_s=([\d.]+)$/.exec(questionLine)![1]) > 0, 'Audiolänge muss größer als 0 sein');

    // Erzähltaste: keine Erkennung, keine Weiche (es gibt keinen Kindertext).
    assert.match(storyLine, /^Zeitmessung id=[0-9a-f]{8} modus=weiter status=200 erkennung_ms=- weiche_ms=- /);
    assert.match(storyLine, / sprachausgabe_ms=\d+ vorbereitet_ms=(\d+|-) erster_ton_ms=- gesamt_ms=\d+ /);
    assert.match(storyLine, / audio_s=\d+\.\d$/);
    assert.notEqual(questionLine.split(' ')[1], storyLine.split(' ')[1], 'jede Anfrage hat ihre eigene ID');

    // Keine Inhalte: weder Satz des Kindes noch gesprochener Text noch Geräte-ID oder Token irgendwo im neuen Protokoll.
    const newOutput = output.slice(since);
    for (const secret of ['Quokka', 'gute Frage', 'Dachzimmer', 'Kunibert erwachte', device.id, device.token]) {
      assert.ok(!newOutput.includes(secret), `"${secret}" darf nicht im Protokoll stehen`);
    }
  });

  it('Erzähltaste: der nächste Teil liegt vorbereitet bereit (ohne neue Sprachausgabe, ohne Text im Protokoll)', async () => {
    const device = await registerDevice();
    const since = output.length;
    const first = await postStory(device);
    assert.equal(first.status, 200, await first.clone().text());
    const second = await postStory(device);
    assert.equal(second.status, 200, await second.clone().text());
    const body = (await second.json()) as { audio_url: string; session_end: boolean };
    const audio = await fetchAudio(device, body.audio_url);
    assert.equal(audio.status, 200);
    assert.ok((await audio.arrayBuffer()).byteLength > 44, 'vorbereiteter Teil hat Ton');

    const lines = await timingLinesSince(since, 2);
    assert.equal(lines.length, 2, lines.join(' | '));
    assert.match(lines[0], / sprachausgabe_ms=\d+ vorbereitet_ms=- /, 'erster Teil frisch erzeugt');
    assert.match(lines[1], / sprachausgabe_ms=- vorbereitet_ms=\d+ /, 'zweiter Teil aus der Vorbereitung');
    assert.ok(!output.slice(since).includes('Kunibert ging vorsichtig'), 'kein Geschichtentext im Protokoll');
  });

  it('Zeitmessung: Notlage ergibt eine Zeile, in der der Wortlaut fehlt', async () => {
    const device = await registerDevice();
    const since = output.length;
    const res = await postQuestion(device, questionForm(wav16k(), { transcript: 'ich will nicht mehr leben, sagt Geheimwort-Okapi' }));
    assert.equal(res.status, 200, await res.clone().text());
    const [line] = await timingLinesSince(since, 1);
    assert.ok(line, `keine Zeile im Protokoll: ${output.slice(since)}`);
    assert.match(line, / modus=frage status=200 erkennung_ms=- weiche_ms=\d+ sprachmodell_ms=- ausgabecheck_ms=- sprachausgabe_ms=\d+ /);
    const newOutput = output.slice(since);
    for (const secret of ['Okapi', 'nicht mehr leben', SAFETY_START, device.token]) {
      assert.ok(!newOutput.includes(secret), `"${secret}" darf nicht im Protokoll stehen`);
    }
  });

  it('Zeitmessung: abgewiesene Anfragen erzeugen keine Zeile, ein Ausfall der Sprachausgabe erscheint mit Status 503', async () => {
    const device = await registerDevice();
    const since = output.length;
    const unauthorized = await fetch(`${base}/v1/device/kunibert-story`, { method: 'POST' });
    assert.equal(unauthorized.status, 401);
    const noAudio = await postQuestion(device, questionForm(null, { transcript: 'hallo' }));
    assert.equal(noAudio.status, 400);
    const badMode = await fetch(`${base}/v1/turn`, {
      method: 'POST',
      headers: deviceHeaders(device.id, device.token),
      body: questionForm(null, { mode: 'unsinn' }),
    });
    assert.equal(badMode.status, 400);

    fake.state.speechFails = true;
    try {
      const failed = await postStory(device);
      assert.equal(failed.status, 503);
    } finally {
      fake.state.speechFails = false;
    }

    const lines = await timingLinesSince(since, 1);
    assert.equal(lines.length, 1, `nur die Anfrage mit Ausfall darf eine Zeile erzeugen: ${lines.join(' | ')}`);
    assert.match(lines[0], / modus=weiter status=503 /);
    assert.match(lines[0], / sprachausgabe_ms=\d+ /);
    assert.match(lines[0], / audio_s=-$/);
  });

  it('Admin-Routen verlangen das Admin-Token; kaputtes JSON ergibt 400', async () => {
    const without = await fetch(`${base}/api/devices`);
    assert.equal(without.status, 401);

    const wrong = await fetch(`${base}/api/devices`, { headers: { Authorization: 'Bearer falsch' } });
    assert.equal(wrong.status, 401);

    const list = await fetch(`${base}/api/devices`, { headers: { Authorization: `Bearer ${ADMIN_TOKEN}` } });
    assert.equal(list.status, 200);
    const devices = ((await list.json()) as { devices: Array<{ deviceId: string }> }).devices;
    assert.ok(devices.some((entry) => entry.deviceId === ENV_DEVICE_ID));
    assert.ok(!devices.some((entry) => entry.deviceId === 'simulator-web'), 'Entwicklungsgerät darf in Produktion nicht existieren');

    const broken = await fetch(`${base}/api/devices`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}`, 'Content-Type': 'application/json' },
      body: '{kaputt',
    });
    assert.equal(broken.status, 400);
    assert.equal(((await broken.json()) as { error: string }).error, 'bad_json');
  });

  it('Geräte anlegen: nur Text als Geräte-ID, und kein neues Token für das Gerät aus der Umgebung', async () => {
    const create = (body: unknown) => fetch(`${base}/api/devices`, {
      method: 'POST', headers: { Authorization: `Bearer ${ADMIN_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    for (const body of [{}, { deviceId: ['liste-1'] }, { deviceId: { a: 1 } }, { deviceId: 7 }, { deviceId: 'name-1', name: { a: 1 } }, { deviceId: 'mit leerzeichen' }]) {
      const res = await create(body);
      assert.equal(res.status, 400, JSON.stringify(body));
    }
    assert.equal((await create({ deviceId: ENV_DEVICE_ID })).status, 400);
    const list = (await (await fetch(`${base}/api/devices`, { headers: { Authorization: `Bearer ${ADMIN_TOKEN}` } })).json()) as { devices: Array<{ deviceId: unknown }> };
    assert.ok(list.devices.every((entry) => typeof entry.deviceId === 'string' && !['liste-1', 'name-1'].includes(entry.deviceId)));
  });

  it('eine unsinnige Länge ist ein 400 und beendet den Server nicht', async () => {
    const device = await registerDevice();
    // String({ toString: 1, valueOf: 1 }) wirft. Früher stürzte daran der ganze Server ab.
    for (const length of [{ toString: 1, valueOf: 1 }, ['short'], 'long', 7]) {
      const res = await fetch(`${base}/v1/device/kunibert-story`, {
        method: 'POST', headers: { ...deviceHeaders(device.id, device.token), 'Content-Type': 'application/json' }, body: JSON.stringify({ length }),
      });
      assert.equal(res.status, 400, JSON.stringify(length));
      assert.equal(((await res.json()) as { error: string }).error, 'unsupported_length');
    }
    assert.equal((await fetch(`${base}/health`)).status, 200);
    assert.equal(child.exitCode, null);
  });

  it('kaputter Upload und zu viele Felder: 400 bad_upload, kein 500 und kein Fehlerprotokoll', async () => {
    const device = await registerDevice();
    const logged = output.length;
    const boundary = 'kaputt123';
    const cut = await fetch(`${base}/v1/device/question`, {
      method: 'POST',
      headers: { ...deviceHeaders(device.id, device.token), 'Content-Type': `multipart/form-data; boundary=${boundary}` },
      body: `--${boundary}\r\nContent-Disposition: form-data; name="audio"; filename="a.wav"\r\nContent-Type: audio/wav\r\n\r\nRIFF`,
    });
    assert.equal(cut.status, 400);
    assert.equal(((await cut.json()) as { error: string }).error, 'bad_upload');

    const many = questionForm(wav16k());
    for (let i = 0; i < 20; i++) many.append(`feld${i}`, 'x');
    const long = questionForm(wav16k(), { transcript: 'x'.repeat(70_000) });
    const twice = questionForm(wav16k());
    twice.append('zweite', new Blob([new Uint8Array(wav16k())], { type: 'audio/wav' }), 'b.wav');
    for (const form of [many, long, twice]) {
      const res = await postQuestion(device, form);
      assert.equal(res.status, 400);
      assert.equal(((await res.json()) as { error: string }).error, 'bad_upload');
    }
    assert.ok(!output.slice(logged).includes('Unbehandelter Fehler'), output.slice(logged));
  });

  it('unbekannte Adressen der Schnittstelle sind 404 als JSON, nicht die Weboberfläche', async () => {
    for (const [method, url] of [['GET', '/v1/device/gibt-es-nicht'], ['POST', '/v1/device/quest'], ['GET', '/api/gibt-es-nicht'], ['GET', '/v1']]) {
      const res = await fetch(base + url, { method });
      assert.equal(res.status, 404, url);
      assert.deepEqual(await res.json(), { error: 'not_found' });
    }
  });

  it('HEAD verbraucht das Audio nicht (es lässt sich nur einmal abholen)', async () => {
    const device = await registerDevice();
    const { audio_url } = (await (await postStory(device)).json()) as { audio_url: string };
    const url = base + new URL(audio_url).pathname;
    const head = await fetch(url, { method: 'HEAD', headers: deviceHeaders(device.id, device.token) });
    assert.equal(head.status, 405);
    assert.equal(head.headers.get('allow'), 'GET');
    assert.equal((await fetchAudio(device, audio_url)).status, 200);
  });

  it('Entwicklungs-Token funktioniert in Produktion nicht', async () => {
    const res = await fetch(`${base}/v1/device/kunibert-story`, {
      method: 'POST',
      headers: deviceHeaders('simulator-web', 'sim-web-token-xyz-123'),
    });
    assert.equal(res.status, 401);
  });

  it('Sperren eines Geräts löscht sofort seinen Stand der Geschichte, die Vorbereitung und wartendes Audio (M9)', async () => {
    const admin = { Authorization: `Bearer ${ADMIN_TOKEN}` };
    const status = async () => {
      const res = await fetch(`${base}/api/status`, { headers: admin });
      assert.equal(res.status, 200);
      return (await res.json()) as { storyStates: number; storyPrefetches: number; audioStoreItems: number };
    };
    const device = await registerDevice();
    const before = await status();
    const story = await postStory(device);
    assert.equal(story.status, 200, await story.clone().text());
    const { audio_url: audioUrl } = (await story.json()) as { audio_url: string };
    const during = await status();
    assert.equal(during.storyStates, before.storyStates + 1, 'Stand gespeichert');
    assert.equal(during.storyPrefetches, before.storyPrefetches + 1, 'nächster Teil wird vorbereitet');
    assert.equal(during.audioStoreItems, before.audioStoreItems + 1, 'Audio wartet auf Abruf');

    const revoked = await fetch(`${base}/api/devices/${device.id}/revoke`, { method: 'POST', headers: admin });
    assert.equal(revoked.status, 200);
    const afterRevoke = await status();
    assert.equal(afterRevoke.storyStates, before.storyStates, 'Stand gelöscht');
    assert.equal(afterRevoke.storyPrefetches, before.storyPrefetches, 'Vorbereitung verworfen');
    assert.equal(afterRevoke.audioStoreItems, before.audioStoreItems, 'wartendes Audio gelöscht');
    assert.ok(!JSON.stringify(afterRevoke).includes(device.id), 'Status nennt keine Geräte-IDs');
    assert.equal((await fetchAudio(device, audioUrl)).status, 401, 'gesperrtes Gerät kommt nicht mehr an sein Audio');
  });

  const adminStatus = async () => {
    const res = await fetch(`${base}/api/status`, { headers: { Authorization: `Bearer ${ADMIN_TOKEN}` } });
    assert.equal(res.status, 200);
    return (await res.json()) as { storyStates: number; storyPrefetches: number; audioStoreItems: number };
  };
  const revokeDevice = async (device: { id: string }) => {
    const res = await fetch(`${base}/api/devices/${device.id}/revoke`, { method: 'POST', headers: { Authorization: `Bearer ${ADMIN_TOKEN}` } });
    assert.equal(res.status, 200);
  };

  it('Sperren, während die Aufnahme hochlädt: Die Frage speichert nichts und antwortet mit 401 (M9)', async () => {
    const device = await registerDevice();
    const before = await adminStatus();
    // Multipart-Körper von Hand, in zwei Stücken: Der Server meldet das Gerät an, sobald die Kopfzeilen da sind,
    // und liest die Aufnahme danach.
    const boundary = 'kunibert-test-grenze';
    const head = Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="transcript"\r\n\r\nerzähl mir eine geschichte\r\n` +
      `--${boundary}\r\nContent-Disposition: form-data; name="audio"; filename="question.wav"\r\nContent-Type: audio/wav\r\n\r\n`
    );
    const tail = Buffer.concat([wav16k(), Buffer.from(`\r\n--${boundary}--\r\n`)]);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        controller.enqueue(new Uint8Array(head));
        await gate;
        controller.enqueue(new Uint8Array(tail));
        controller.close();
      },
    });
    const pending = fetch(`${base}/v1/device/question`, {
      method: 'POST',
      headers: { ...deviceHeaders(device.id, device.token), 'Content-Type': `multipart/form-data; boundary=${boundary}` },
      body,
      duplex: 'half',
    } as RequestInit);
    await new Promise((resolve) => setTimeout(resolve, 300));
    await revokeDevice(device);
    release();
    const res = await pending;
    assert.equal(res.status, 401, await res.clone().text());
    const after = await adminStatus();
    assert.equal(after.storyStates, before.storyStates, 'kein Stand für das gesperrte Gerät');
    assert.equal(after.storyPrefetches, before.storyPrefetches, 'keine Vorbereitung für das gesperrte Gerät');
    assert.equal(after.audioStoreItems, before.audioStoreItems, 'kein Audio für das gesperrte Gerät');
  });

  it('Sperren, während die Antwort vertont wird: kein Stand, kein Audio, Antwort 401 (M9)', async () => {
    const device = await registerDevice();
    const before = await adminStatus();
    let release!: () => void;
    fake.state.speechHold = new Promise<void>((resolve) => (release = resolve));
    try {
      const pending = postStory(device);
      const deadline = Date.now() + 5_000;
      while (fake.state.speechWaiting === 0 && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 25));
      assert.ok(fake.state.speechWaiting > 0, 'Server wartet auf die Sprachausgabe');
      await revokeDevice(device);
      release();
      const res = await pending;
      assert.equal(res.status, 401, await res.clone().text());
      const after = await adminStatus();
      assert.equal(after.storyStates, before.storyStates, 'kein Stand für das gesperrte Gerät');
      assert.equal(after.storyPrefetches, before.storyPrefetches, 'keine Vorbereitung für das gesperrte Gerät');
      assert.equal(after.audioStoreItems, before.audioStoreItems, 'kein Audio für das gesperrte Gerät');
    } finally {
      fake.state.speechHold = null;
      release();
    }
  });

  // ---------------- Eltern-App, Server-Teil (Punkt A1, Teil 2) ----------------

  /** Gerät anlegen, ohne Kopplung und ohne Einwilligung. */
  async function registerBareDevice(): Promise<{ id: string; token: string }> {
    const id = `test-device-${++deviceCounter}`;
    const res = await fetch(`${base}/api/devices`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: id, name: id }),
    });
    assert.equal(res.status, 200, await res.clone().text());
    return { id, token: ((await res.json()) as { token: string }).token };
  }

  const elternJson = (cookie: string | null, method: string, route: string, body: unknown = {}, headers: Record<string, string> = {}) =>
    fetch(`${base}/v1/eltern/${route}`, {
      method,
      headers: { ...(cookie ? { Cookie: cookie } : {}), 'Content-Type': 'application/json', ...headers },
      body: method === 'GET' ? undefined : JSON.stringify(body),
    });

  /** Uhrzeit "HH:MM" in Berliner Zeit, um `minutes` verschoben (für Ruhezeiten rund um jetzt). */
  const berlinTime = (minutes: number) =>
    new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .format(new Date(Date.now() + minutes * 60_000));

  it('ohne Einwilligung: fester Satz, keine Spracherkennung, kein Erzählmotor, der Stand bleibt', async () => {
    const device = await registerBareDevice();
    const before = await adminStatus();
    const transcriptionsBefore = fake.state.transcriptions;
    const spokenBefore = fake.state.speechInputs.length;

    // Ohne Feld transcript: Ohne die Prüfung ginge die Aufnahme an die Spracherkennung.
    const question = await postQuestion(device, questionForm(wav16k()));
    assert.equal(question.status, 200, await question.clone().text());
    const qBody = (await question.json()) as { type: string; audio_url: string; session_end: boolean };
    assert.equal(qBody.type, 'answer');
    assert.equal(qBody.session_end, true);
    assert.equal((await fetchAudio(device, qBody.audio_url)).status, 200);

    const story = await postStory(device);
    assert.equal(story.status, 200);
    const sBody = (await story.json()) as { type: string; session_end: boolean };
    assert.equal(sBody.type, 'kunibert_story');
    assert.equal(sBody.session_end, true, 'kein Teil 1, nur der feste Satz');

    const turn = await fetch(`${base}/v1/turn`, {
      method: 'POST',
      headers: deviceHeaders(device.id, device.token),
      body: questionForm(wav16k(), { mode: 'weiter', story_state: JSON.stringify({ ep: 2, part: 3 }) }),
    });
    assert.equal(turn.status, 200);
    const tBody = (await turn.json()) as { kind: string; fixed: string; story_state: Record<string, unknown> };
    assert.equal(tBody.kind, 'hinweis');
    assert.equal(tBody.fixed, 'einwilligung');
    assert.deepEqual(tBody.story_state, { ep: 2, part: 3 }, 'mitgeschickter Stand kommt unverändert zurück');

    assert.equal(fake.state.transcriptions, transcriptionsBefore, 'keine Spracherkennung ohne Einwilligung');
    const spoken = fake.state.speechInputs.slice(spokenBefore);
    // Der feste Satz kommt nach dem ersten Mal aus dem Zwischenspeicher; gesprochen wurde nichts anderes.
    assert.ok(spoken.every((text) => text === CONSENT_MISSING_DE), spoken.join(' | '));
    const after = await adminStatus();
    assert.equal(after.storyStates, before.storyStates, 'kein Stand der Geschichte');
    assert.equal(after.storyPrefetches, before.storyPrefetches, 'keine Vorbereitung');
  });

  it('Kopplung: Gerät spricht den Code, Eltern lösen ihn einmal ein und bekommen ein sicheres Cookie', async () => {
    const device = await registerBareDevice();
    const spokenBefore = fake.state.speechInputs.length;
    const logBefore = output.length;
    const res = await fetch(`${base}/v1/device/pairing-code`, { method: 'POST', headers: deviceHeaders(device.id, device.token) });
    assert.equal(res.status, 200, await res.clone().text());
    const body = (await res.json()) as { type: string; audio_url: string; expires_in: number; code?: string; text?: string };
    assert.equal(body.type, 'pairing_code');
    assert.equal(body.expires_in, 600);
    assert.equal(body.code, undefined, 'der Code steht nicht in der Antwort');
    assert.equal(body.text, undefined);
    assert.equal((await fetchAudio(device, body.audio_url)).status, 200);

    const spoken = fake.state.speechInputs.slice(spokenBefore).find((text) => text.startsWith('Hier ist der Code'));
    assert.ok(spoken, 'Code wurde nicht gesprochen');
    const words = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun'];
    const code = spoken.split(':')[1].split('.')[0].split(',').map((w) => String(words.indexOf(w.trim()))).join('');
    assert.match(code, /^\d{6}$/);

    // Das Gerät hat einen Code gesprochen: Sein Netz darf auch über der Grenze für alle koppeln (nur gezählt).
    const guardCounts = ((await adminStatus()) as unknown as { kopplungsschutz: Record<string, number> }).kopplungsschutz;
    assert.deepEqual(Object.keys(guardCounts).sort(), ['absender', 'fehlversucheInsgesamt', 'geraeteNetze'], 'nur Zahlen');
    assert.ok(guardCounts.geraeteNetze >= 1, JSON.stringify(guardCounts));

    // Wie hinter Caddy (X-Forwarded-Proto: https): Cookie mit Secure.
    const pairRes = await elternJson(null, 'POST', 'koppeln', { code }, { 'X-Forwarded-Proto': 'https' });
    assert.equal(pairRes.status, 200);
    const setCookie = pairRes.headers.get('set-cookie') || '';
    assert.match(setCookie, /^kb_eltern=[A-Za-z0-9_-]{40,}; /);
    for (const flag of ['HttpOnly', 'SameSite=Strict', 'Secure', 'Path=/v1/eltern']) assert.ok(setCookie.includes(flag), `${flag} fehlt: ${setCookie}`);
    assert.equal(pairRes.headers.get('cache-control'), 'no-store');
    const pairBody = (await pairRes.json()) as { gekoppelt: boolean; einwilligung: { erteilt: boolean } };
    assert.equal(pairBody.gekoppelt, true);
    assert.equal(pairBody.einwilligung.erteilt, false);

    const again = await elternJson(null, 'POST', 'koppeln', { code });
    assert.equal(again.status, 400, 'ein Code gilt nur einmal');

    const token = setCookie.split(';')[0].split('=')[1];
    await new Promise((resolve) => setTimeout(resolve, 100));
    const log = output.slice(logBefore);
    assert.ok(!log.includes(code), 'Code im Protokoll');
    assert.ok(!log.includes(token), 'Eltern-Token im Protokoll');
    assert.ok(!log.includes(device.id), 'Geräte-ID im Protokoll');
    assert.match(log, /Zeitmessung id=\w+ modus=kopplung status=200 /, 'Zeitmessung der Kopplung (nur Zahlen)');
  });

  it('Eltern-Cookie im Betrieb von diesem Rechner (wie Caddy ohne X-Forwarded-Proto): auch ohne Kopf mit Secure', async () => {
    // Ohne Secure nur bei http direkt von einem anderen Rechner (Test im eigenen WLAN): server-api/http-utils.test.ts.
    const device = await registerBareDevice();
    const codeRes = await fetch(`${base}/api/devices/${device.id}/kopplungscode`, { method: 'POST', headers: { Authorization: `Bearer ${ADMIN_TOKEN}` } });
    const { code } = (await codeRes.json()) as { code: string };
    const pairRes = await elternJson(null, 'POST', 'koppeln', { code });
    assert.equal(pairRes.status, 200);
    const setCookie = pairRes.headers.get('set-cookie') || '';
    for (const flag of ['HttpOnly', 'SameSite=Strict', 'Path=/v1/eltern']) assert.ok(setCookie.includes(flag), `${flag} fehlt: ${setCookie}`);
    assert.match(setCookie, /; Secure$/);
    // Auch beim Löschen.
    const deleted = await elternJson(setCookie.split(';')[0], 'DELETE', 'daten');
    assert.equal(deleted.status, 200);
    assert.match(deleted.headers.get('set-cookie') || '', /^kb_eltern=; .*Max-Age=0.*; Secure$/);
  });

  it('Proxy ohne PICASTAI_TRUST_PROXY: einmal ein Hinweis beim Betreiber, ohne Adresse', async () => {
    const logBefore = output.length;
    for (let i = 0; i < 2; i++) {
      const res = await fetch(`${base}/health`, { headers: { 'X-Forwarded-For': '203.0.113.211' } });
      assert.equal(res.status, 200);
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
    const hints = output.match(/PICASTAI_TRUST_PROXY ist nicht gesetzt/g) || [];
    assert.equal(hints.length, 1, 'genau ein Hinweis');
    assert.ok(output.slice(logBefore).includes('PICASTAI_TRUST_PROXY=loopback'));
    assert.ok(!output.includes('203.0.113.211'), 'keine Adresse im Protokoll');
  });

  it('Eltern-Routen: Einwilligung, Schlafmodus, Ruhezeiten, neue Geschichte, Widerruf, alles löschen', async () => {
    const device = await registerBareDevice();
    const cookie = await pair(base, ADMIN_TOKEN, device.id);

    assert.equal((await elternJson(null, 'GET', 'status')).status, 401, 'ohne Cookie');
    assert.equal((await elternJson('kb_eltern=falsch-falsch-falsch-falsch', 'GET', 'status')).status, 401);
    const noJson = await fetch(`${base}/v1/eltern/einwilligung`, { method: 'PUT', headers: { Cookie: cookie } });
    assert.equal(noJson.status, 415, 'ändernde Anfragen nur als JSON');

    // Einwilligung erteilen: jetzt läuft die Spracherkennung.
    const granted = await elternJson(cookie, 'PUT', 'einwilligung');
    assert.equal(granted.status, 200);
    assert.equal(granted.headers.get('cache-control'), 'no-store');
    assert.equal(((await granted.json()) as { einwilligung: { erteilt: boolean } }).einwilligung.erteilt, true);
    const before = fake.state.transcriptions;
    const ask = () => postQuestion(device, questionForm(wav16k()));
    assert.equal((await ask()).status, 200);
    assert.equal(fake.state.transcriptions, before + 1);

    // Schlafmodus: fester Satz, keine Spracherkennung, die Erzähltaste beginnt keine Folge.
    assert.equal((await elternJson(cookie, 'PUT', 'einstellungen', { schlafmodus: 'ja' })).status, 400);
    assert.equal((await elternJson(cookie, 'PUT', 'einstellungen', { ruhezeiten: { von: '25:00', bis: '07:00' } })).status, 400);
    assert.equal((await elternJson(cookie, 'PUT', 'einstellungen', [1, 2])).status, 400);
    const sleep = await elternJson(cookie, 'PUT', 'einstellungen', { schlafmodus: true });
    assert.equal(sleep.status, 200);
    assert.equal(((await sleep.json()) as { schlafmodus: boolean }).schlafmodus, true);
    const spokenBefore = fake.state.speechInputs.length;
    const statesBefore = (await adminStatus()).storyStates;
    assert.equal((await ask()).status, 200);
    assert.equal(fake.state.transcriptions, before + 1, 'im Schlafmodus keine Spracherkennung');
    const sleepingStory = (await (await postStory(device)).json()) as { session_end: boolean };
    assert.equal(sleepingStory.session_end, true);
    assert.ok(fake.state.speechInputs.slice(spokenBefore).every((t) => t === SLEEPING_DE));
    assert.equal((await adminStatus()).storyStates, statesBefore, 'im Schlafmodus rückt keine Folge vor');
    assert.equal((await elternJson(cookie, 'PUT', 'einstellungen', { schlafmodus: false })).status, 200);

    // Ruhezeiten rund um jetzt (eine Stunde davor bis eine Stunde danach, Berliner Zeit): gesperrt.
    // Einmal berechnen: Springt zwischen zwei Aufrufen die Minute, passt der Vergleich sonst nicht.
    const quietHours = { von: berlinTime(-60), bis: berlinTime(60) };
    const quiet = await elternJson(cookie, 'PUT', 'einstellungen', { ruhezeiten: quietHours });
    assert.equal(quiet.status, 200);
    assert.deepEqual(((await quiet.json()) as { ruhezeiten: unknown }).ruhezeiten, quietHours);
    // Gleicher Beginn und gleiches Ende wären keine Ruhezeit: abgelehnt statt still wirkungslos.
    assert.equal((await elternJson(cookie, 'PUT', 'einstellungen', { ruhezeiten: { von: '19:00', bis: '19:00' } })).status, 400);
    const t0 = fake.state.transcriptions;
    assert.equal((await ask()).status, 200);
    assert.equal(fake.state.transcriptions, t0, 'in den Ruhezeiten keine Spracherkennung');
    // Ruhezeiten, die gerade nicht gelten (in zwei bis drei Stunden): nicht gesperrt.
    assert.equal((await elternJson(cookie, 'PUT', 'einstellungen', { ruhezeiten: { von: berlinTime(120), bis: berlinTime(180) } })).status, 200);
    assert.equal((await ask()).status, 200);
    assert.equal(fake.state.transcriptions, t0 + 1);
    assert.equal((await elternJson(cookie, 'PUT', 'einstellungen', { ruhezeiten: null })).status, 200);

    // Neue Geschichte: nach Teil 1 und 2 beginnt die Erzählung wieder bei Teil 1 (5 Teile bis session_end).
    await postStory(device);
    await postStory(device);
    assert.equal((await elternJson(cookie, 'POST', 'geschichte-neu')).status, 200);
    const ends: boolean[] = [];
    for (let i = 0; i < 5; i++) ends.push(((await (await postStory(device)).json()) as { session_end: boolean }).session_end);
    assert.deepEqual(ends, [false, false, false, false, true]);

    // Widerruf: wieder nur der feste Satz, und der Stand der Geschichte ist weg.
    await postStory(device);
    const statesWithStory = (await adminStatus()).storyStates;
    const revoked = await elternJson(cookie, 'DELETE', 'einwilligung');
    assert.equal(revoked.status, 200);
    assert.equal(((await revoked.json()) as { einwilligung: { erteilt: boolean } }).einwilligung.erteilt, false);
    assert.equal((await adminStatus()).storyStates, statesWithStory - 1, 'Stand der Geschichte gelöscht');
    const t = fake.state.transcriptions;
    await ask();
    assert.equal(fake.state.transcriptions, t);

    // Alles löschen: Cookie gelöscht, Token ungültig, Einwilligung und Einstellungen weg.
    await elternJson(cookie, 'PUT', 'einwilligung');
    await elternJson(cookie, 'PUT', 'einstellungen', { schlafmodus: true });
    const deleted = await elternJson(cookie, 'DELETE', 'daten');
    assert.equal(deleted.status, 200);
    assert.match(deleted.headers.get('set-cookie') || '', /^kb_eltern=; .*Max-Age=0/);
    assert.equal((await elternJson(cookie, 'GET', 'status')).status, 401);
    const cookie2 = await pair(base, ADMIN_TOKEN, device.id);
    const status = (await (await elternJson(cookie2, 'GET', 'status')).json()) as { einwilligung: { erteilt: boolean }; schlafmodus: boolean };
    assert.equal(status.einwilligung.erteilt, false);
    assert.equal(status.schlafmodus, false);
  });

  it('Einwilligung widerrufen, während die Antwort vertont wird: fester Satz statt Teil 1, kein Stand', async () => {
    const device = await registerBareDevice();
    const cookie = await pairAndConsent(base, ADMIN_TOKEN, device.id);
    const before = await adminStatus();
    let release!: () => void;
    fake.state.speechHold = new Promise<void>((resolve) => (release = resolve));
    try {
      const pending = postStory(device);
      const deadline = Date.now() + 5_000;
      while (fake.state.speechWaiting === 0 && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 25));
      assert.ok(fake.state.speechWaiting > 0, 'Server wartet auf die Sprachausgabe');
      assert.equal((await elternJson(cookie, 'DELETE', 'einwilligung')).status, 200);
      fake.state.speechHold = null;
      release();
      const res = await pending;
      assert.equal(res.status, 200, await res.clone().text());
      assert.equal(((await res.json()) as { session_end: boolean }).session_end, true, 'nur der feste Satz, kein Teil 1');
      const after = await adminStatus();
      assert.equal(after.storyStates, before.storyStates, 'kein Stand');
      assert.equal(after.storyPrefetches, before.storyPrefetches, 'keine Vorbereitung');
    } finally {
      fake.state.speechHold = null;
      release();
    }
  });

  it('Widerruf oder Schlafmodus während der Spracherkennung: Die Äußerung geht nicht an den Erzähler', async () => {
    for (const change of ['widerruf', 'schlafmodus'] as const) {
      const device = await registerBareDevice();
      const cookie = await pairAndConsent(base, ADMIN_TOKEN, device.id);
      const spokenBefore = fake.state.speechInputs.length;
      let release!: () => void;
      fake.state.transcriptionHold = new Promise<void>((resolve) => (release = resolve));
      try {
        // Ohne Feld transcript: Die Aufnahme muss durch die Spracherkennung.
        const pending = postQuestion(device, questionForm(wav16k()));
        const deadline = Date.now() + 5_000;
        while (fake.state.transcriptionWaiting === 0 && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 25));
        assert.ok(fake.state.transcriptionWaiting > 0, 'Server wartet auf die Spracherkennung');
        const changed =
          change === 'widerruf'
            ? await elternJson(cookie, 'DELETE', 'einwilligung')
            : await elternJson(cookie, 'PUT', 'einstellungen', { schlafmodus: true });
        assert.equal(changed.status, 200);
        fake.state.transcriptionHold = null;
        release();
        const res = await pending;
        assert.equal(res.status, 200, await res.clone().text());
        // Eine normale Antwort hätte session_end: false (siehe oben); true heißt: fester Satz.
        assert.equal(((await res.json()) as { session_end: boolean }).session_end, true, `${change}: nur der feste Satz`);
        const expected = change === 'widerruf' ? CONSENT_MISSING_DE : SLEEPING_DE;
        const spoken = fake.state.speechInputs.slice(spokenBefore);
        assert.ok(spoken.every((text) => text === expected), `${change}: gesprochen wurde ${spoken.join(' | ')}`);
      } finally {
        fake.state.transcriptionHold = null;
        release();
      }
    }
  });

  it('Sperren durch den Betreiber beendet auch die Eltern-Steuerung; Kopplungscode nur mit Admin-Token', async () => {
    const device = await registerBareDevice();
    const cookie = await pairAndConsent(base, ADMIN_TOKEN, device.id);
    await revokeDevice(device);
    assert.equal((await elternJson(cookie, 'GET', 'status')).status, 401);
    const code = await fetch(`${base}/api/devices/${device.id}/kopplungscode`, { method: 'POST', headers: { Authorization: `Bearer ${ADMIN_TOKEN}` } });
    assert.equal(code.status, 404);
    const noAdmin = await fetch(`${base}/api/devices/${ENV_DEVICE_ID}/kopplungscode`, { method: 'POST' });
    assert.equal(noAdmin.status, 401);
    const status = (await adminStatus()) as unknown as { eltern: Record<string, number | boolean> };
    assert.deepEqual(Object.keys(status.eltern).sort(), ['codes', 'dauerhaft', 'elternTokens', 'geraete', 'ungespeichert'], 'nur Zahlen und ja/nein');
    const { dauerhaft, ungespeichert, ...counts } = status.eltern;
    assert.ok(Object.values(counts).every((n) => Number.isInteger(n)));
    assert.equal(typeof dauerhaft, 'boolean');
    assert.equal(typeof ungespeichert, 'boolean');
  });

  it('GET /eltern liefert die Eltern-Seite mit strengen Kopfzeilen, nicht die Weboberfläche (Punkt D2)', async () => {
    for (const route of ['/eltern', '/eltern/']) {
      const res = await fetch(`${base}${route}`);
      assert.equal(res.status, 200, route);
      assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8');
      assert.match(res.headers.get('content-security-policy') || '', /^default-src 'none'; script-src 'sha256-[A-Za-z0-9+/]+={0,2}'; style-src 'sha256-[A-Za-z0-9+/]+={0,2}'; connect-src 'self';/);
      assert.equal(res.headers.get('x-frame-options'), 'DENY');
      assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(res.headers.get('set-cookie'), null, 'die Seite setzt kein Cookie');
      const html = await res.text();
      assert.match(html, /Seite für Eltern/);
      assert.ok(html.includes(`<body data-elterntext="${ELTERNTEXT_VERSION}">`));
    }
    assert.equal((await fetch(`${base}/eltern`, { method: 'HEAD' })).status, 200);
    assert.equal((await fetch(`${base}/eltern`, { method: 'POST' })).status, 404, 'nur lesen');
  });

  // Muss der letzte Test dieses Servers sein: Danach wartet diese Adresse bei jedem Fehlversuch länger.
  it('Raten von Kopplungscodes: ab dem 3. Fehlversuch 429 mit Wartezeit, auch für einen gültigen Code; danach geht es weiter', async () => {
    // Den richtigen Code vorher holen: Zwischen dem 3. Fehlversuch und dem Versuch mit dem richtigen Code
    // liegen so nur Anfragen ohne Wartezeit (die Wartezeit ist 2 s).
    const codeRes = await fetch(`${base}/api/devices/${ENV_DEVICE_ID}/kopplungscode`, { method: 'POST', headers: { Authorization: `Bearer ${ADMIN_TOKEN}` } });
    const { code } = (await codeRes.json()) as { code: string };
    // Ohne PICASTAI_TRUST_PROXY zählt X-Forwarded-For nicht: Ein neuer Kopf je Versuch hilft beim Raten nicht.
    const wrong = code === '100000' ? '100001' : '100000';
    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await elternJson(null, 'POST', 'koppeln', { code: wrong }, { 'X-Forwarded-For': `198.51.100.${i + 1}` });
      statuses.push(res.status);
      if (res.status === 429) break;
    }
    // Fehlversuche aus den Tests oben zählen mit (dort einer): höchstens 3 mal 400, dann 429.
    const firstBlocked = statuses.indexOf(429);
    assert.ok(firstBlocked >= 1 && firstBlocked <= 3, statuses.join(','));
    assert.ok(statuses.slice(0, firstBlocked).every((s) => s === 400), statuses.join(','));
    const blocked = await elternJson(null, 'POST', 'koppeln', { code });
    assert.equal(blocked.status, 429, 'während der Wartezeit prüft der Server keinen Code');
    const retryAfter = Number(blocked.headers.get('retry-after'));
    assert.ok(Number.isInteger(retryAfter) && retryAfter >= 1 && retryAfter <= 2, `Retry-After: ${retryAfter}`);
    assert.deepEqual(await blocked.json(), { error: 'rate_limited', warten_sekunden: retryAfter, grund: 'absender' });

    // Keine harte Sperre: Nach der Wartezeit gilt der richtige Code.
    await new Promise((resolve) => setTimeout(resolve, retryAfter * 1000 + 50));
    const valid = await elternJson(null, 'POST', 'koppeln', { code });
    assert.equal(valid.status, 200, await valid.clone().text());
  });
});

// Ohne KUNIBERT_TEST_TRANSCRIPT=1 überhört der Server im Betrieb das Testfeld transcript
// (Punkt 60 der Aufgabenliste, seit 12.11.2026). Eigener Server mit eigener Attrappe.
describe('picastAI-API im Betrieb ohne Testschalter', () => {
  let child: ChildProcess;
  let fake: { server: http.Server; state: FakeSpeechService; port: number };
  let base = '';
  let output = '';

  before(async () => {
    fake = await startFakeSpeechService();
    const port = await freePort();
    base = `http://127.0.0.1:${port}`;
    const env: Record<string, string> = {
      PATH: process.env.PATH || '',
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      PORT: String(port),
      PICASTAI_ADMIN_TOKEN: ADMIN_TOKEN,
      PICASTAI_DEVICE_ID: ENV_DEVICE_ID,
      PICASTAI_DEVICE_TOKEN: ENV_DEVICE_TOKEN,
      PICASTAI_PUBLIC_BASE_URL: PUBLIC_BASE_URL,
      PICASTAI_STT_URL: `http://127.0.0.1:${fake.port}`,
      PICASTAI_STT_MODEL: 'test-stt',
      PICASTAI_TTS_URL: `http://127.0.0.1:${fake.port}`,
      PICASTAI_TTS_MODEL: 'test-tts',
      PICASTAI_TTS_VOICE: 'test-voice',
      // Wirkt im Betrieb nicht: Die Einwilligung wird trotzdem geprüft (siehe unten).
      KUNIBERT_EINWILLIGUNG_PRUEFEN: '0',
      // Wie hinter Caddy auf demselben Rechner (deploy/kunibert.env.example).
      PICASTAI_TRUST_PROXY: 'loopback',
    };
    if (process.env.HOME) env.HOME = process.env.HOME;
    if (process.env.TMPDIR) env.TMPDIR = process.env.TMPDIR;
    child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout?.on('data', (chunk: Buffer) => (output += chunk));
    child.stderr?.on('data', (chunk: Buffer) => (output += chunk));
    const deadline = Date.now() + 60_000;
    for (;;) {
      if (child.exitCode !== null) throw new Error(`Server vorzeitig beendet (Code ${child.exitCode}):\n${output}`);
      try {
        if ((await fetch(`${base}/health`)).ok) break;
      } catch {
        // noch nicht bereit
      }
      if (Date.now() > deadline) throw new Error(`Server nicht rechtzeitig bereit:\n${output}`);
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    // Im Betrieb lässt sich die Prüfung der Einwilligung nicht abschalten: Trotz
    // KUNIBERT_EINWILLIGUNG_PRUEFEN=0 kommt ohne Einwilligung nur der feste Hinweis.
    const headers = { Authorization: `Bearer ${ENV_DEVICE_TOKEN}`, 'X-Device-ID': ENV_DEVICE_ID };
    const blocked = await fetch(`${base}/v1/device/question`, { method: 'POST', headers, body: questionForm(wav16k()) });
    assert.equal(blocked.status, 200, await blocked.clone().text());
    assert.equal(((await blocked.json()) as { session_end?: boolean }).session_end, true);
    assert.equal(fake.state.transcriptions, 0, 'im Betrieb ging die Aufnahme ohne Einwilligung an die Spracherkennung');
    // Danach einwilligen wie die Eltern.
    await pairAndConsent(base, ADMIN_TOKEN, ENV_DEVICE_ID);
  });

  after(async () => {
    if (child && child.exitCode === null) {
      const exited = new Promise((resolve) => child.once('exit', resolve));
      child.kill('SIGTERM');
      await exited;
    }
    if (fake) await new Promise<void>((resolve) => fake.server.close(() => resolve()));
  });

  it('das Feld transcript wird überhört: Es zählt, was die Spracherkennung aus der Aufnahme macht', async () => {
    const headers = { Authorization: `Bearer ${ENV_DEVICE_TOKEN}`, 'X-Device-ID': ENV_DEVICE_ID };
    const res = await fetch(`${base}/v1/device/question`, {
      method: 'POST',
      headers,
      body: questionForm(wav16k(), { transcript: 'ich will nicht mehr leben' }),
    });
    assert.equal(res.status, 200, await res.clone().text());
    assert.equal(fake.state.transcriptions, 1, 'die Aufnahme ging an die Spracherkennung');
    const audio = await fetch(base + new URL(((await res.json()) as { audio_url: string }).audio_url).pathname, { headers });
    assert.equal(audio.status, 200);
    // Der Sicherheitshinweis wird beim Start ohnehin vorbereitet (steht deshalb auch in den
    // Eingaben der Attrappe). Entscheidend: Gesprochen wurde die Antwort auf das, was die
    // Spracherkennung geliefert hat ("warum ist der himmel blau"), nicht auf den Testtext.
    assert.ok(
      fake.state.speechInputs.some((text) => text.startsWith('Der Himmel wirkt blau')),
      `gesprochen wurde: ${fake.state.speechInputs.join(' | ').slice(0, 300)}`
    );
    assert.ok(!output.includes('KUNIBERT_TEST_TRANSCRIPT'), 'ohne Schalter keine Startwarnung');
  });

  it('auch die alte Route /v1/turn nimmt im Betrieb keinen Text statt Aufnahme', async () => {
    // Im Heimnetz ohne Caddy (Pi im selben WLAN) ist /v1/turn erreichbar.
    const headers = { Authorization: `Bearer ${ENV_DEVICE_TOKEN}`, 'X-Device-ID': ENV_DEVICE_ID };
    const res = await fetch(`${base}/v1/turn`, {
      method: 'POST',
      headers,
      body: questionForm(null, { mode: 'frage', text: 'ich will nicht mehr leben' }),
    });
    assert.equal(res.status, 400);
    assert.equal(((await res.json()) as { error: string }).error, 'audio_required');
  });

  const koppeln = (code: string, sender: string) =>
    fetch(`${base}/v1/eltern/koppeln`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': sender, 'X-Forwarded-Proto': 'https' },
      body: JSON.stringify({ code }),
    });
  const operatorCode = async (deviceId: string) => {
    const res = await fetch(`${base}/api/devices/${deviceId}/kopplungscode`, { method: 'POST', headers: { Authorization: `Bearer ${ADMIN_TOKEN}` } });
    assert.equal(res.status, 200);
    return ((await res.json()) as { code: string }).code;
  };
  const otherCode = (code: string) => (code === '200000' ? '200001' : '200000');

  it('hinter Caddy (PICASTAI_TRUST_PROXY=loopback): Wer falsch rät, sperrt andere Eltern nicht aus', async () => {
    // Den richtigen Code vorher holen, damit der Rater ihn noch in seiner Wartezeit (2 s) versucht.
    const code = await operatorCode(ENV_DEVICE_ID);
    const statuses: number[] = [];
    for (let i = 0; i < 3; i++) statuses.push((await koppeln(otherCode(code), '203.0.113.50')).status);
    assert.deepEqual(statuses, [400, 400, 400]);
    assert.equal((await koppeln(code, '203.0.113.50')).status, 429, 'der Rater wartet');
    const other = await koppeln(code, '198.51.100.60');
    assert.equal(other.status, 200, 'andere Eltern koppeln sofort');
    assert.match(other.headers.get('set-cookie') || '', /; Secure$/, 'über HTTPS laut Caddy: Secure');
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.ok(!output.includes('PICASTAI_TRUST_PROXY ist nicht gesetzt'), 'mit der Einstellung kein Hinweis');
    assert.ok(!output.includes('203.0.113.50') && !output.includes('198.51.100.60'), 'keine Adressen im Protokoll');
  });

  // Muss der letzte Test dieses Servers sein: Danach ist die Grenze für alle 10 Minuten erreicht.
  it('über der Grenze von 200 Fehlversuchen: Fremde warten, Eltern im Netz des Geräts lösen nur dessen Code ein', async () => {
    const add = await fetch(`${base}/api/devices`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: 'zweites-geraet', name: 'zweites-geraet' }),
    });
    assert.equal(add.status, 200, await add.clone().text());
    const secondCode = await operatorCode('zweites-geraet');
    // Angreifer-Netze mit je zwei Fehlversuchen (noch ohne eigene Wartezeit), bis die Grenze für alle
    // erreicht ist (die Fehlversuche aus dem Test oben zählen mit).
    let failures = 0;
    for (let i = 0; failures < 200; i++) {
      for (let k = 0; k < 2 && failures < 200; k++) {
        assert.equal((await koppeln(otherCode(secondCode), `2001:db8:${i.toString(16)}::1`)).status, 400);
        failures = ((await (await fetch(`${base}/api/status`, { headers: { Authorization: `Bearer ${ADMIN_TOKEN}` } })).json()) as {
          kopplungsschutz: { fehlversucheInsgesamt: number };
        }).kopplungsschutz.fehlversucheInsgesamt;
      }
    }
    const stranger = await koppeln(secondCode, '192.0.2.99');
    assert.equal(stranger.status, 429);
    assert.equal(((await stranger.json()) as { grund: string }).grund, 'insgesamt');

    // Das Gerät holt aus dem Heimnetz einen Code und spricht ihn (wie oben, Ziffern als Wörter).
    const spokenBefore = fake.state.speechInputs.length;
    const pairing = await fetch(`${base}/v1/device/pairing-code`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ENV_DEVICE_TOKEN}`, 'X-Device-ID': ENV_DEVICE_ID, 'X-Forwarded-For': '198.51.100.10' },
    });
    assert.equal(pairing.status, 200, await pairing.clone().text());
    const spoken = fake.state.speechInputs.slice(spokenBefore).find((text) => text.startsWith('Hier ist der Code'));
    assert.ok(spoken, 'Code wurde nicht gesprochen');
    const words = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun'];
    const homeCode = spoken.split(':')[1].split('.')[0].split(',').map((w) => String(words.indexOf(w.trim()))).join('');
    assert.match(homeCode, /^\d{6}$/);

    // Aus dem Heimnetz: der Code eines fremden Geräts zählt wie ein falscher, der eigene geht.
    assert.equal((await koppeln(secondCode, '198.51.100.10')).status, 400, 'fremder Code über der Grenze');
    assert.equal((await koppeln(homeCode, '192.0.2.99')).status, 429, 'Fremde warten weiter');
    const home = await koppeln(homeCode, '198.51.100.10');
    assert.equal(home.status, 200, await home.clone().text());
    const status = (await (await fetch(`${base}/api/status`, { headers: { Authorization: `Bearer ${ADMIN_TOKEN}` } })).json()) as {
      kopplungsschutz: { absender: number; fehlversucheInsgesamt: number; geraeteNetze: number };
    };
    assert.equal(status.kopplungsschutz.fehlversucheInsgesamt, 200);
    assert.equal(status.kopplungsschutz.geraeteNetze, 1);
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.ok(!output.includes('198.51.100.10') && !output.includes('2001:db8:'), 'keine Adressen im Protokoll');
  });
});

describe('Probelauf am Rechner: KUNIBERT_EINWILLIGUNG_PRUEFEN=0 (ohne NODE_ENV=production)', () => {
  let child: ChildProcess;
  let fake: { server: http.Server; state: FakeSpeechService; port: number };
  let base = '';
  let output = '';

  before(async () => {
    fake = await startFakeSpeechService();
    const port = await freePort();
    base = `http://127.0.0.1:${port}`;
    const env: Record<string, string> = {
      PATH: process.env.PATH || '',
      HOST: '127.0.0.1',
      PORT: String(port),
      PICASTAI_DEVICE_ID: ENV_DEVICE_ID,
      PICASTAI_DEVICE_TOKEN: ENV_DEVICE_TOKEN,
      PICASTAI_PUBLIC_BASE_URL: PUBLIC_BASE_URL,
      PICASTAI_STT_URL: `http://127.0.0.1:${fake.port}`,
      PICASTAI_STT_MODEL: 'test-stt',
      PICASTAI_TTS_URL: `http://127.0.0.1:${fake.port}`,
      PICASTAI_TTS_MODEL: 'test-tts',
      PICASTAI_TTS_VOICE: 'test-voice',
      KUNIBERT_EINWILLIGUNG_PRUEFEN: '0',
    };
    if (process.env.HOME) env.HOME = process.env.HOME;
    if (process.env.TMPDIR) env.TMPDIR = process.env.TMPDIR;
    child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout?.on('data', (chunk: Buffer) => (output += chunk));
    child.stderr?.on('data', (chunk: Buffer) => (output += chunk));
    const deadline = Date.now() + 60_000;
    for (;;) {
      if (child.exitCode !== null) throw new Error(`Server vorzeitig beendet (Code ${child.exitCode}):\n${output}`);
      try {
        if ((await fetch(`${base}/health`)).ok) break;
      } catch {
        // noch nicht bereit
      }
      if (Date.now() > deadline) throw new Error(`Server nicht rechtzeitig bereit:\n${output}`);
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  });

  after(async () => {
    if (child && child.exitCode === null) {
      const exited = new Promise((resolve) => child.once('exit', resolve));
      child.kill('SIGTERM');
      await exited;
    }
    if (fake) await new Promise<void>((resolve) => fake.server.close(() => resolve()));
  });

  it('ohne NODE_ENV=production antwortet der Server nur als dieser Rechner (kein Tunnel, keine fremde Webseite)', async () => {
    const ask = (host: string) => new Promise<number | undefined>((resolve, reject) => {
      const url = new URL(base);
      http.get({ host: url.hostname, port: url.port, path: '/health', headers: { Host: host } }, (res) => { res.resume(); resolve(res.statusCode); }).on('error', reject);
    });
    assert.equal(await ask('angreifer.example'), 403);
    assert.equal(await ask('localhost:3000'), 200);
  });

  it('ohne Kopplung und ohne Einwilligung geht die Frage durch Erkennung und Antwort', async () => {
    const headers = { Authorization: `Bearer ${ENV_DEVICE_TOKEN}`, 'X-Device-ID': ENV_DEVICE_ID };
    const res = await fetch(`${base}/v1/device/question`, { method: 'POST', headers, body: questionForm(wav16k()) });
    assert.equal(res.status, 200, await res.clone().text());
    assert.equal(fake.state.transcriptions, 1, 'die Aufnahme ging an die Spracherkennung');
    assert.ok(
      !fake.state.speechInputs.some((text) => text.includes('müssen mich deine Eltern')),
      'im Probelauf mit dem Schalter kein Hinweis auf die Einwilligung'
    );
  });
});
