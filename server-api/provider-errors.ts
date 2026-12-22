// Fehlerantworten fremder Dienste (Sprachmodell, Spracherkennung, Sprachausgabe), so gekürzt,
// dass sie gefahrlos in Fehlermeldungen und ins Protokoll dürfen.
//
// Warum: Der Fließtext einer Fehlerantwort kann den gesendeten Text enthalten. Ein Beispiel
// sind Prüffehler von FastAPI-Diensten wie Speaches (HTTP 422): Pydantic gibt den
// beanstandeten Eingabewert im Feld "input" zurück, also unter Umständen den ganzen
// Antworttext für das Kind. Protokolle dürfen aber nie Äußerungen oder Antworttexte
// enthalten (CLAUDE.md). Übrig bleiben deshalb nur der HTTP-Status und, wenn vorhanden,
// ein maschinenlesbarer Fehlercode wie "overloaded_error" (Anthropic), "INVALID_ARGUMENT"
// (Google) oder "string_too_long" (FastAPI).

/** Ein Fehlercode ist ein einzelnes Wort aus Buchstaben, Ziffern, _ . - (kein Satz, kein Text). */
const CODE_PATTERN = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/;

function asCode(value: unknown): string | null {
  return typeof value === 'string' && CODE_PATTERN.test(value) ? value : null;
}

/** Sucht in bekannten Feldern nach einem Fehlercode; Freitext-Felder werden nie gelesen. */
export function extractErrorCode(body: string): string | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const root = parsed as Record<string, unknown>;
  const error = root.error && typeof root.error === 'object' ? (root.error as Record<string, unknown>) : null;
  const detail = Array.isArray(root.detail) && root.detail[0] && typeof root.detail[0] === 'object'
    ? (root.detail[0] as Record<string, unknown>)
    : null;
  const candidates: unknown[] = [
    error?.type, // Anthropic: {"type":"error","error":{"type":"overloaded_error",...}}
    error?.status, // Google: {"error":{"code":400,"status":"INVALID_ARGUMENT",...}}
    error?.code,
    detail?.type, // FastAPI/Pydantic: {"detail":[{"type":"string_too_long",...,"input":"..."}]}
    root.code,
    root.type === 'error' ? null : root.type,
  ];
  for (const candidate of candidates) {
    const code = asCode(candidate);
    if (code) return code;
  }
  return null;
}

/** "HTTP 422 (string_too_long)" oder "HTTP 503": nie der Fließtext der Antwort. */
export function providerErrorSummary(status: number, body: string): string {
  const code = extractErrorCode(body);
  return code ? `HTTP ${status} (${code})` : `HTTP ${status}`;
}

/** Liest den Body einer Fehlerantwort (höchstens 64 KB) und gibt nur die gekürzte Fassung zurück. */
export async function summarizeErrorResponse(response: Response): Promise<string> {
  let body = '';
  try {
    body = (await response.text()).slice(0, 65_536);
  } catch {
    body = '';
  }
  return providerErrorSummary(response.status, body);
}

/**
 * Netzwerkfehler von fetch für Meldungen und Protokoll: nur der Fehlercode (ECONNREFUSED, UND_ERR_SOCKET …) oder der
 * Name, nie die Meldung. In ihr können die ganze Adresse mit Zugangsdaten oder der Wert einer Kopfzeile stehen, also
 * der Schlüssel („Headers.append: "…" is an invalid header value“).
 */
export function networkErrorCode(error: unknown): string {
  const err = error as { name?: unknown; code?: unknown; cause?: { name?: unknown; code?: unknown } | null } | null | undefined;
  for (const candidate of [err?.cause?.code, err?.code, err?.cause?.name, err?.name]) {
    const code = asCode(candidate);
    if (code) return code;
  }
  return 'unbekannt';
}

/** Eigene Fehler, deren Meldung aus festen Texten, Zahlen und Fehlercodes besteht. */
const OWN_ERRORS = new Set(['LlmError', 'VoiceProviderError', 'AudioError', 'DeviceStoreError']);

/**
 * Ein gefangener Fehler fürs Protokoll. Eigene Fehler mit ihrer Meldung; von allen anderen nur Name und Fundstelle im
 * Code, ohne die Meldung: Sie kann ein Stück Eingabe zeigen (JSON.parse tut das), also eine Äußerung oder einen Schlüssel.
 */
export function logReason(error: unknown): string {
  if (!(error instanceof Error)) return 'unbekannter Fehler';
  if (OWN_ERRORS.has(error.name)) return error.message;
  const frames = (error.stack ?? '').split('\n').filter((line) => /^\s+at /.test(line)).slice(0, 6);
  return [networkErrorCode(error), ...frames].join('\n');
}
