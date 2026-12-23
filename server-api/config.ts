// Zentrale Konfiguration für alle Kunibert-Umgebungsvariablen
import {
  DEFAULT_GOOGLE_VOICE,
  GOOGLE_TTS_HOST,
  isValidGoogleApiKey,
  isValidGoogleVoiceName,
  isValidSpeakingRate,
} from './google-speech.js';
import { DEFAULT_POCKET_VOICE, isValidPauseMs, isValidPocketUrl, isValidPocketVoice, isValidTempo } from './pocket-speech.js';
import { normalizePublicBaseUrl, parseTrustProxy, type TrustProxySetting } from './http-utils.js';
import { isValidParentKey } from './eltern-datei.js';
import { PENDING_WAIT_MAX_MS } from './timing.js';
import path from 'path';

export type TtsProviderName = 'openai-compatible' | 'google' | 'pocket';

export interface KunibertConfig {
  // Server-Netzwerk
  port: number;
  host: string;
  adminToken: string | null;
  /** Ursprung, unter dem Geräte den Server erreichen (für die audio_url); null = aus der Anfrage ableiten. */
  publicBaseUrl: string | null;
  /** Express "trust proxy" (hinter TLS-beendendem Proxy nötig, damit https erkannt wird). */
  trustProxy: TrustProxySetting;

  // KI & Sprachmodelle
  llmProvider: 'anthropic' | 'none';
  llmTimeoutMs: number;
  anthropicApiKey: string | null;
  anthropicModel: string;
  /** Preise für die Kostenzeile im Protokoll: "Eingabe,Ausgabe,CacheSchreiben,CacheLesen" in $ je Million Token; leer = Listenpreis nach Modellname (server-api/costs.ts). */
  llmPrices: string;
  anthropicBaseUrl: string;
  /**
   * Arbeitsbereich (Workspace) für Claude, zum Beispiel wrkspc_01ABC… . Nötig bei Schlüsseln, die an eine
   * Person gebunden sind (sk-ant-usr-…): Ohne den Kopf anthropic-workspace-id lehnt die API mit
   * HTTP 400 (invalid_request_error) ab. Keine Geheimzahl; steht in der Console unter Arbeitsbereiche.
   */
  anthropicWorkspaceId: string | null;
  /**
   * Spracherkennung über eine OpenAI-kompatible Schnittstelle (POST {sttUrl}/audio/transcriptions),
   * z. B. ein eigener Speaches-Server. null = aus. Es gibt keinen Voreinstellungsdienst:
   * Kinderstimmen sollen nur an einen Dienst gehen, den der Betreiber bewusst gewählt hat.
   */
  sttUrl: string | null;
  /** Optionaler Schlüssel; ein eigener Server im eigenen Netz braucht keinen. */
  sttApiKey: string | null;
  sttModel: string;
  /** Optionaler Hinweis an die Spracherkennung (PICASTAI_STT_PROMPT); leer = keiner. */
  sttPrompt: string;
  /** Sprachausgabe über eine OpenAI-kompatible Schnittstelle (POST {ttsUrl}/audio/speech). null = aus. */
  ttsUrl: string | null;
  ttsApiKey: string | null;
  ttsModel: string;
  ttsVoice: string;
  /**
   * Anbieter der Sprachausgabe: 'openai-compatible' (ttsUrl/ttsModel/ttsVoice, Standard) oder
   * 'google' (Google Cloud Text-to-Speech, Chirp 3 HD, EU-Endpunkt). Die Spracherkennung bleibt
   * davon unberührt und geht immer an den Dienst unter sttUrl: die Kinderstimme verlässt den
   * eigenen Server nicht.
   */
  ttsProvider: TtsProviderName;
  googleTtsKey: string | null;
  /** Google: Stimmenname, Standard de-DE-Chirp3-HD-Algenib. */
  googleTtsVoice: string;
  /** Google: Tempo 0,25 bis 2,0 (PICASTAI_GOOGLE_TTS_RATE); leer = Standard 0,95. */
  googleTtsRate: string;
  /** Pocket TTS (`pocket-tts serve`): Adresse, Stimme (Standard stuart_bell), Tempo (0,92), Satzpause in ms (450). */
  pocketTtsUrl: string | null;
  pocketTtsVoice: string;
  pocketTtsTempo: string;
  pocketTtsPauseMs: string;
  voiceTimeoutMs: number;

