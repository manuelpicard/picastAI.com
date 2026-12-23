// Was der Server vor dem Start prüft: Einstellungen, mit denen er nicht laufen darf. Eine Warnung im Protokoll liest
// niemand rechtzeitig; darum startet er dann gar nicht und sagt, was zu ändern ist.
//
// Der Hintergrund: Ohne NODE_ENV=production gibt es Entwicklungsgeräte, deren Tokens öffentlich im Repo stehen, und der
// Vite-Entwicklungsserver liefert Dateien aus dem Repo aus. Beides ist nur auf dem eigenen Rechner in Ordnung.

/** Tokens der Entwicklungsgeräte. Sie stehen öffentlich im Repo und gelten im Betrieb nie. */
export const DEV_DEVICES = [
  { deviceId: 'prototype-1', token: 'test-token-kunibert-2026', name: 'Raspberry Pi Prototyp #1' },
  { deviceId: 'simulator-web', token: 'sim-web-token-xyz-123', name: 'Web Client Simulator' },
] as const;

/** So viele Zeichen hat ein Geräte-Token im Betrieb mindestens (deploy/setup-server.sh erzeugt 64). */
export const MIN_DEVICE_TOKEN_CHARS = 20;

/** Nur dieser Rechner? Das ganze Netz 127.0.0.0/8, ::1 und localhost. */
export function isLoopbackHost(host: string): boolean {
  const h = host.trim().toLowerCase().replace(/^\[(.*)\]$/, '$1');
  return h === 'localhost' || h === '::1' || /^127(\.\d{1,3}){3}$/.test(h);
}

/** Der Kopf Host einer Anfrage (mit oder ohne Port): Ist damit dieser Rechner gemeint? */
export function isLocalHostHeader(header: string | undefined): boolean {
  return isLoopbackHost((header ?? '').replace(/:\d+$/, ''));
}

/** Enthält eine Adresse Name oder Passwort (https://name:passwort@…)? fetch lehnt sie ab, und sie stünden im Fehlertext. */
export function hasUrlCredentials(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    return Boolean(url.username || url.password);
  } catch {
    return false;
  }
}

/** Ein Schlüssel, den fetch als Kopfzeile annimmt: sichtbare ASCII-Zeichen ohne Leerzeichen. */
const isHeaderSafeKey = (key: string): boolean => /^[\x21-\x7e]+$/.test(key);

interface StartEnv {
  NODE_ENV?: string;
  PICASTAI_DEVICE_ID?: string;
  PICASTAI_DEVICE_TOKEN?: string;
  KUNIBERT_DEVICE_ID?: string;
  KUNIBERT_DEVICE_TOKEN?: string;
}

interface StartConfig {
  host: string;
  trustProxy: unknown;
  anthropicApiKey?: string | null;
  anthropicBaseUrl?: string | null;
  sttUrl?: string | null;
  sttApiKey?: string | null;
  ttsUrl?: string | null;
  ttsApiKey?: string | null;
  pocketTtsUrl?: string | null;
}

/**
 * Gründe, nicht zu starten (leer = alles gut). Die Texte nennen nur die Namen der Variablen, nie einen Wert:
 * Sie landen im Protokoll, und ein vertippter Wert kann ein Schlüssel sein.
 */
export function startProblems(env: StartEnv, config: StartConfig): string[] {
  const problems: string[] = [];
  const mode = env.NODE_ENV ?? '';
  if (!['', 'production', 'development', 'test'].includes(mode)) {
    problems.push('NODE_ENV ist weder „production“ noch „development“ (Tippfehler?). Im Betrieb genau NODE_ENV=production setzen.');
  } else if (mode !== 'production') {
    if (!isLoopbackHost(config.host)) {
      problems.push('Ohne NODE_ENV=production gelten Entwicklungsgeräte mit bekannten Tokens. Deshalb lauscht der Server dann nur auf diesem Rechner: HOST=127.0.0.1 setzen oder weglassen. Für das Heimnetz und den Betrieb NODE_ENV=production.');
    }
    // Hinter Caddy lauscht der Server auch nur auf 127.0.0.1 und ist doch aus dem ganzen Netz erreichbar.
    if (config.trustProxy) {
      problems.push('PICASTAI_TRUST_PROXY ist gesetzt, der Server steht also hinter einem Proxy und ist von außen erreichbar. Dann ist NODE_ENV=production Pflicht.');
    }
  }
  if (mode === 'production') {
    const id = env.PICASTAI_DEVICE_ID || env.KUNIBERT_DEVICE_ID;
    const token = env.PICASTAI_DEVICE_TOKEN || env.KUNIBERT_DEVICE_TOKEN;
    if (id && token) {
      if (DEV_DEVICES.some((d) => d.token === token)) problems.push('PICASTAI_DEVICE_TOKEN ist ein Test-Token, das öffentlich im Repo steht. Ein eigenes erzeugen: openssl rand -hex 32');
      else if (token.length < MIN_DEVICE_TOKEN_CHARS) problems.push(`PICASTAI_DEVICE_TOKEN ist zu kurz (mindestens ${MIN_DEVICE_TOKEN_CHARS} Zeichen). Ein neues erzeugen: openssl rand -hex 32`);
    }
  }
  for (const [name, key] of [['ANTHROPIC_API_KEY', config.anthropicApiKey], ['PICASTAI_STT_API_KEY', config.sttApiKey], ['PICASTAI_TTS_API_KEY', config.ttsApiKey]] as const) {
    if (key && !isHeaderSafeKey(key)) problems.push(`${name} enthält ungültige Zeichen (Leerzeichen, Zeilenumbruch oder typografische Anführungszeichen mit eingefügt?).`);
  }
  for (const [name, url] of [['ANTHROPIC_BASE_URL', config.anthropicBaseUrl], ['PICASTAI_STT_URL', config.sttUrl], ['PICASTAI_TTS_URL', config.ttsUrl], ['PICASTAI_POCKET_TTS_URL', config.pocketTtsUrl]] as const) {
    if (hasUrlCredentials(url)) problems.push(`${name} enthält Name oder Passwort in der Adresse. Das geht nicht; einen Schlüssel in die eigene Variable eintragen.`);
  }
  return problems;
}
