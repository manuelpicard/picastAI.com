import assert from 'node:assert/strict';
import test from 'node:test';
import { extractErrorCode, logReason, networkErrorCode, providerErrorSummary, summarizeErrorResponse } from './provider-errors.js';
import { LlmError } from './llm.js';
import { VoiceProviderError } from './voice.js';

const CHILD_TEXT = 'Kunibert erwachte im Dachzimmer';

test('Anthropic, Google und FastAPI: nur Status und Fehlercode, nie der Fließtext', () => {
  assert.equal(
    providerErrorSummary(529, JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } })),
    'HTTP 529 (overloaded_error)'
  );
  assert.equal(
    providerErrorSummary(400, JSON.stringify({ error: { code: 400, message: `Sentence starting with: "${CHILD_TEXT}" is too long.`, status: 'INVALID_ARGUMENT' } })),
    'HTTP 400 (INVALID_ARGUMENT)'
  );
  // Pydantic gibt den beanstandeten Wert im Feld "input" zurück: hier der Antworttext für das Kind.
  const fastApi = JSON.stringify({ detail: [{ type: 'string_too_long', loc: ['body', 'input'], msg: 'zu lang', input: CHILD_TEXT }] });
  assert.equal(providerErrorSummary(422, fastApi), 'HTTP 422 (string_too_long)');
});

test('Freitext, HTML und Felder mit Leerzeichen ergeben nur den Status', () => {
  assert.equal(providerErrorSummary(500, `Fehler bei «${CHILD_TEXT}»`), 'HTTP 500');
  assert.equal(providerErrorSummary(502, '<html><body>Bad Gateway</body></html>'), 'HTTP 502');
  assert.equal(providerErrorSummary(404, JSON.stringify({ detail: `Model '${CHILD_TEXT}' is not installed` })), 'HTTP 404');
  assert.equal(extractErrorCode(JSON.stringify({ error: { type: CHILD_TEXT } })), null, 'ein Satz ist kein Code');
  assert.equal(extractErrorCode(JSON.stringify({ code: 'a'.repeat(80) })), null, 'zu lang für einen Code');
  assert.equal(extractErrorCode(''), null);
  assert.equal(extractErrorCode('null'), null);
  assert.equal(extractErrorCode('[1,2]'), null);
});

test('summarizeErrorResponse liest den Body und gibt nur die Kurzfassung zurück', async () => {
  const response = new Response(JSON.stringify({ error: { type: 'rate_limit_error', message: CHILD_TEXT } }), { status: 429 });
  assert.equal(await summarizeErrorResponse(response), 'HTTP 429 (rate_limit_error)');
});

test('Netzwerkfehler: nur Code oder Name, nie Adresse, Zugangsdaten oder Kopfzeile', () => {
  assert.equal(networkErrorCode(Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } })), 'ECONNREFUSED');
  assert.equal(networkErrorCode(new TypeError('Request cannot be constructed from a URL that includes credentials: http://name:geheim@sprache.example')), 'TypeError');
  assert.equal(networkErrorCode(Object.assign(new Error('x'), { cause: { code: 'zwei Wörter' }, code: 'EAI_AGAIN' })), 'EAI_AGAIN');
  for (const odd of [null, undefined, 'geheim', 7, {}]) assert.equal(networkErrorCode(odd), 'unbekannt');
});

test('Protokoll: eigene Fehler mit Meldung, fremde nur mit Name und Fundstelle', () => {
  assert.equal(logReason(new LlmError('Anthropic: Zeitüberschreitung')), 'Anthropic: Zeitüberschreitung');
  assert.equal(logReason(new VoiceProviderError('TTS-Timeout', true)), 'TTS-Timeout');
  let error: unknown;
  try { JSON.parse(CHILD_TEXT); } catch (err) { error = err; }
  assert.ok((error as Error).message.includes('Kunibert'), 'JSON.parse zeigt ein Stück der Eingabe');
  const line = logReason(error);
  assert.match(line, /^SyntaxError\n\s+at /);
  assert.ok(!line.includes('Kunibert'), line);
  // Auch eine Meldung über mehrere Zeilen kommt nicht über den Stack ins Protokoll.
  assert.ok(!logReason(new Error(`eins\n${CHILD_TEXT}\n  zwei`)).includes('Kunibert'));
  assert.equal(logReason(CHILD_TEXT), 'unbekannter Fehler');
});