  // Erzähl- & Pädagogik-Parameter
  ageBracket: string;
  partsPerEpisode: number;
  /** Nächsten Geschichtenteil im Hintergrund vorbereiten (server-api/prefetch.ts). Aus mit PICASTAI_STORY_PREFETCH=0. */
  storyPrefetch: boolean;
  /** Ton-Strom (Punkt 71): Geschichten Absatz für Absatz vertonen und ausliefern, für Geräte, die es anfragen. Standard aus. */
  audioStream: boolean;
  /**
   * Punkt B1: Klingt eine Äußerung an der Sprechtaste nach Geschichte, Idee oder „weiter“, startet die
   * Geschichte gleichzeitig mit der Einordnung (server-api/brain.ts, likelyStoryTurn). An mit
   * KUNIBERT_EINORDNUNG_PARALLEL=1, Standard aus.
   */
  parallelClassification: boolean;
  storyMinWords: number;
  storyMaxWords: number;
  answerMaxWords: number;

  // Sicherheit & Kinderschutz
  emergencyNumberPrimary: string;
  emergencyNumberKummer: string;

  // Audio & Speicher-Grenzen
  audioTtlSeconds: number;
  audioSampleRate: number;
  rateLimitMaxTurns: number;
  rateLimitWindowSeconds: number;

  // Diagnose & Protokollierung
  diagnosticText: boolean;
  /** Testfeld `transcript` bei POST /v1/device/question (Text statt Spracherkennung), siehe isTestTranscriptEnabled. */
  testTranscript: boolean;
  /** Ohne Einwilligung der Eltern keine Spracherkennung und kein Sprachmodell, siehe isConsentRequired. */
  requireConsent: boolean;
  /** Höchstens so lange wartet eine Anfrage auf einen alten Ton-Strom desselben Geräts, siehe pendingWaitLimitMs. */
  pendingWaitMaxMs: number;
  /**
   * Eltern-Steuerung dauerhaft (Punkt E2, server-api/eltern-datei.ts): Datei (KUNIBERT_ELTERN_DATEI) und
   * Schlüssel für die Pseudonyme (KUNIBERT_ELTERN_SCHLUESSEL, nur wenn gültig; nie ausgeben). Fehlt eins
   * von beiden, liegt die Eltern-Steuerung nur im Arbeitsspeicher, siehe parentStateWarnings.
   */
  parentStateFile: string | null;
  parentStateKey: string | null;

  // Geräteliste: 'memory' (flüchtig, Standard) oder 'firestore' (dauerhaft)
  deviceStore: 'memory' | 'firestore';
}

export function isDiagnosticTextEnabled(
  env: { NODE_ENV?: string; KUNIBERT_DIAGNOSTIC_TEXT?: string } = process.env
): boolean {
  return env.NODE_ENV !== 'production' && env.KUNIBERT_DIAGNOSTIC_TEXT?.trim() === '1';
}

/**
 * Testfeld `transcript` (Text statt Aufnahme) bei POST /v1/device/question.
 *
 * Damit lassen sich Sicherheitsweiche und Antworten am Server prüfen, ohne zu sprechen. Geräte
 * senden das Feld nie. Bis zum 12.11.2026 wirkte es auch im Betrieb; seitdem gilt es mit
 * NODE_ENV=production nur, wenn KUNIBERT_TEST_TRANSCRIPT=1 ausdrücklich gesetzt ist (für
 * Testtage mit Erwachsenen). Vor dem ersten Kind bleibt die Variable weg.
 */
export function isTestTranscriptEnabled(
  env: { NODE_ENV?: string; KUNIBERT_TEST_TRANSCRIPT?: string } = process.env
): boolean {
  if (env.NODE_ENV !== 'production') return true;
  return env.KUNIBERT_TEST_TRANSCRIPT?.trim() === '1';
}

/**
 * Einwilligungs-Prüfung (Eltern-App, server-api/eltern.ts): Ohne Einwilligung der Eltern laufen
 * weder Spracherkennung noch Sprachmodell; das Gerät hört nur einen festen Hinweis. Standardmäßig
 * an. Nur außerhalb von NODE_ENV=production (Probelauf am Rechner, Web-Simulator) lässt sie sich
 * mit KUNIBERT_EINWILLIGUNG_PRUEFEN=0 abschalten; im Betrieb ist sie immer an.
 */
export function isConsentRequired(
  env: { NODE_ENV?: string; KUNIBERT_EINWILLIGUNG_PRUEFEN?: string } = process.env
): boolean {
  if (env.NODE_ENV === 'production') return true;
  return env.KUNIBERT_EINWILLIGUNG_PRUEFEN?.trim() !== '0';
}

/**
 * Grenze für das Warten auf einen alten Ton-Strom desselben Geräts (N1126-1338-f, `pendingWaitMs` in timing.ts).
 * Im Betrieb (NODE_ENV=production) immer PENDING_WAIT_MAX_MS (30 s). Nur außerhalb davon lässt sie sich für Tests
 * mit KUNIBERT_TEST_STROM_WARTEN_MS kürzer stellen (100 ms bis 30 s), nie länger: Sonst risse die Zeitkette.
 * So prüft ein Test am echten Server das Verwerfen, ohne 30 s zu warten (Prüfung von PR #134, Befund 2).
 */
export function pendingWaitLimitMs(
  env: { NODE_ENV?: string; KUNIBERT_TEST_STROM_WARTEN_MS?: string } = process.env
): number {
  const raw = env.KUNIBERT_TEST_STROM_WARTEN_MS?.trim();
  if (env.NODE_ENV === 'production' || !raw || !/^\d+$/.test(raw)) return PENDING_WAIT_MAX_MS;
  return Math.min(PENDING_WAIT_MAX_MS, Math.max(100, Number(raw)));
}

/**
 * Datei und Schlüssel der Eltern-Steuerung (Punkt E2). Dauerhaft nur mit beiden; einen zu kurzen
 * Schlüssel nimmt der Server nicht (es gibt keinen Standardwert und keinen Zufallswert je Start:
 * sonst passten die Pseudonyme nach einem Neustart nicht mehr, und die Einwilligungen wären weg).
 */
export function parentStateSettings(
  env: { KUNIBERT_ELTERN_DATEI?: string; KUNIBERT_ELTERN_SCHLUESSEL?: string } = process.env
): { file: string | null; key: string | null } {
  const file = env.KUNIBERT_ELTERN_DATEI?.trim() || '';
  const key = env.KUNIBERT_ELTERN_SCHLUESSEL?.trim() || '';
  if (!file || !isValidParentKey(key)) return { file: null, key: null };
  return { file: path.resolve(file), key };
}

/**
 * Warnungen beim Start zur Eltern-Steuerung. Im Betrieb ohne Datei oder Schlüssel startet der Server
 * (vorläufig entschieden am 23.11.2026, 06:50): Ohne Speicher gehen nach einem Neustart nur die
 * Einwilligungen verloren, und das Gerät sagt dann nur den festen Hinweis. Das schützt die Kinder;
 * ein Server, der nicht startet, schützte niemanden zusätzlich. Die Warnung ist dafür deutlich.
 */
export function parentStateWarnings(
  env: { NODE_ENV?: string; KUNIBERT_ELTERN_DATEI?: string; KUNIBERT_ELTERN_SCHLUESSEL?: string } = process.env
): string[] {
  const warnings: string[] = [];
  const file = env.KUNIBERT_ELTERN_DATEI?.trim() || '';
  const key = env.KUNIBERT_ELTERN_SCHLUESSEL?.trim() || '';
  if (key && !isValidParentKey(key)) {
    warnings.push('Eltern-Steuerung: KUNIBERT_ELTERN_SCHLUESSEL ist zu kurz oder enthält Leer- oder Sonderzeichen (mindestens 32 Zeichen, zum Beispiel openssl rand -hex 32) und wird nicht verwendet.');
  }
  if (!parentStateSettings(env).file && (env.NODE_ENV === 'production' || file || key)) {
    warnings.push(
      'Eltern-Steuerung nur im Arbeitsspeicher: Nach einem Neustart sind Einwilligung, Schlafmodus, Ruhezeiten und Kopplungen weg; ' +
        'das Gerät sagt dann nur den festen Hinweis, bis die Eltern neu koppeln und einwilligen, und es gibt keinen Nachweis der Einwilligung. ' +
        'KUNIBERT_ELTERN_DATEI und KUNIBERT_ELTERN_SCHLUESSEL setzen (deploy/EINRICHTUNG.md). Vor dem ersten Kind nötig.'
    );
  }
  return warnings;
}

/** Hinweise beim Start: Testschalter, die im Betrieb mit Kindern aus sein müssen. */
export function testSwitchWarnings(
  env: { NODE_ENV?: string; KUNIBERT_TEST_TRANSCRIPT?: string } = process.env
): string[] {
  if (env.NODE_ENV === 'production' && isTestTranscriptEnabled(env)) {
    return ['KUNIBERT_TEST_TRANSCRIPT=1: Das Testfeld transcript ist aktiv (Text statt Aufnahme). Nur für Tests mit Erwachsenen; vor dem ersten Kind entfernen.'];
  }
  return [];
}

/**
 * Wahl des Sprachmodell-Anbieters: PICASTAI_LLM_PROVIDER=anthropic | none, ohne Angabe
 * Anthropic, wenn ein Key da ist. Gemini gibt es nicht mehr: Googles Bedingungen schließen
 * Anwendungen aus, die sich an unter 18-Jährige richten. Ein ausdrückliches "gemini" ergibt
 * "none" (feste Erzähltexte) statt eines stillen Wechsels des Anbieters; llmConfigWarnings
 * meldet es beim Start.
 */
export function resolveLlmProvider(
  env: { PICASTAI_LLM_PROVIDER?: string; ANTHROPIC_API_KEY?: string } = process.env
): 'anthropic' | 'none' {
  const requested = env.PICASTAI_LLM_PROVIDER?.trim().toLowerCase();
  if (requested === 'anthropic' || requested === 'none') return requested;
  if (requested === 'gemini') return 'none';
  if (env.ANTHROPIC_API_KEY?.trim()) return 'anthropic';
  return 'none';
}

/** Arbeitsbereichs-ID der Claude Console: wrkspc_ und Buchstaben oder Ziffern. */
export function isValidWorkspaceId(value: string): boolean {
  return /^wrkspc_[A-Za-z0-9]{8,64}$/.test(value);
}

/** Warnung beim Start, wenn noch Gemini-Einstellungen vorhanden sind (sie wirken nicht mehr) oder die Arbeitsbereichs-ID ungültig ist. */
export function llmConfigWarnings(
  env: { PICASTAI_LLM_PROVIDER?: string; GEMINI_API_KEY?: string; PICASTAI_GEMINI_MODEL?: string; PICASTAI_ANTHROPIC_WORKSPACE_ID?: string } = process.env
): string[] {
  const warnings: string[] = [];
  const workspace = env.PICASTAI_ANTHROPIC_WORKSPACE_ID?.trim();
  if (workspace && !isValidWorkspaceId(workspace)) {
    warnings.push('Sprachmodell: PICASTAI_ANTHROPIC_WORKSPACE_ID ist ungültig (erwartet z. B. wrkspc_01ABC…) und wird ignoriert.');
  }
  if (env.PICASTAI_LLM_PROVIDER?.trim().toLowerCase() === 'gemini') {
    warnings.push('Sprachmodell: PICASTAI_LLM_PROVIDER=gemini wird nicht mehr unterstützt (Gemini ist für Kinderprodukte nicht zulässig). Es greifen die festen Erzähltexte; auf anthropic umstellen.');
  }
  if (env.GEMINI_API_KEY?.trim() || env.PICASTAI_GEMINI_MODEL?.trim()) {
    warnings.push('GEMINI_API_KEY und PICASTAI_GEMINI_MODEL werden nicht mehr gelesen und können aus der Umgebung entfernt werden.');
  }
  return warnings;
}

/** Anbieter der Sprachausgabe: nur ein ausdrückliches "google" wählt Google, sonst der OpenAI-kompatible Dienst. */
export function resolveTtsProvider(env: { PICASTAI_TTS_PROVIDER?: string } = process.env): TtsProviderName {
  const requested = env.PICASTAI_TTS_PROVIDER?.trim().toLowerCase();
  return requested === 'google' || requested === 'pocket' ? requested : 'openai-compatible';
}

/** Warnung beim Start bei einem unbekannten Wert für PICASTAI_TTS_PROVIDER (er würde sonst still ignoriert). */
export function ttsProviderWarnings(env: { PICASTAI_TTS_PROVIDER?: string } = process.env): string[] {
  const requested = env.PICASTAI_TTS_PROVIDER?.trim().toLowerCase();
  if (requested && requested !== 'google' && requested !== 'pocket' && requested !== 'openai-compatible') {
    return [`Sprachausgabe: PICASTAI_TTS_PROVIDER=${requested} ist unbekannt (erlaubt: openai-compatible, google, pocket). Es gilt openai-compatible.`];
  }
  return [];
}

/** Adresse eines Sprachdienstes: ohne Leerzeichen und ohne abschließenden Schrägstrich; leer = nicht gesetzt. */
export function normalizeServiceUrl(value: string | undefined): string | null {
  const trimmed = value?.trim().replace(/\/+$/, '');
  return trimmed ? trimmed : null;
}

function hostnameOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

/** Anbieter, die für ein Produkt für Kinder bewusst ausgeschlossen sind (Entscheidung vom 5.11.2026). */
const EXCLUDED_VOICE_HOSTS = ['api.openai.com', 'generativelanguage.googleapis.com'];

/**
 * Warnungen beim Start für Sprachdienst-Einstellungen, die Kinderstimmen gefährden:
 * unverschlüsselte Verbindung zu einem anderen Rechner und ausgeschlossene Anbieter.
 */
export function voiceConfigWarnings(
  config: Pick<KunibertConfig, 'sttUrl' | 'ttsUrl'> &
    Partial<Pick<KunibertConfig, 'ttsProvider' | 'googleTtsKey' | 'googleTtsVoice' | 'googleTtsRate' | 'pocketTtsUrl' | 'pocketTtsVoice' | 'pocketTtsTempo' | 'pocketTtsPauseMs'>>
): string[] {
  const warnings: string[] = [];
  const google = config.ttsProvider === 'google';
  const pocket = config.ttsProvider === 'pocket';
  const services: Array<[string, string | null]> = [
    ['Spracherkennung', config.sttUrl],
    // Bei Google ist die Sprachausgabe-Adresse nicht in Gebrauch.
    ['Sprachausgabe', google ? null : pocket ? config.pocketTtsUrl ?? null : config.ttsUrl],
  ];
  for (const [name, url] of services) {
    if (!url) continue;
    const host = hostnameOf(url);
    if (!host) {
      warnings.push(`${name}: Die Adresse ist keine gültige URL und wird nicht funktionieren.`);
      continue;
    }
    if (url.toLowerCase().startsWith('http://') && !LOOPBACK_HOSTS.has(host)) {
      warnings.push(`${name}: ${host} wird unverschlüsselt (http) angesprochen. Außerhalb des eigenen Rechners nur https verwenden.`);
    }
    if (EXCLUDED_VOICE_HOSTS.some((excluded) => host === excluded || host.endsWith(`.${excluded}`))) {
      warnings.push(`${name}: ${host} ist für Kinderprodukte ausgeschlossen (Anbieterbedingungen bzw. Entscheidung vom 5.11.2026).`);
    }
  }
  if (google) warnings.push(...googleConfigWarnings(config));
  if (pocket) warnings.push(...pocketConfigWarnings(config));
  return warnings;
}

function pocketConfigWarnings(
  config: Partial<Pick<KunibertConfig, 'pocketTtsUrl' | 'pocketTtsVoice' | 'pocketTtsTempo' | 'pocketTtsPauseMs'>>
): string[] {
  const warnings: string[] = [];
  if (!config.pocketTtsUrl || !isValidPocketUrl(config.pocketTtsUrl)) {
    warnings.push('Sprachausgabe (Pocket): PICASTAI_POCKET_TTS_URL fehlt oder ist ungültig (erwartet z. B. http://127.0.0.1:8001, ohne Pfad). Die Sprachausgabe bleibt aus.');
  }
  if (!isValidPocketVoice(config.pocketTtsVoice ?? '')) {
    warnings.push('Sprachausgabe (Pocket): Die Stimme ist ungültig (erwartet z. B. stuart_bell). Die Sprachausgabe bleibt aus.');
  }
  if (config.pocketTtsTempo && !isValidTempo(config.pocketTtsTempo)) {
    warnings.push('Sprachausgabe (Pocket): PICASTAI_POCKET_TTS_TEMPO ist ungültig (erlaubt 0.7 bis 1.3) und wird ignoriert; es gilt 0.92.');
  }
  if (config.pocketTtsPauseMs && !isValidPauseMs(config.pocketTtsPauseMs)) {
    warnings.push('Sprachausgabe (Pocket): PICASTAI_POCKET_TTS_PAUSE_MS ist ungültig (erlaubt 0 bis 2000) und wird ignoriert; es gilt 450.');
  }
  return warnings;
}

function googleConfigWarnings(
  config: Partial<Pick<KunibertConfig, 'googleTtsKey' | 'googleTtsVoice' | 'googleTtsRate'>>
): string[] {
  const warnings: string[] = [];
  const voice = config.googleTtsVoice ?? '';
  if (!config.googleTtsKey || !voice) {
    warnings.push('Sprachausgabe (Google): Schlüssel und Stimme (PICASTAI_GOOGLE_TTS_KEY, _VOICE) müssen gesetzt sein, sonst bleibt die Sprachausgabe aus.');
    return warnings;
  }
  if (!isValidGoogleApiKey(config.googleTtsKey)) {
    warnings.push('Sprachausgabe (Google): PICASTAI_GOOGLE_TTS_KEY enthält ungültige Zeichen (Leerzeichen, Zeilenumbruch oder Anführungszeichen mit eingefügt?). Die Sprachausgabe bleibt aus.');
  }
  if (!isValidGoogleVoiceName(voice)) {
    warnings.push('Sprachausgabe (Google): Der Stimmenname ist ungültig (erwartet z. B. de-DE-Chirp3-HD-Algenib). Die Sprachausgabe bleibt aus.');
  }
  if (config.googleTtsRate && !isValidSpeakingRate(config.googleTtsRate)) {
    warnings.push('Sprachausgabe (Google): PICASTAI_GOOGLE_TTS_RATE ist ungültig (erlaubt 0.25 bis 2.0, z. B. 0.9) und wird ignoriert; es gilt 0.95.');
  }
  return warnings;
}

export function loadConfig(): KunibertConfig {
  const parseNum = (val: string | undefined, fallback: number): number => {
    if (!val) return fallback;
    const n = Number(val);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };
  const storyMinWords = parseNum(process.env.KUNIBERT_STORY_MIN_WORDS, 170);
  // Verdrehte Grenzen (Minimum über Maximum) würden im Prompt widersprüchlich lauten.
  const storyMaxWords = Math.max(storyMinWords, parseNum(process.env.KUNIBERT_STORY_MAX_WORDS, 230));

  return {
    port: parseNum(process.env.PORT, 3000),
    host: process.env.HOST?.trim() || '127.0.0.1',
    adminToken: process.env.PICASTAI_ADMIN_TOKEN?.trim() || null,
    publicBaseUrl: normalizePublicBaseUrl(process.env.PICASTAI_PUBLIC_BASE_URL),
    trustProxy: parseTrustProxy(process.env.PICASTAI_TRUST_PROXY),

    llmProvider: resolveLlmProvider(),
    llmTimeoutMs: Math.min(120_000, Math.max(3_000, parseNum(process.env.PICASTAI_LLM_TIMEOUT_MS, 30_000))),
    anthropicApiKey: process.env.ANTHROPIC_API_KEY?.trim() || null,
    anthropicModel: process.env.PICASTAI_ANTHROPIC_MODEL?.trim() || 'claude-sonnet-5-5',
    llmPrices: process.env.PICASTAI_LLM_PRICES?.trim() || '',
    anthropicBaseUrl: (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, ''),
    anthropicWorkspaceId: (() => {
      const value = process.env.PICASTAI_ANTHROPIC_WORKSPACE_ID?.trim() || '';
      return isValidWorkspaceId(value) ? value : null;
    })(),
    sttUrl: normalizeServiceUrl(process.env.PICASTAI_STT_URL),
    sttApiKey: process.env.PICASTAI_STT_API_KEY?.trim() || null,
    sttModel: process.env.PICASTAI_STT_MODEL?.trim() || '',
    sttPrompt: process.env.PICASTAI_STT_PROMPT?.trim() || '',
    ttsUrl: normalizeServiceUrl(process.env.PICASTAI_TTS_URL),
    ttsApiKey: process.env.PICASTAI_TTS_API_KEY?.trim() || null,
    ttsModel: process.env.PICASTAI_TTS_MODEL?.trim() || '',
    ttsVoice: process.env.PICASTAI_TTS_VOICE?.trim() || '',
    ttsProvider: resolveTtsProvider(),
    googleTtsKey: process.env.PICASTAI_GOOGLE_TTS_KEY?.trim() || null,
    googleTtsVoice: process.env.PICASTAI_GOOGLE_TTS_VOICE?.trim() || DEFAULT_GOOGLE_VOICE,
    googleTtsRate: process.env.PICASTAI_GOOGLE_TTS_RATE?.trim() || '',
    pocketTtsUrl: normalizeServiceUrl(process.env.PICASTAI_POCKET_TTS_URL),
    pocketTtsVoice: process.env.PICASTAI_POCKET_TTS_VOICE?.trim() || DEFAULT_POCKET_VOICE,
    pocketTtsTempo: process.env.PICASTAI_POCKET_TTS_TEMPO?.trim() || '',
    pocketTtsPauseMs: process.env.PICASTAI_POCKET_TTS_PAUSE_MS?.trim() || '',
    voiceTimeoutMs: Math.min(120_000, Math.max(3_000, parseNum(process.env.PICASTAI_VOICE_TIMEOUT_MS, 90_000))),

    ageBracket: process.env.KUNIBERT_AGE || 'sechs bis zehn',
    partsPerEpisode: Math.min(12, Math.max(3, parseNum(process.env.KUNIBERT_PARTS_PER_EPISODE, 5))),
    storyPrefetch: process.env.PICASTAI_STORY_PREFETCH?.trim() !== '0',
    audioStream: process.env.PICASTAI_AUDIO_STREAM?.trim() === '1',
    parallelClassification: process.env.KUNIBERT_EINORDNUNG_PARALLEL?.trim() === '1',
    storyMinWords,
    storyMaxWords,
    answerMaxWords: parseNum(process.env.KUNIBERT_ANSWER_MAX_WORDS, 80),

    emergencyNumberPrimary: process.env.KUNIBERT_EMERGENCY_NUMBER_PRIMARY || 'Eins Eins Zwei',
    emergencyNumberKummer: process.env.KUNIBERT_EMERGENCY_NUMBER_KUMMER || 'Eins Eins Sechs, Eins Eins Eins',

    audioTtlSeconds: parseNum(process.env.KUNIBERT_AUDIO_TTL, 120),
    audioSampleRate: parseNum(process.env.KUNIBERT_AUDIO_SAMPLE_RATE, 16000),
    rateLimitMaxTurns: parseNum(process.env.KUNIBERT_RATE_LIMIT, 30),
    rateLimitWindowSeconds: parseNum(process.env.KUNIBERT_RATE_LIMIT_WINDOW, 600),

    diagnosticText: isDiagnosticTextEnabled(),
    testTranscript: isTestTranscriptEnabled(),
    requireConsent: isConsentRequired(),
    pendingWaitMaxMs: pendingWaitLimitMs(),
    parentStateFile: parentStateSettings().file,
    parentStateKey: parentStateSettings().key,
    deviceStore: process.env.PICASTAI_DEVICE_STORE?.trim() === 'firestore' ? 'firestore' : 'memory',
  };
}

/**
 * Gibt eine sichere, maskierte Übersicht für das Dashboard zurück (niemals Secrets!).
 */
export function getSafeConfigSummary(config: KunibertConfig) {
  return {
    port: config.port,
    host: config.host,
    publicBaseUrl: config.publicBaseUrl,
    trustProxy: String(config.trustProxy),
    hasAnthropicKey: Boolean(config.anthropicApiKey),
    llmProvider: config.llmProvider,
    llmModel: config.llmProvider === 'anthropic' ? config.anthropicModel : null,
    // Nur der Rechnername, nie Pfad, Zugangsdaten oder Schlüssel.
    sttHost: config.sttUrl ? hostnameOf(config.sttUrl) : null,
    ttsProvider: config.ttsProvider,
    ttsHost: config.ttsProvider === 'google' ? GOOGLE_TTS_HOST : (config.ttsUrl ? hostnameOf(config.ttsUrl) : null),
    sttModel: config.sttModel,
    ttsModel: config.ttsProvider === 'google' ? '' : config.ttsModel,
    ttsVoice: config.ttsProvider === 'google' ? config.googleTtsVoice : config.ttsVoice,
    ageBracket: config.ageBracket,
    partsPerEpisode: config.partsPerEpisode,
    storyPrefetch: config.storyPrefetch,
    audioStream: config.audioStream,
    parallelClassification: config.parallelClassification,
    storyWordRange: `${config.storyMinWords}–${config.storyMaxWords} Wörter`,
    answerMaxWords: config.answerMaxWords,
    emergencyNumberPrimary: config.emergencyNumberPrimary,
    emergencyNumberKummer: config.emergencyNumberKummer,
    audioTtlSeconds: `${config.audioTtlSeconds} s (flüchtiger RAM)`,
    audioSampleRate: `${config.audioSampleRate} Hz (16-bit PCM)`,
    rateLimit: `${config.rateLimitMaxTurns} Turns pro ${Math.round(config.rateLimitWindowSeconds / 60)} Minuten`,
    diagnosticText: config.diagnosticText,
    testTranscript: config.testTranscript,
    requireConsent: config.requireConsent,
    // Grenze für das Warten auf einen alten Ton-Strom (N1126-1338-f): im Betrieb immer 30000 ms.
    pendingWaitMaxMs: config.pendingWaitMaxMs,
    // Nur ob, nie der Pfad oder der Schlüssel.
    elternDauerhaft: Boolean(config.parentStateFile && config.parentStateKey),
    deviceStore: config.deviceStore,
  };
}

export const config = loadConfig();
