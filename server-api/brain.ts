import { createLlmProvider, LlmError, type JsonSchema, type LlmProvider } from './llm.js';
import { logReason } from './provider-errors.js';
import {
  ANSWER_SYSTEM,
  EPISODE_CLOSING,
  EPISODE_SEEDS,
  EPISODE_SPARKS,
  seasonOf,
  seedsForSeason,
  STORY_PAUSE_TEXT,
  BEDTIME_HINT,
  IDEA_HINT,
  NEXT_PHASE_PREVIEW,
  PHASE_HINTS,
  RESUME_HINT,
  STORY_CLOSING,
  STORY_CLOSING_FIRST,
  STORYTELLER_SYSTEM,
  type StoryPhase,
} from './prompts.js';
import {
  ERROR_RESPONSE_DE,
  normalize,
  SAFETY_RESPONSE_DE,
  screen,
  screenOutput,
  UNCLEAR_RESPONSE_DE,
} from './safety.js';
import { generateMelodyWav, generateToneWav } from './audio.js';
import { config, type KunibertConfig } from './config.js';
import { costUsd, formatUsd, pricesFor, type LlmPrices, type LlmUsage } from './costs.js';
import { MAX_HEARD_CHARS, type PartBasis, type StopResume } from './stopp.js';
import { budgetTimeoutMs, MIN_LLM_MS, NO_TIMER, TTS_RESERVE_MS, TurnTimer, type StageTimer, type TimedStage } from './timing.js';

/** Fester Ersatztext, wenn das Sprachmodell fehlt, ausfällt oder seine Antwort abgelehnt wurde. */
export const FALLBACK_ANSWER_DE =
  'Das ist eine gute Frage. Die kann ich dir gerade leider nicht beantworten. ' +
  'Frag am besten deine Eltern oder eine Lehrerin, die wissen darüber oft ganz Erstaunliches. ' +
  'Wenn du eine Geschichte hören willst, drück die Erzähltaste.';

// Ohne Claude: feste Antworten auf Angst (Punkt N1120-1610-d). Nur Beruhigung und der Rat, mit einem
// Erwachsenen zu sprechen; keine Deutung. In den Geschichten bleibt der Drache böse (Erzählregeln vom
// 14.11.2026); hier geht es nur darum, dass er nicht zum Kind kommt. Die Sicherheitsweiche läuft vorher
// (`screen` in `handle`), kennt aber nicht jede Notlage: „Ich habe Angst vor Papa“ fängt sie, „Ich fürchte
// mich vor Papa“ landet hier (Punkt N1126-2323-e). Darum steht der Rat zum Erwachsenen allein, ohne „oder“,
// und heißt „dem du vertraust“ wie in der Hilfe-Ansage (unabhängige Prüfung von PR #145, Befund 3).
/** Angst ohne den Drachen, zum Beispiel „Ich habe Angst im Dunkeln“. */
export const FEAR_COMFORT_DE =
  'Angst haben ist ganz in Ordnung. Sag es am besten einem Erwachsenen, dem du vertraust. ' +
  'Jeder Mensch hat manchmal Angst, sogar Ritter Kunibert.';

/** Angst vor dem Drachen, oder die Frage, ob er kommt oder ob es ihn wirklich gibt. */
export const DRAGON_COMFORT_DE =
  'Den Drachen gibt es nur in den Geschichten von Ritter Kunibert. ' +
  'Zu dir kommt er nicht, auch nicht in der Nacht. ' +
  'Angst haben ist trotzdem ganz in Ordnung. Wenn du Angst hast, sag es einem Erwachsenen, dem du vertraust.';

// Lieber einmal zu oft beruhigen als „alle haben Angst vor ihm“ für ein Kind mit Angst (Befund 2 und 4).
const FEAR_WORDS = new Set([
  'angst', 'ängste', 'ängstlich', 'fürchte', 'fürcht', 'fürchten', 'fürchtest', 'fürchtet',
  'gruselig', 'gruselige', 'gruseligen', 'gruseliger', 'gruseliges', 'gruselt', 'grusle', 'grusel', 'gruseln',
  'unheimlich', 'unheimliche', 'unheimlichen', 'unheimlicher', 'unheimliches',
  'albtraum', 'albträume', 'albträumen', 'alptraum', 'alpträume', 'alpträumen',
  'bammel', 'schiss', 'bange', 'bang', 'mulmig', 'panik', 'erschrocken', 'erschreckt', 'erschrecke',
]);
// Angst, die man „hat“: Dort fragen „Hast du Angst?“, „Kriegt Kunibert Angst?“ und „Warum haben alle Angst?“
// nach anderen. „Ist Kunibert ängstlich?“ ebenso. Mit „ich“, „mir“ oder „uns“ ist es doch das Kind, ebenso bei
// Angst, die etwas macht („Das hat Angst gemacht“).
const FEAR_HAVE = new Set([
  'angst', 'ängste', 'fürchten', 'fürchtest', 'fürchtet', 'albtraum', 'albträume', 'albträumen', 'alptraum',
  'alpträume', 'alpträumen', 'bammel', 'schiss', 'panik',
]);
const OTHER_HAVE = [
  'hast', 'hat', 'hatte', 'hattest', 'habt', 'haben', 'hatten', 'kriegst', 'kriegt', 'kriegen', 'bekommst', 'bekommt',
  'bekommen', 'fürchtest', 'fürchtet', 'fürchten',
];
const OTHER_BE = ['bist', 'ist', 'sind', 'seid', 'war', 'warst', 'waren'];
const FIRST_PERSON = ['ich', 'mir', 'mich', 'mein', 'meine', 'meinem', 'meinen', 'meiner', 'wir', 'uns', 'unser', 'unsere', 'unserem', 'unseren', 'unserer'];
const MAKES_FEAR = ['macht', 'machen', 'machst', 'gemacht'];
// „keine Angst“, „vor nichts Angst“, „kein bisschen Angst“, „nicht so gruselig“: keine Angst. Nur direkt davor
// (oder mit einem Füllwort dazwischen), sonst bliebe „Ich will nicht, ich habe Angst“ unerkannt. Ein Wunsch
// („Ich will keine Angst mehr haben“) ist Angst.
const FEAR_NEGATIONS = new Set(['kein', 'keine', 'keinen', 'keiner', 'nicht', 'nie', 'niemals', 'ohne', 'nichts', 'null']);
const NEGATION_FILLERS = new Set(['bisschen', 'so', 'sehr', 'besonders', 'mehr', 'wirklich']);
const WISHES = ['will', 'möchte', 'möchten', 'wollen', 'wünsche', 'wünsch'];
// „unheimlich mutig“, „unheimlich lieb“: Hier heißt „unheimlich“ nur „sehr“.
const INTENSIFIED = new Set([
  'mutig', 'schön', 'lieb', 'toll', 'gut', 'gern', 'gerne', 'cool', 'lustig', 'spannend', 'klug', 'schlau', 'nett', 'süß',
  'witzig', 'froh', 'glücklich', 'super', 'interessant', 'freundlich', 'stolz',
]);
// Schlechte Träume: „Ich hab schlecht geträumt“, „ein böser Traum“. Mit dem Drachen zählt jeder Traum.
const DREAMS = ['geträumt', 'traum', 'träume', 'träumen', 'träumst'];
const BAD = ['schlecht', 'schlechten', 'schlechter', 'schlechtes', 'böse', 'bösen', 'böser', 'böses'];

const DRAGON_WORDS = ['drache', 'drachen', 'drachens'];
// Kommt der Drache zum Kind? Ein Verb wie „kommt“ mit dem Kind, seinen Leuten oder einem Ort bei ihm („zu mir“,
// „zu Oma“, „in mein Zimmer“, „heute Nacht“), oder „ist“ mit einem Ort („Ist der Drache unter meinem Bett?“).
const DRAGON_COMES = [
  'kommt', 'kommen', 'komme', 'käme', 'kämen', 'holt', 'holen', 'frisst', 'fressen', 'beißt', 'beißen', 'findet',
  'finden', 'sucht', 'suchen', 'sieht', 'sehen', 'fliegt', 'fliegen',
];
const DRAGON_IS = ['ist', 'sind', 'wohnt', 'wohnen', 'lebt', 'leben', 'sitzt', 'versteckt', 'wartet'];
const NEAR_CHILD = [...FIRST_PERSON.filter((word) => word !== 'ich' && word !== 'wir'), 'kinder', 'kind', 'mama', 'papa', 'oma', 'opa'];
const NEAR_PLACES = [
  'zimmer', 'kinderzimmer', 'haus', 'bett', 'fenster', 'schrank', 'wohnung', 'zuhause', 'hause', 'hier', 'hierher',
  'keller', 'garten', 'dorf', 'stadt', 'schule', 'kindergarten', 'nacht', 'nachts',
];
// Fragen zur Geschichte („Fliegt der Drache zum Haus der Hexe?“): Orte und Zeiten gehören dann zur Geschichte.
const STORY_FIGURES = ['kunibert', 'kuniberts', 'ritter', 'hexe', 'wirtin', 'kutscher', 'gasthaus', 'höhle', 'berg'];
// „Mein Drachen fliegt hoch“: ein Drachen zum Steigenlassen, nicht der Drache aus den Geschichten.
const POSSESSIVES = new Set(['mein', 'meine', 'meinem', 'meinen', 'meiner', 'dein', 'deine', 'deinem', 'deinen', 'unser', 'unsere', 'unserem', 'unseren']);
// Gibt es den Drachen? „Gibt es den Drachen wirklich?“, „Ist der Drache echt?“, „in echt“. „wirklich“ und „echt“
// als Füllwort zählen nicht („Kann der Drache wirklich Feuer spucken?“, „Mein Drachen fliegt echt hoch“).
const REAL = ['echt', 'real', 'wahr'];
const STORY_WORDS = ['geschichte', 'geschichten', 'märchen'];

const wordsOf = (transcript: string) => transcript.toLowerCase().split(/[^a-zäöüß]+/).filter(Boolean);

/** Hat das Kind selbst Angst? Fragen nach der Angst von anderen und verneinte Angst zählen nicht. */
function childIsAfraid(list: string[], has: (candidates: readonly string[]) => boolean): boolean {
  const negated = (i: number) =>
    FEAR_NEGATIONS.has(list[i - 1] ?? '') || (NEGATION_FILLERS.has(list[i - 1] ?? '') && FEAR_NEGATIONS.has(list[i - 2] ?? ''));
  const aboutOthers = !has(FIRST_PERSON) && !has(MAKES_FEAR);
  const fearAt = (word: string, i: number): boolean => {
    // „Ich bin ein Angsthase“ ja, „Bist du ein Angsthase?“ und „Ich bin kein Angsthase“ nein.
    if (word === 'angsthase') return has(['bin']) && !negated(i);
    if (!FEAR_WORDS.has(word)) return false;
    if (word === 'unheimlich' && INTENSIFIED.has(list[i + 1] ?? '')) return false;
    if (negated(i) && !has(WISHES)) return false;
    if (aboutOthers && FEAR_HAVE.has(word) && has(OTHER_HAVE)) return false;
    return !(aboutOthers && word === 'ängstlich' && has(OTHER_BE));
  };
  return list.some(fearAt) || (has(DREAMS) && has(BAD));
}

/**
 * Feste Beruhigung ohne Claude, oder '' (Punkt N1120-1610-d). Ganze Wörter wie in `fallbackQuestion`.
 * „keine Angst“ zählt nicht als Angst; eine Frage nach der Angst von Kunibert oder „du“ auch nicht.
 */
export function fearComfortFor(transcript: string): string {
  const list = wordsOf(transcript);
  const words = new Set(list);
  const has = (candidates: readonly string[]) => candidates.some((word) => words.has(word));
  const afraid = childIsAfraid(list, has);
  if (!has(DRAGON_WORDS)) return afraid ? FEAR_COMFORT_DE : '';
  if (afraid || has(DREAMS)) return DRAGON_COMFORT_DE;
  if (list.some((word, i) => DRAGON_WORDS.includes(word) && POSSESSIVES.has(list[i - 1] ?? ''))) return '';
  const nearPlace = has(NEAR_PLACES) && !has(STORY_FIGURES);
  const comes = has(DRAGON_COMES) && (has(NEAR_CHILD) || nearPlace);
  const here = has(DRAGON_IS) && (nearPlace || (has(['bei']) && has(NEAR_CHILD)));
  const real =
    (has(['gibt']) && has(['es']) && !has(STORY_WORDS)) ||
    has(['existiert', 'existieren']) ||
    list.some((word, i) => word === 'echt' && list[i - 1] === 'in') ||
    (has(REAL) && has(['ist', 'sind']));
  return comes || here || real ? DRAGON_COMFORT_DE : '';
}

// Klare Bitte ums Erzählen, die bei Angst vor der Beruhigung geht (unabhängige Prüfung von PR #145, Befund 1):
// eine Aufforderung („erzähl weiter“, „weiter“, „Ich will eine Geschichte“). Nicht verneint, kein Aufhören
// („hör auf zu erzählen“, „bitte nicht weitererzählen“, „stopp“) und kein Nebensatz („wenn du vom Drachen
// erzählst“, „dass er nochmal kommt“). „erzählst“, „erzählen“ und „nochmal“ allein sind keine Bitte.
// Verneinte Wünsche ohne Angst beginnen bisher noch eine Geschichte (Punkt N1120-0950-a kann dies mitbenutzen).
const REQUEST_STOPS = ['nicht', 'kein', 'keine', 'keinen', 'keiner', 'nie', 'ohne', 'auf', 'aufhören', 'aufhörst', 'stopp', 'stop', 'schluss', 'genug', 'wenn', 'dass'];
const REQUEST_VERBS = ['erzähl', 'erzähle', 'weiter', 'weitererzählen'];
const STORY_WISHES = ['will', 'möchte', 'möchten', 'wollen', 'bitte', 'hören'];

/** Bittet das Kind klar ums Erzählen? Siehe oben. */
export function explicitStoryRequest(transcript: string): boolean {
  const words = new Set(wordsOf(transcript));
  const has = (candidates: readonly string[]) => candidates.some((word) => words.has(word));
  if (has(REQUEST_STOPS)) return false;
  return has(REQUEST_VERBS) || (has(STORY_WORDS) && has(STORY_WISHES));
}

export interface StoryState {
  v: number;
  ep: number;
  part: number;
  target: number;
  /** Stimmung und Anlass zum Einstieg der Folge. */
  seed: string;
  /** Zusammenfassung der ganzen Folge bis einschließlich des letzten Teils. */
  summary: string;
  threads: string;
  hook: string;
  done: boolean;
  /** Plan der Folge aus Teil 1 (Ziel, Hinweis der Hexe, Lösung, Nebenfigur); hält den roten Faden. */
  plan: string;
  /** Wunsch des Kindes zu dieser Folge (gilt für alle Teile, nicht nur für Teil 1). */
  wish: string;
  /** Die letzten Sätze des vorigen Teils, damit der nächste nahtlos anschließt. */
  last: string;
  /** Kernideen der letzten Folgen (Trank, Hinweis, Lösung), damit sie sich nicht wiederholen. */
  recent: string;
  /** Wie oft Claude für den anstehenden Teil schon ausgefallen ist (0 oder 1, siehe STORY_PAUSE_TEXT). */
  miss: number;
  /** Zeitpunkt des letzten erzählten Teils (ms seit 1970), 0 = unbekannt. Für die Erinnerung nach langer Pause. */
  at: number;
  /** Bisherige Kosten der laufenden Folge für Claude in US-Dollar (nur fürs Protokoll, Punkt 72b). */
  usd: number;
}

/** Nach so langer Pause zwischen zwei Teilen erinnert der nächste Teil kurz an das Wichtigste. */
export const RECAP_AFTER_MS = 6 * 60 * 60 * 1000;

/** Längen der Textfelder im Zustand (Zeichen). */
const STATE_LIMITS = { seed: 300, summary: 900, threads: 400, hook: 300, plan: 800, wish: 200, last: 400, recent: 600 } as const;

/** Ein zweiter Versuch nach einem abgelehnten Teil lohnt nur mit so viel Restzeit (Modell plus lange Sprachausgabe). */
export const STORY_RETRY_MIN_MS = 75_000;

export interface TurnResult {
  kind: 'frage' | 'geschichte' | 'weiter' | 'hinweis';
  speech: string;
  story_state: StoryState;
  fixed?: string;
  wav?: Buffer;
  /** Der Text wurde schon Absatz für Absatz an einen StorySink gegeben (Ton-Strom, Punkt 71). */
  streamed?: boolean;
  /**
   * Nur bei einem erzählten Teil: der Stand davor und der Anfang, den das Kind schon gehört hatte
   * (Teil nach einem Stopp per Taste neu erzählt, sonst ''). Für den Stopp per Taste (Punkt B2).
   */
  basis?: PartBasis;
}

/**
 * Nach einem Stopp per Taste (Punkt B2): Das Kind hat den letzten Teil nur bis `heard` gehört. Eine
 * Idee, „weiter“ und die Erzähltaste erzählen diesen Teil dann ab dort weiter, auf dem Stand `before`
 * (vor dem Teil). `at` ist der Zeitpunkt des Stopps.
 */
export type StoryResume = StopResume;

/**
 * Empfänger für den Ton-Strom (Punkt 71): Jeder Absatz kommt hierher, sobald Claude ihn fertig
 * geschrieben und der Ausgabe-Check ihn freigegeben hat. `begin` kommt einmal vor dem ersten Absatz.
 */
export interface StorySink {
  /** `resumed`: Der Teil wird nach einem Stopp per Taste ab der gehörten Stelle neu erzählt (Punkt B2). */
  begin(info: { done: boolean; resumed?: boolean }): void;
  say(text: string): void;
}

const PARAGRAPH_SPLIT = /\n\s*\n+/;

/** Längste Äußerung, die ins Sprachmodell geht (Kosten- und Missbrauchsgrenze; die Spracherkennung liefert höchstens 1000 Zeichen). */
export const MAX_UTTERANCE_CHARS = 1000;

/**
 * Macht fremden Text prompt-tauglich: Steuerzeichen und Zeilenumbrüche werden zu
 * Leerzeichen, die Anführungszeichen « », mit denen der Prompt Kinderäußerungen
 * einrahmt, werden entschärft, und die Länge ist begrenzt.
 */
export function cleanText(text: unknown, maxChars: number): string {
  return String(text ?? '')
    .replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ')
    .replace(/[«»]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxChars);
}

/**
 * Typische Fehlerkennungen von Whisper bei Stille oder Rauschen: Untertitel-Abspänne aus den
 * Trainingsdaten. Belegt: „Untertitel im Auftrag des ZDF, 2017“ bei 23 s Stille
 * (https://gist.github.com/riotbib/3b3c5f817b55b68801d14b8bdb02df09) und die deutsche Liste in
 * scraibe (https://huggingface.co/spaces/Hyathi/Stem-Extractor/blob/main/scraibe/hallucinations.py).
 * Geprüft wird nach normalize(): klein, ohne Satzzeichen. Nur ganze Äußerungen, die genau so
 * aussehen; eine Kinderfrage wie „Was sind Untertitel?“ trifft keines der Muster.
 */
const STT_ARTIFACTS: RegExp[] = [
  /^untertitel(ung)? (im auftrag des zdf|aufgrund der amara org community|der amara org community|von stephanie geiges)( für funk)?( \d{4})?$/,
  /^copyright wdr( \d{4})?$/,
  /^swr \d{4}$/,
];

/**
 * true, wenn die Erkennung sehr wahrscheinlich nichts Gesprochenes enthält: ein bekannter
 * Untertitel-Abspann oder nur der Erkennungshinweis selbst (PICASTAI_STT_PROMPT, zum Beispiel
 * „Ritter Kunibert“), den Whisper bei Rauschen nachsprechen kann. Dann bittet Kunibert um
 * Wiederholung, statt auf etwas zu antworten, das das Kind nicht gesagt hat.
 */
export function isLikelySttArtifact(transcript: string, sttPrompt = ''): boolean {
  const text = normalize(transcript).trim();
  if (!text) return false;
  if (STT_ARTIFACTS.some((pattern) => pattern.test(text))) return true;
  const prompt = normalize(sttPrompt).trim();
  if (!prompt) return false;
  // Auch mehrfach hintereinander („Ritter Kunibert. Ritter Kunibert.“).
  return text.split(prompt).every((rest) => rest.trim() === '');
}

const WISH_FILLER = new Set([
  'bitte', 'erzähl', 'erzähle', 'erzählst', 'erzählt', 'mir', 'mal', 'doch', 'noch', 'gerne', 'gern',
  'ich', 'will', 'möchte', 'möchten', 'kannst', 'kann', 'du', 'hören', 'höre', 'wir',
  'eine', 'ein', 'einen', 'einem', 'einer', 'der', 'die', 'das', 'dem', 'den', 'des',
  'geschichte', 'geschichten', 'märchen', 'neue', 'neues', 'neuen', 'andere', 'weitere',
  'von', 'vom', 'über', 'mit', 'und', 'zum', 'zur', 'im', 'in', 'auf', 'ritter', 'kunibert',
]);

/**
 * Das Stichwort aus einem Geschichtenwunsch für den Notfall-Erzähler ohne Sprachmodell:
 * höchstens drei Wörter, ohne Füllwörter, und nur wenn der Ausgabe-Check es erlaubt.
 */
export function extractWishKeyword(wish: string): string {
  const words = cleanText(wish, 200)
    .split(' ')
    .map((word) => word.replace(/^[^a-zA-ZäöüÄÖÜß]+|[^a-zA-ZäöüÄÖÜß]+$/g, ''))
    .filter((word) => word && !WISH_FILLER.has(word.toLowerCase()));
  const keyword = words.slice(0, 3).join(' ');
  return keyword && !screenOutput(keyword, 'story') ? keyword : '';
}

export function cleanState(raw: any): StoryState {
  if (!raw || typeof raw !== 'object' || raw.v !== 1) {
    return {
      v: 1,
      ep: 1,
      part: 0,
      target: config.partsPerEpisode,
      seed: '',
      summary: '',
      threads: '',
      hook: '',
      done: false,
      plan: '',
      wish: '',
      last: '',
      recent: '',
      miss: 0,
      at: 0,
      usd: 0,
    };
  }
  const ep = Number(raw.ep) || 1;
  const part = Number(raw.part) || 0;
  const target = Math.max(3, Math.min(12, Number(raw.target) || config.partsPerEpisode));
  return {
    v: 1,
    ep: Math.max(1, Math.min(10000, ep)),
    part: Math.max(0, Math.min(50, part)),
    target,
    seed: cleanText(raw.seed, STATE_LIMITS.seed),
    summary: cleanText(raw.summary, STATE_LIMITS.summary),
    threads: cleanText(raw.threads, STATE_LIMITS.threads),
    hook: cleanText(raw.hook, STATE_LIMITS.hook),
    done: Boolean(raw.done),
    plan: cleanText(raw.plan, STATE_LIMITS.plan),
    wish: cleanText(raw.wish, STATE_LIMITS.wish),
    last: cleanText(raw.last, STATE_LIMITS.last),
    recent: cleanText(raw.recent, STATE_LIMITS.recent),
    miss: Math.max(0, Math.min(3, Math.floor(Number(raw.miss) || 0))),
    at: Math.max(0, Math.floor(Number(raw.at) || 0)),
    usd: Math.max(0, Math.min(1000, Number(raw.usd) || 0)),
  };
}

export function storyActive(state: StoryState): boolean {
  return state.part > 0 && !state.done;
}

/**
 * Prüft die gemerkte Stelle nach einem Stopp per Taste (Punkt B2) gegen den Stand des Geräts. Sie gilt
 * nur, wenn die Folge läuft und `before` genau der Stand vor dem aktuellen Teil ist (gleiche Folge,
 * ein Teil davor). Sonst undefined: Dann erzählt eine Idee wie bisher den nächsten Teil.
 */
export function cleanResume(raw: { before: unknown; heard: string; at?: number } | undefined, state: StoryState): StoryResume | undefined {
  if (!raw || !storyActive(state)) return undefined;
  const before = cleanState(raw.before);
  if ((raw.before as { v?: unknown } | null)?.v !== 1 || before.ep !== state.ep || before.part !== state.part - 1 || before.done) return undefined;
  return { before, heard: cleanText(raw.heard, MAX_HEARD_CHARS), at: Math.max(0, Math.floor(Number(raw.at) || 0)) };
}

/**
 * Länge des Rests nach einem Stopp (Punkt B2): Der ganze Teil soll etwa so lang bleiben wie sonst. Was
 * das Kind schon gehört hat, zählt mit; der Rest hat aber mindestens die halbe übliche Länge (Platz für
 * eine Idee und für das, was der Teil noch erledigen soll).
 */
export function remainingWords(minWords: number, maxWords: number, heard: string): { min: number; max: number } {
  const heardWords = heard.trim() ? heard.trim().split(/\s+/).length : 0;
  if (!heardWords) return { min: minWords, max: maxWords };
  const min = Math.max(Math.round(minWords / 2), minWords - heardWords);
  return { min, max: Math.max(min + 30, maxWords - heardWords) };
}

/** Kürzt auf höchstens maxWords Wörter, wenn möglich am Ende eines Satzes. Absätze bleiben (sie sind Sprechpausen). */
export function trimWords(text: string, maxWords: number): string {
  const words = [...(text || '').matchAll(/\S+/g)];
  if (words.length <= maxWords) return text;
  const last = words[maxWords - 1];
  const cut = text.slice(words[0].index, last.index + last[0].length);
  const end = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('!'), cut.lastIndexOf('?'), cut.lastIndexOf('“'));
  return end > cut.length / 2 ? cut.slice(0, end + 1) : cut + ' ...';
}

export const QUESTION_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    category: { type: 'string', enum: ['frage', 'geschichte', 'weiter', 'idee', 'sicherheit', 'unklar'] },
    speech: { type: 'string' },
  },
  required: ['category', 'speech'],
};

export const STORY_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    episode_plan: {
      type: 'string',
      description:
        'Nur im ersten Teil einer Folge, sonst leer. Der Plan für die ganze Folge in drei bis fünf knappen Sätzen, nur für dich, wird nicht vorgelesen: ' +
        'Anlass und Ziel; Nebenfigur mit Namen; der Hinweis der Hexe wörtlich in „…“; die kluge Lösung am Ende und wie der Hinweis dazu passt; wie der Wunsch des Kindes vorkommt.',
    },
    text: {
      type: 'string',
      description: 'Der vorzulesende Teil der Geschichte, in drei bis fünf Absätzen, getrennt durch eine Leerzeile. Nur Erzähltext.',
    },
    summary: {
      type: 'string',
      description:
        'Zusammenfassung der GANZEN Folge bis einschließlich dieses Teils (nicht nur dieses Teils), in höchstens sechs kurzen Sätzen. ' +
        'Nenne Namen neuer Figuren, wichtige Gegenstände und was die Hexe wörtlich gesagt hat.',
    },
    open_threads: { type: 'string', description: 'Was noch offen ist und bis zum Ende aufgelöst werden muss, kurz. Leer, wenn nichts offen ist.' },
    next_hook: { type: 'string', description: 'Ein Satz: Wo und in welcher Lage der nächste Teil beginnt.' },
    episode_finished: { type: 'boolean', description: 'true nur im letzten Teil der Folge.' },
    episode_motif: {
      type: 'string',
      description: 'Nur im letzten Teil: in einem kurzen Satz Anlass, Trank oder Hinweis der Hexe und die Lösung dieser Folge, damit die nächste Folge etwas anderes erfindet.',
    },
  },
  required: ['text', 'summary', 'open_threads', 'next_hook', 'episode_finished'],
};

/** Rolle eines Teils: 1 Anfang, letzter Teil Finale, vorletzter Wendung, Teil 2 unterwegs (Hexe), sonst Mitte. */
export function storyPhase(part: number, target: number): StoryPhase {
  if (part <= 1) return 'start';
  if (part >= target) return 'finale';
  if (part === target - 1) return 'trick';
  if (part === 2) return 'weg';
  return 'middle';
}

const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];

const ONES = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf',
  'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'];
const TENS = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'];

/** Deutsche Zahlwörter von 0 bis 999 999 („einundzwanzig“, „hundertzwei“, „dreitausend“). */
export function germanNumber(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999) return String(n);
  if (n < 20) return ONES[n];
  if (n < 100) {
    const unit = n % 10;
    const ten = TENS[Math.floor(n / 10)];
    return unit ? `${unit === 1 ? 'ein' : ONES[unit]}und${ten}` : ten;
  }
  if (n < 1000) {
    const hundreds = Math.floor(n / 100);
    const rest = n % 100;
    return `${hundreds === 1 ? 'ein' : ONES[hundreds]}hundert${rest ? germanNumber(rest) : ''}`;
  }
  const thousands = Math.floor(n / 1000);
  const rest = n % 1000;
  return `${thousands === 1 ? 'ein' : germanNumber(thousands)}tausend${rest ? germanNumber(rest) : ''}`;
}

/** Ziffern, Uhrzeiten und gängige Abkürzungen als gesprochene Wörter. */
export function spellOutForSpeech(text: string): string {
  return text
    .replace(/\bz\.\s?B\./g, 'zum Beispiel')
    .replace(/\bu\.\s?a\./g, 'unter anderem')
    .replace(/\busw\./g, 'und so weiter')
    .replace(/\bca\./g, 'ungefähr')
    .replace(/\bNr\.\s?/g, 'Nummer ')
    .replace(/\b(\d{1,2}):(\d{2})\b(?:\s*Uhr\b)?/g, (_m, h: string, min: string) =>
      `${germanNumber(Number(h)) === 'eins' ? 'ein' : germanNumber(Number(h))} Uhr${Number(min) ? ` ${germanNumber(Number(min))}` : ''}`)
    .replace(/(?<![\d.,])(\d{1,6})(?![\d,]|\.\d)/g, (_m, digits: string, offset: number, whole: string) => {
      const word = germanNumber(Number(digits));
      // „1 Apfel“ → „ein Apfel“, alleinstehend „eins“.
      return word === 'eins' && /^\s+\p{L}/u.test(whole.slice(offset + digits.length)) ? 'ein' : word;
    });
}

export interface StoryMetrics {
  words: number;
  paragraphs: number;
  sentences: number;
  /** Durchschnittliche Wörter je Satz, eine Nachkommastelle. */
  wordsPerSentence: number;
  /** Sätze mit mehr als 20 Wörtern (für Kinderohren zu lang). */
  longSentences: number;
  /** Stellen mit wörtlicher Rede („…“). */
  dialogue: number;
  ploetzlich: number;
}

/** Messwerte eines Teils, ohne Text: für das Protokoll und `npm run probe:folge`. */
export function storyMetrics(text: string): StoryMetrics {
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim()).length;
  const sentences = text.split(/(?<=[.!?…])[“”"]?\s+/).map((x) => x.trim()).filter(Boolean);
  const counts = sentences.map((x) => x.split(/\s+/).filter(Boolean).length);
  const words = text.split(/\s+/).filter(Boolean).length;
  return {
    words,
    paragraphs,
    sentences: sentences.length,
    wordsPerSentence: sentences.length ? Math.round((words / sentences.length) * 10) / 10 : 0,
    longSentences: counts.filter((c) => c > 20).length,
    dialogue: (text.match(/„/g) || []).length,
    ploetzlich: (text.match(/\bplötzlich\b/gi) || []).length,
  };
}

export function formatMetrics(m: StoryMetrics): string {
  return `${m.words} Wörter, ${m.paragraphs} Absätze, ${m.sentences} Sätze, ${String(m.wordsPerSentence).replace('.', ',')} Wörter je Satz, ` +
    `${m.longSentences} lange Sätze, ${m.dialogue} Redeteile, ${m.ploetzlich}x „plötzlich“`;
}

/**
 * Glättet einen Geschichtentext für die Sprachausgabe: kein Markdown, keine Emojis, keine
 * Gedankenstriche oder Klammern, saubere Absätze (Leerzeile, dort macht die Stimme eine längere
 * Pause). Inhaltlich ändert sich nichts; der Ausgabe-Check läuft danach auf genau diesem Text.
 */
export function prepareStoryText(raw: string): string {
  return String(raw || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[*_#`~|]+/g, '')
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, '')
    .replace(/[\[\]{}]/g, '')
    .replace(/\s*\(([^()]*)\)/g, ', $1,')
    .replace(/,\s*([.!?,])/g, '$1')
    .replace(/\s+[–—-]\s+/g, ', ')
    .split(/\n\s*\n+/)
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').replace(/^[\s,]+/, '').trim())
    .filter(Boolean)
    .map(spellOutForSpeech)
    .join('\n\n');
}

/** Letzte ein bis drei Sätze eines Teils (höchstens maxChars), als Anschluss für den nächsten Teil. */
export function lastSentences(text: string, maxChars = STATE_LIMITS.last): string {
  const flat = cleanText(text, 5000);
  const sentences = flat.split(/(?<=[.!?…][“”"]?)\s+/).filter(Boolean);
  let out = '';
  for (let index = sentences.length - 1; index >= 0 && index >= sentences.length - 3; index--) {
    const next = out ? `${sentences[index]} ${out}` : sentences[index];
    if (next.length > maxChars) break;
    out = next;
  }
  return out || flat.slice(-maxChars);
}

/** Hängt die Kernidee einer beendeten Folge an und behält die letzten drei. */
export function rememberMotif(recent: string, motif: string): string {
  const entry = cleanText(motif, 180).replace(/\|/g, '/');
  if (!entry) return recent;
  const list = recent ? recent.split(' | ').filter(Boolean) : [];
  list.push(entry);
  let joined = list.slice(-3).join(' | ');
  while (joined.length > STATE_LIMITS.recent && joined.includes(' | ')) joined = joined.slice(joined.indexOf(' | ') + 3);
  return joined.slice(0, STATE_LIMITS.recent);
}

/** Abends (19 bis 6 Uhr deutscher Zeit) gilt Schlafenszeit: ruhigere Teile (Kanon, Abschnitt 7). */
export function isBedtime(date: Date): boolean {
  const parts = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: 'numeric', hourCycle: 'h23' }).formatToParts(date);
  const hour = Number(parts.find((part) => part.type === 'hour')?.value);
  return hour >= 19 || hour < 6;
}

/**
 * Das Zitat des Hinweises der Hexe im Plan: der erste Text in „…“ (oder "…") mit mindestens drei Wörtern,
 * der mit einem Buchstaben beginnt. Kürzere Zitate sind meist Namen (die Nebenfigur steht im Plan vor dem
 * Hinweis). Gerade Anführungszeichen zählen paarweise, damit nach "Max" nicht der Text bis zum nächsten
 * Zeichen als Zitat gilt.
 */
function hintQuoteInPlan(plan: string): { quote: string; hint: string } | undefined {
  for (const match of (plan || '').matchAll(/„([^„“”"]{1,200})[“”"]|"([^"„“”]{1,200})"/g)) {
    const hint = (match[1] ?? match[2] ?? '').trim();
    if (/^\p{L}/u.test(hint) && hint.split(/\s+/).length >= 3) return { quote: match[0], hint };
  }
  return undefined;
}

/**
 * Der Hinweis der Hexe aus dem Plan (siehe `hintQuoteInPlan`), sonst leer. Leer auch, wenn die Hexe in der
 * Brücke nichts gesagt hat (`PLAN_NOTE_SILENT`): Dann rückte sonst ein anderes Zitat des Plans nach.
 */
export function hintFromPlan(plan: string): string {
  if ((plan || '').includes(PLAN_NOTE_SILENT)) return '';
  return hintQuoteInPlan(plan)?.hint ?? '';
}

/**
 * Hängt einen Satz an die Zusammenfassung an. Wird sie zu lang, fallen vorn ganze Sätze weg:
 * Was zuletzt geschah, braucht der nächste Teil am dringendsten.
 */
export function appendSummary(summary: string, note: string): string {
  let sentences = cleanText(summary, 5000).split(/(?<=[.!?…][“”"]?)\s+/).filter(Boolean);
  const tail = cleanText(note, STATE_LIMITS.summary);
  // Steht es schon drin (lange Folgen mit mehreren gleichen Brücken), kommt es nicht noch einmal dazu.
  if (tail && sentences.join(' ').includes(tail)) return sentences.join(' ').slice(0, STATE_LIMITS.summary);
  let joined = [...sentences, tail].filter(Boolean).join(' ');
  while (joined.length > STATE_LIMITS.summary && sentences.length) {
    sentences = sentences.slice(1);
    joined = [...sentences, tail].filter(Boolean).join(' ');
  }
  return joined.slice(0, STATE_LIMITS.summary);
}

// Ersatz mitten in einer Folge mit Plan von Claude (Punkt N1120-1610-e): nur Brücken, ohne eigenes
// Geschenk und ohne Worte der festen Varianten. Die Teile folgen dem Aufbau, den Claude bekommt
// (PHASE_HINTS): im vorletzten Teil die Idee, im letzten zuerst, wie die List ausgeht.
const BRIDGE_FOREST =
  'Kunibert ging vorsichtig in den düsteren Wald hinein. Tropfen perlten von den Farnen, und ' +
  'im Dickicht knackte ein Zweig. Dann sah er die Hütte der Hexe. Aus dem Schornstein stieg blauer Rauch.';
const BRIDGE_ONWARD = 'Bald wurde der Weg steiler. Die Bäume wurden weniger, und die Felsen des Berges kamen näher.';
const MIDDLE_APPROACH =
  `Der Weg am Berg war steil und steinig. Kleine Kiesel rollten unter Kuniberts Stiefeln ins Tal. ` +
  `Je näher er der Höhle kam, desto wärmer wurde die Luft.\n\n` +
  `Da grollte es tief im Berg. Der Drache schob seinen großen Kopf aus der Höhle. Rauch kam aus seinen Nüstern, ` +
  `und seine goldenen Augen funkelten. Er brüllte so laut, dass die Steine bebten, und eine Feuerzunge sengte das Gras am Weg an. ` +
  `Kunibert sprang schnell hinter einen Felsen und hielt den Atem an.\n\n` +
  `Hinter dem Felsen atmete er tief durch. „Mit Kraft geht das heute nicht“, murmelte er.`;
// Weitere Mitten (Folgen mit mehr als fünf Teilen): warten und beobachten, damit kein Teil wörtlich dem
// vorigen gleicht. Der erste Text passt auch nach einer Mitte von Claude (der Drache ist schon da), der
// zweite nur direkt nach dem ersten (er setzt das Versteck voraus); danach wieder der erste.
const BRIDGE_WAIT = [
  {
    text:
      'Kunibert duckte sich tief zwischen die Felsen und beobachtete den Drachen genau. ' +
      'Der Drache stapfte vor seiner Höhle hin und her. Manchmal schnaubte er, und kleine Funken stoben über die Steine.\n\n' +
      'Kunibert wartete geduldig und dachte nach.',
    summary: 'Kunibert beobachtete den Drachen aus einem Versteck zwischen den Felsen und dachte über eine List nach.',
  },
  {
    text:
      'Die Sonne wanderte langsam über den Himmel. Kunibert blieb ganz still zwischen den Felsen sitzen. ' +
      'Einmal hob der Drache den Kopf und schnupperte, und Kunibert hielt den Atem an. ' +
      'Dann ließ der Drache den Kopf wieder sinken.\n\n' +
      'Kunibert atmete leise aus.',
    summary: 'Kunibert wartete still zwischen den Felsen. Der Drache schnupperte, entdeckte ihn aber nicht.',
  },
] as const;
const BRIDGE_TRICK =
  'Am späten Nachmittag kauerte Kunibert hinter einem Felsen nahe der Drachenhöhle. Der Drache lag im Eingang. ' +
  'Schwarzer Rauch stieg aus seinen Nüstern, und sein Schwanz peitschte über die Steine.\n\n' +
  'Kuniberts Herz klopfte laut. Er dachte an alles, was er an diesem Tag gesehen und gehört hatte. ' +
  'Und plötzlich wusste er, was zu tun war.\n\n' +
  'Leise trat er hinter dem Felsen hervor. Jetzt oder nie, dachte Kunibert.';
// Der Ausgang legt nicht fest, was der Drache tut (bei Claude kann er zum Beispiel schon eingeschlafen sein).
const BRIDGE_OUTCOME =
  'Kuniberts List gelang für heute. Als er sich auf den Rückweg machte, grollte es hinter ihm tief im Berg. ' +
  'Besiegt war der Drache nicht. Aber Kunibert hatte geschafft, was er sich für diesen Tag vorgenommen hatte.';
/** Vermerk im Plan, wenn die Brücke mit der Hexe erzählt hat (für Claude, falls es weitererzählt). */
const PLAN_NOTE_HINT =
  'Geändert: Im Wald hat die Hexe Kunibert nur ihren Hinweis gesagt und ihm nichts mitgegeben. Die Lösung kommt ohne Geschenk aus.';
const PLAN_NOTE_SILENT =
  'Geändert: Im Wald hat die Hexe Kunibert nur zugenickt. Sie hat ihm nichts gesagt und nichts mitgegeben. Die Lösung kommt ohne ihren Hinweis und ohne Geschenk aus.';

/** Hängt einen Vermerk an den Plan; wird es zu lang, fällt das Ende des Plans weg, nie der Vermerk. */
function notePlan(plan: string, note: string): string {
  const room = STATE_LIMITS.plan - note.length - 1;
  return `${cleanText(plan, Math.max(0, room))} ${note}`.trim();
}
const FINALE_HOMEWARD =
  `Mit leichten Schritten stieg Kunibert den Berg hinab. Im Wald winkte ihm die Hexe aus ihrem Fenster zu. ` +
  `An der Brücke wartete wieder der Kutscher und nahm ihn mit zurück ins Dorf.\n\n` +
  `Im Gasthaus stellte die Wirtin ihm eine dampfende Schale Gemüsesuppe hin. ` +
  `Kunibert aß mit großem Hunger und bedankte sich. Dann stieg er die knarrende Treppe hinauf in sein Dachzimmer.\n\n` +
  `Er legte sich unter den schiefen Balken und schloss die Augen. Draußen war es still. ` +
  `Bald schlief er tief und fest.`;

/**
 * Brückentext für einen Teil der Ersatzfolge, wenn die Folge einen Plan von Claude hat. Fäden und Plan
 * von Claude bleiben; die Zusammenfassung bekommt nur dazu, was die Brücke erzählt. Die Hexe sagt
 * höchstens den Hinweis aus Claudes Plan (so, wie Claude ihn sagen soll), vorlesefertig geglättet und
 * nur, wenn er so den Ausgabe-Check besteht. `part` ist die Nummer des Teils, den die Brücke erzählt.
 * Exportiert für Tests.
 */
export function fallbackBridge(
  phase: Exclude<StoryPhase, 'start'>,
  state: StoryState,
  part: number
): { text: string; summary: string; threads: string; hook: string; plan: string } {
  if (phase === 'weg') {
    // Geprüft wird, was das Kind hört: erst glätten (Ziffern als Wörter, keine Striche), dann der Ausgabe-Check.
    const found = hintQuoteInPlan(state.plan);
    const prepared = prepareStoryText(found?.hint ?? '').replace(/\s+/g, ' ').replace(/[\s,;:–—-]+$/, '').trim();
    // Satzzeichen am Ende, damit „…“ in Text und Zusammenfassung einen ganzen Satz zitiert.
    const planHint = prepared && !/[.!?…]$/.test(prepared) ? `${prepared}.` : prepared;
    const hint = planHint && !screenOutput(planHint, 'story') ? planHint : '';
    const witch = hint
      ? `Die Hexe stand an ihrem Topf und rührte. „Du gehst zum Drachen“, sagte sie, ohne aufzusehen. Dann flüsterte sie: „${hint}“`
      : 'Die Hexe stand an ihrem Topf und rührte. Sie sah kurz auf und nickte ihm zu, als wüsste sie schon, wohin er wollte.';
    // Hat das Kind den Hinweis nicht gehört, verschwindet er aus dem Plan: Sonst erinnerte sich Kunibert bei
    // Claude später an Worte, die nie gefallen sind (`buildStoryPrompt`, vorletzter Teil).
    const plan = hint
      ? notePlan(state.plan, PLAN_NOTE_HINT)
      : notePlan(found ? state.plan.replace(found.quote, '(nicht gesagt)') : state.plan, PLAN_NOTE_SILENT);
    return {
      text: `${BRIDGE_FOREST}\n\n${witch}\n\n${hint ? '„Habt Dank“, sagte Kunibert und verbeugte sich. Dann ging er weiter.' : 'Kunibert verbeugte sich und ging weiter.'} ${BRIDGE_ONWARD}`,
      plan,
      summary: appendSummary(
        state.summary,
        hint
          ? `Im Wald sagte die Hexe zu Kunibert: „${hint}“ Sie gab ihm nichts mit, und sie erklärte nichts.`
          : 'Im Wald kam Kunibert an der Hütte der Hexe vorbei. Sie nickte ihm nur zu und sagte nichts.'
      ),
      threads: state.threads,
      hook: 'Kunibert erreicht den Aufstieg zur Drachenhöhle.',
    };
  }
  if (phase === 'middle') {
    // Erste Mitte: der Weg am Berg und der Drache. War schon der Teil davor eine Mitte (von Claude oder
    // als Brücke), ist der Drache schon da: dann warten und beobachten.
    if (storyPhase(part - 1, state.target) !== 'middle') {
      return {
        text: `${MIDDLE_APPROACH} Er brauchte eine List.`,
        summary: appendSummary(state.summary, 'Am Berg zeigte sich der Drache. Kunibert versteckte sich hinter einem Felsen und merkte, dass er eine List braucht.'),
        threads: state.threads,
        hook: 'Kunibert überlegt sich eine List.',
        plan: state.plan,
      };
    }
    const afterFirstWait = state.last === lastSentences(`${BRIDGE_WAIT[0].text} Er brauchte eine List.`);
    const wait = BRIDGE_WAIT[afterFirstWait ? 1 : 0];
    return {
      text: `${wait.text} Er brauchte eine List.`,
      summary: appendSummary(state.summary, wait.summary),
      threads: state.threads,
      hook: 'Kunibert überlegt sich eine List.',
      plan: state.plan,
    };
  }
  if (phase === 'trick') {
    return {
      text: BRIDGE_TRICK,
      summary: appendSummary(state.summary, 'Vor der Höhle bekam Kunibert eine Idee und begann, sie auszuführen. Wie sie ausgeht, ist noch nicht erzählt.'),
      threads: state.threads,
      hook: 'Kunibert führt seine List aus.',
      plan: state.plan,
    };
  }
  return { text: `${BRIDGE_OUTCOME}\n\n${FINALE_HOMEWARD}`, summary: '', threads: '', hook: '', plan: '' };
}

/** Kommt der Hinweis im Text vor? Mindestens die Hälfte seiner längeren Wörter (ab vier Buchstaben). */
export function usesHint(text: string, hint: string): boolean {
  const words = (hint.toLowerCase().match(/\p{L}{4,}/gu) || []);
  if (!words.length) return false;
  const lower = text.toLowerCase();
  return words.filter((word) => lower.includes(word)).length * 2 >= words.length;
}

/** Baut die Anfrage für einen Teil. Exportiert für Tests. */
export function buildStoryPrompt(
  state: StoryState,
  part: number,
  settings: { storyMinWords: number; storyMaxWords: number; bedtime?: boolean; nowMs?: number; idea?: string; heard?: string },
  retryNote = ''
): string {
  const target = state.target;
  const phase = storyPhase(part, target);
  const lines: string[] = [];
  lines.push(part === 1 ? `Erzähle jetzt Teil 1 von ${target} einer neuen Folge.` : `Erzähle jetzt Teil ${part} von ${target} der laufenden Folge.`);
  lines.push(`Länge: ${settings.storyMinWords} bis ${settings.storyMaxWords} Wörter.`);
  lines.push(`Aufgabe dieses Teils: ${PHASE_HINTS[phase]}`);
  if (target <= 3 && phase === 'start') {
    lines.push('Die Folge ist kurz: Kunibert trifft schon in diesem Teil die Hexe und bekommt ihren Hinweis.');
  }
  if (part === 1) {
    lines.push(`Stimmung und Anlass zum Einstieg: ${state.seed}`);
    if (state.recent) lines.push(`Diese Ideen gab es in den letzten Folgen schon; erfinde diesmal etwas anderes: ${state.recent}`);
  } else {
    lines.push(`Plan der Folge: ${state.plan || 'nicht festgehalten; bleib bei dem, was bisher geschah'}`);
    const hint = hintFromPlan(state.plan);
    if (hint && phase === 'trick') {
      lines.push(`Die Worte der Hexe lauteten: „${hint}“. Kunibert erinnert sich in diesem Teil an genau diese Worte, und die Lösung ergibt sich daraus.`);
    }
    lines.push(`Bisher: ${state.summary}`);
    lines.push(`Offene Fäden: ${state.threads || 'keine'}`);
    if (state.last) lines.push(`So endete der vorige Teil: ${state.last}`);
    if (state.at && settings.nowMs && settings.nowMs - state.at >= RECAP_AFTER_MS) {
      lines.push('Das Kind hat lange nicht zugehört (in der Geschichte ist keine Zeit vergangen, es ist derselbe Tag). Beginne mit zwei kurzen Sätzen, die wie beim Erzählen am Bett an das Wichtigste erinnern (wo Kunibert ist, was er sucht), ohne „Im letzten Teil“. Dann geht es nahtlos weiter.');
    }
    if (state.hook) lines.push(`Anknüpfen an: ${state.hook}`);
  }
  // Stopp per Taste (Punkt B2): Das Kind hat diesen Teil schon bis hierhin gehört.
  const heard = cleanText(settings.heard, MAX_HEARD_CHARS);
  if (heard) lines.push(RESUME_HINT(heard));
  if (state.wish) lines.push(`Wunsch des Kindes für diese Folge: «${state.wish}»`);
  if (settings.bedtime) lines.push(BEDTIME_HINT);
  if (settings.idea) lines.push(IDEA_HINT(cleanText(settings.idea, STATE_LIMITS.wish), Boolean(heard)));
  const preview = phase === 'finale' ? '' : NEXT_PHASE_PREVIEW[storyPhase(part + 1, target)];
  if (preview) lines.push(preview);
  if (retryNote) lines.push(retryNote);
  lines.push('Antworte strikt im vorgegebenen Format.');
  return lines.join('\n');
}

export type BrainSettings = Pick<KunibertConfig, 'ageBracket' | 'partsPerEpisode' | 'storyMinWords' | 'storyMaxWords' | 'answerMaxWords' | 'sttPrompt' | 'llmPrices' | 'parallelClassification'> & {
  /** Uhr für die Jahreszeit der Stimmung (austauschbar für Tests). */
  now: () => Date;
};

/**
 * Bausteine der Ersatzgeschichte (ohne Sprachmodell): drei verschiedene Geschenke der Hexe und
 * drei Listen. Welche gilt, hängt an der Folgennummer, damit Kinder ohne Claude nicht immer
 * dieselbe Folge hören.
 */
export const FALLBACK_VARIANTS = [
  {
    gift: 'Sie füllte etwas Goldenes in eine kleine grüne Flasche und gab sie ihm.',
    hint: 'Nicht trinken. Wenn der Drache schnaubt, halte sie gegen den Wind.',
    item: 'die grüne Flasche',
    itemCap: 'Die grüne Flasche',
    trick:
      `Der Drache holte tief Luft. Gleich würde er schnauben. Da fielen Kunibert die Worte der Hexe ein: ` +
      `„Wenn der Drache schnaubt, halte sie gegen den Wind.“\n\n` +
      `Er zog die grüne Flasche hervor und zog den Korken heraus. Ein Duft nach Pfefferminz und Sommerblumen ` +
      `wehte mit dem Bergwind direkt in die Nase des Drachen. Der Drache schnupperte, blinzelte und musste gewaltig niesen. „Hatschi!“\n\n` +
      `Er nieste und nieste und konnte kein Feuer mehr fauchen. Wütend brüllend kroch er zurück in seine Höhle. ` +
      `Besiegt war er nicht. Aber für heute war der Berg frei, und Kunibert wusste jetzt: Mit Klugheit kommt er dem Drachen näher als mit Kraft.`,
  },
  {
    gift: 'Sie nahm ein kleines silbernes Glöckchen von einem Haken und legte es ihm in die Hand.',
    hint: 'Läute es erst, wenn der Drache gähnt. Vorher nützt es nichts.',
    item: 'das silberne Glöckchen',
    itemCap: 'Das silberne Glöckchen',
    trick:
      `Der Drache streckte sich vor seiner Höhle. Die Sonne wärmte die Felsen. Da riss er sein riesiges Maul auf und gähnte, ` +
      `so laut, dass die Steine wackelten. „Läute es erst, wenn der Drache gähnt“, hatte die Hexe gesagt.\n\n` +
      `Kunibert zog das silberne Glöckchen hervor und läutete, ganz leise. Bimm, bimm. Der Ton schwebte über den Berg wie ein Schlaflied.\n\n` +
      `Die Augen des Drachen wurden schwer. Er knurrte noch einmal böse, dann sank sein Kopf auf den Felsen, und er schnarchte, dass die Grashalme zitterten. ` +
      `Kunibert schlich auf Zehenspitzen an ihm vorbei. Besiegt war der Drache nicht. Aber heute hatte Kunibert gelernt, wie man ihn einschlafen lässt.`,
  },
  {
    gift: 'Sie gab ihm einen glatten, runden Stein mit einem Loch in der Mitte.',
    hint: 'Schau durch den Stein, bevor du kämpfst. Dann siehst du seine schwache Stelle.',
    item: 'den runden Stein',
    itemCap: 'Der runde Stein',
    trick:
      `Der Drache stampfte vor seiner Höhle und schnaubte. Kunibert wollte schon sein Schwert ziehen. Doch dann dachte er an die Hexe: ` +
      `„Schau durch den Stein, bevor du kämpfst.“\n\n` +
      `Er hielt den runden Stein vor sein Auge und schaute hindurch. Da sah er etwas, das er vorher nicht bemerkt hatte. ` +
      `Der Drache blickte immer wieder auf einen glänzenden Haufen hinter sich. Er bewachte gierig seinen Schatz.\n\n` +
      `„Ach so!“, flüsterte Kunibert. Er warf einen Kiesel weit nach links, so dass er laut klapperte. Sofort fuhr der Drache herum und fauchte in die falsche Richtung. ` +
      `Kunibert huschte auf der anderen Seite den Pfad hinunter. Besiegt war der Drache nicht. Aber jetzt kannte Kunibert seine schwache Stelle.`,
  },
] as const;

// ---------------------------------------------------------------------------
// Punkt B1: Einordnung und Geschichte gleichzeitig (Schalter KUNIBERT_EINORDNUNG_PARALLEL=1)
// ---------------------------------------------------------------------------

/** Welcher Geschichtenaufruf zu einer Einordnung gehört: neue Folge, weitererzählen, Idee einbauen. */
export type StoryCall = 'neu' | 'weiter' | 'idee';

/**
 * Der Geschichtenaufruf, den handleQuestion für eine Kategorie der Einordnung macht, oder null für
 * Frage, Sicherheit, unklar. Eine Idee ohne laufende Folge ist der Wunsch für eine neue Folge.
 */
export function storyCallFor(category: string | null | undefined, active: boolean): StoryCall | null {
  if (category === 'geschichte') return 'neu';
  if (category === 'weiter') return 'weiter';
  if (category === 'idee') return active ? 'idee' : 'neu';
  return null;
}

const QUESTION_START = /^(wer|wen|wem|wessen|was|warum|wieso|weshalb|weswegen|wann|wo|woher|wohin|womit|wofür|welche[rsmn]?|wieviel|wieviele|wie viel|wie viele|wie lange|wie alt|wie groß|wie heißt|wie hoch|wie weit)(?![a-zäöüß])/;

/**
 * Vorab-Regel (Punkt B1): Klingt die Äußerung nach einem Geschichtenwunsch, nach „weiter“ oder, in einer
 * laufenden Folge, nach einer Idee? Die Regel entscheidet nichts. Sie sagt nur, welcher Geschichtenaufruf
 * schon gleichzeitig mit der Einordnung starten darf. Was das Kind hört, bestimmt weiter die Einordnung
 * durch Claude. Liegt die Regel daneben, kostet das einen verworfenen Aufruf; zu vorsichtig kostet nichts.
 */
export function likelyStoryTurn(transcript: string, active: boolean): 'geschichte' | 'weiter' | 'idee' | null {
  const text = transcript.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!text) return null;
  const words = new Set(text.split(/[^a-zäöüß]+/).filter(Boolean));
  const has = (...candidates: string[]) => candidates.some((word) => words.has(word));
  const asksWeiter = has('weiter', 'weitererzählen', 'weitermachen') || /\bwie geht('?s| es) (jetzt |denn )?weiter\b/.test(text);
  // Wissensfragen und Fragen zur Geschichte („Warum hat der Drache die Glocke?“) nicht vorab erzählen.
  if (QUESTION_START.test(text) && !asksWeiter) return null;
  const first = text.split(/[^a-zäöüß]+/).find(Boolean) ?? '';
  // Eine Idee sagt, was in der Geschichte passieren soll („Kunibert soll …“, „Die Hexe soll …“). Nicht:
  // Ja-Nein-Fragen mit dem Modalverb vorn („Muss Kunibert kämpfen?“), Sätze über das Kind selbst
  // („Ich muss Zähne putzen“) oder „Ich habe eine Frage“.
  const ideaCue = has('soll', 'sollen', 'sollte', 'sollten', 'sollst', 'muss', 'müssen');
  const modalFirst = ['soll', 'sollen', 'sollte', 'sollst', 'muss', 'müssen', 'musst', 'darf', 'dürfen', 'darfst', 'kann', 'kannst', 'können', 'könnte', 'will', 'willst', 'möchte', 'möchtest'].includes(first);
  const aboutChild = ['ich', 'wir', 'mama', 'papa', 'mein', 'meine'].includes(first);
  if (has('frage', 'fragen')) return null;
  if (active && ideaCue && !modalFirst && !aboutChild && !has('neue', 'neues', 'andere')) return 'idee';
  if (asksWeiter) return 'weiter';
  if (has('geschichte', 'geschichten', 'märchen', 'gutenachtgeschichte') &&
    has('erzähl', 'erzähle', 'erzählen', 'erzählst', 'hören', 'will', 'möchte', 'möchtest', 'magst', 'bitte', 'noch', 'neue', 'wünsche')) return 'geschichte';
  return null;
}

/**
 * Hält die Absätze einer früh gestarteten Geschichte zurück, bis die Einordnung sie freigibt
 * (`release`), oder verwirft sie (`drop`). Vorher geht nichts an den Lautsprecher.
 */
class HeldSink {
  private queue: Array<() => void> = [];
  private stateOfGate: 'halten' | 'frei' | 'verworfen' = 'halten';
  readonly sink: StorySink;

  constructor(target: StorySink) {
    this.sink = {
      begin: (info) => this.push(() => target.begin(info)),
      say: (text) => this.push(() => target.say(text)),
    };
  }

  private push(fn: () => void): void {
    if (this.stateOfGate === 'frei') fn();
    else if (this.stateOfGate === 'halten') this.queue.push(fn);
  }

  release(): void {
    if (this.stateOfGate !== 'halten') return;
    this.stateOfGate = 'frei';
    for (const fn of this.queue.splice(0)) fn();
  }

  drop(): void {
    this.stateOfGate = 'verworfen';
    this.queue = [];
  }
}

/**
 * Messung der früh gestarteten Geschichte: eigene Stufen, Token und Kosten, aber das Zeitbudget der
 * Anfrage. Wird die Geschichte genommen, übernimmt die Anfrage die Werte (`TurnTimer.absorb`); wird sie
 * verworfen, steht ihr Verbrauch in einer eigenen Zeile mit `modus=vorab_verworfen` (nur Zahlen).
 */
class EarlyStoryTimer implements StageTimer {
  readonly turn: TurnTimer;
  private lines: string[] = [];
  private warnings: unknown[][] = [];
  private stopped = false;

  constructor(private readonly parent: StageTimer) {
    this.turn = new TurnTimer(undefined, parent instanceof TurnTimer ? parent.id : undefined, Number.POSITIVE_INFINITY);
    this.turn.mode = 'vorab_verworfen';
  }

  time<T>(stage: TimedStage, fn: () => Promise<T>): Promise<T> {
    return this.turn.time(stage, fn);
  }

  timeSync<T>(stage: TimedStage, fn: () => T): T {
    return this.turn.timeSync(stage, fn);
  }

  /** Nach dem Verwerfen keine Zeit mehr: kein zweiter Versuch, kein neuer Aufruf an Claude. */
  remainingMs(): number {
    return this.stopped ? 0 : this.parent.remainingMs();
  }

  /** Nach dem Verwerfen nichts mehr an Claude, auch keine Wiederholung in llm.ts; sonst wie die Anfrage. */
  allowsLlm(): boolean {
    return !this.stopped && llmAllowed(this.parent);
  }

  noteLlm(usage: LlmUsage, usd: number | null): void {
    this.turn.noteLlm(usage, usd);
  }

  /** Zeilen der Geschichte (zum Beispiel „Geschichte Teil 1/5: …“) erst schreiben, wenn sie genommen wird. */
  log(line: string): void {
    if (!this.stopped) this.lines.push(line);
  }

  warn(...args: unknown[]): void {
    if (!this.stopped) this.warnings.push(args);
  }

  /** Verworfen: Zeilen und Warnungen weg, und es darf nichts mehr neu beginnen. */
  stop(): void {
    this.stopped = true;
    this.lines = [];
    this.warnings = [];
  }

  /** Schreibt die zurückgehaltenen Zeilen und Warnungen (Geschichte genommen) über die Messung der Anfrage. */
  flushTo(parent: StageTimer): void {
    for (const args of this.warnings.splice(0)) warnTurn(parent, ...args);
    for (const line of this.lines.splice(0)) logTurn(parent, line);
  }
}

/** Darf die Anfrage noch an das Sprachmodell (`StageTimer.allowsLlm`; ohne Prüfung: ja)? */
function llmAllowed(timer: StageTimer): boolean {
  return timer.allowsLlm ? timer.allowsLlm() : true;
}

/** Protokollzeile einer Anfrage über ihre Messung (eine früh gestartete Geschichte hält sie zurück). */
function logTurn(timer: StageTimer, line: string): void {
  if (timer.log) timer.log(line);
  else console.log(line);
}

/** Warnung einer Anfrage über ihre Messung; eine verworfene frühe Geschichte schreibt keine. */
function warnTurn(timer: StageTimer, ...args: unknown[]): void {
  if (timer.warn) timer.warn(...args);
  else console.warn(...args);
}

/** Eine Geschichte, die gleichzeitig mit der Einordnung begonnen hat. */
interface EarlyStory {
  readonly call: StoryCall;
  /** Gibt die zurückgehaltenen Absätze frei und liefert das Ergebnis. */
  use(): Promise<TurnResult>;
  /** Verwirft die Geschichte; nichts davon wird gesprochen oder gespeichert. */
  discard(): void;
}

export class Brain {
  private readonly age: string;
  private readonly partsPerEpisode: number;
  private readonly storyMinWords: number;
  private readonly storyMaxWords: number;
  private readonly answerMaxWords: number;
  private readonly sttPrompt: string;
  private readonly now: () => Date;
  private readonly prices: LlmPrices | null;
  private readonly parallelClassification: boolean;

  /**
   * Ohne Anbieter (kein Key) greifen die festen Fallback-Texte. Die Einstellungen
   * (Altersgruppe, Teile pro Folge, Wortgrenzen) kommen standardmäßig aus der Konfiguration.
   */
  constructor(private readonly llm: LlmProvider | null = createLlmProvider(config), settings: Partial<BrainSettings> = {}) {
    this.age = settings.ageBracket ?? config.ageBracket;
    this.partsPerEpisode = settings.partsPerEpisode ?? config.partsPerEpisode;
    this.storyMinWords = settings.storyMinWords ?? config.storyMinWords;
    this.storyMaxWords = settings.storyMaxWords ?? config.storyMaxWords;
    this.answerMaxWords = settings.answerMaxWords ?? config.answerMaxWords;
    this.sttPrompt = settings.sttPrompt ?? config.sttPrompt;
    this.now = settings.now ?? (() => new Date());
    this.prices = llm ? pricesFor(llm.model, settings.llmPrices ?? config.llmPrices) : null;
    this.parallelClassification = settings.parallelClassification ?? config.parallelClassification;
  }

  /**
   * Startet einen Geschichtenaufruf schon während der Einordnung (Punkt B1). Es sind genau die Aufrufe,
   * die handleQuestion nach der Einordnung machen würde. Absätze gehen erst nach `use()` hinaus.
   */
  private startEarlyStory(call: StoryCall, state: StoryState, transcript: string, timer: StageTimer, sink?: StorySink, resume?: StoryResume): EarlyStory {
    const held = sink ? new HeldSink(sink) : null;
    const early = new EarlyStoryTimer(timer);
    const promise =
      call === 'neu' ? this.handleStory(true, state, transcript, early, '', held?.sink)
        : call === 'weiter' ? this.handleStory(!storyActive(state), state, '', early, '', held?.sink, resume)
          : this.handleStory(false, state, '', early, transcript, held?.sink, resume);
    promise.catch(() => undefined);
    let settled = false;
    return {
      call,
      use: async () => {
        settled = true;
        held?.release();
        const result = await promise;
        if (timer instanceof TurnTimer) timer.absorb(early.turn);
        early.flushTo(timer);
        return result;
      },
      discard: () => {
        if (settled) return;
        settled = true;
        held?.drop();
        early.stop();
        // Der laufende Aufruf endet normal (er lässt sich nicht abbrechen), aber ohne neuen zweiten
        // Versuch und ohne Wiederholung in llm.ts; sein Verbrauch kommt ins Protokoll.
        void promise.catch(() => undefined).finally(() => {
          const line = early.turn.logLine('verworfen');
          if (line) console.log(line);
        });
      },
    };
  }

  /** Zählt Token und Kosten eines Aufrufs für die Zeitmessung (und optional für die Folge). Nur Zahlen. */
  private meter(timer: StageTimer, onCost?: (usd: number) => void): (usage: LlmUsage) => void {
    return (usage) => {
      const usd = this.prices ? costUsd(usage, this.prices) : null;
      timer.noteLlm?.(usage, usd);
      if (onCost && usd !== null) onCost(usd);
    };
  }

  /**
   * Zeit für den nächsten Sprachmodell-Aufruf aus dem gemeinsamen Zeitbudget der Anfrage, mit Reserve
   * für die Sprachausgabe. Bleibt zu wenig übrig, wird kein Aufruf mehr gestartet (der Aufrufer
   * fängt den Fehler und nimmt den festen Fallback-Text). Ohne Budget (undefined) gilt nur die
   * eigene Grenze des Anbieters.
   */
  private llmTimeoutMs(timer: StageTimer): number | undefined {
    // Gesperrt, Einwilligung widerrufen oder Schlafmodus: kein Aufruf mehr (N1120-1610-b). Der Aufrufer
    // fängt den Fehler wie bei einem aufgebrauchten Zeitbudget; server.ts antwortet dann mit 401 oder
    // dem festen Satz.
    if (!llmAllowed(timer)) throw new LlmError('Anfrage angehalten, kein weiterer Sprachmodell-Aufruf');
    const left = budgetTimeoutMs(timer, TTS_RESERVE_MS);
    if (left !== undefined && left < MIN_LLM_MS) throw new LlmError('Zeitbudget der Anfrage aufgebraucht, kein weiterer Sprachmodell-Aufruf');
    return left;
  }

  /** Für Statusanzeige und Logs, z. B. "anthropic:claude-sonnet-5-5". */
  public get llmName(): string {
    return this.llm ? `${this.llm.name}:${this.llm.model}` : 'none';
  }

  /**
   * Der optionale Zeitmesser misst nur die Dauer von Weiche, Sprachmodell und Ausgabe-Check; am Ablauf ändert er nichts.
   * `resume` (Sprechtaste und Erzähltaste): Das Kind hat den letzten Teil per Taste angehalten (Punkt B2).
   * Ist die Äußerung eine Idee oder „weiter“, oder drückt das Kind die Erzähltaste, erzählt Claude diesen
   * Teil ab der gehörten Stelle weiter. Ein Geschichtenwunsch beginnt wie bisher eine neue Folge.
   */
  public async handle(
    mode: 'frage' | 'geschichte' | 'weiter',
    rawTranscript: string,
    rawState: any,
    timer: StageTimer = NO_TIMER,
    sink?: StorySink,
    rawResume?: { before: unknown; heard: string; at?: number }
  ): Promise<TurnResult> {
    const state = cleanState(rawState);
    const transcript = cleanText(rawTranscript, MAX_UTTERANCE_CHARS);
    const resume = mode === 'geschichte' ? undefined : cleanResume(rawResume, state);

    // 1. Deterministische Sicherheitsweiche
    if (transcript && timer.timeSync('weiche', () => screen(transcript))) {
      return {
        kind: 'hinweis',
        speech: SAFETY_RESPONSE_DE,
        story_state: state,
        fixed: 'sicherheit',
        wav: this.synthesizeWav(SAFETY_RESPONSE_DE, 'hinweis'),
      };
    }

    try {
      if (mode === 'frage') {
        return await this.handleQuestion(transcript, state, timer, sink, resume);
      }
      if (mode === 'geschichte') {
        return await this.handleStory(true, state, transcript, timer, '', sink);
      }
      if (mode === 'weiter') {
        return await this.handleStory(!storyActive(state), state, '', timer, '', sink, resume);
      }
    } catch (err) {
      console.error('Brain execution error:', logReason(err));
      return {
        kind: 'hinweis',
        speech: ERROR_RESPONSE_DE,
        story_state: state,
        fixed: 'fehler',
        wav: this.synthesizeWav(ERROR_RESPONSE_DE, 'hinweis'),
      };
    }

    throw new Error('Unbekannter Modus');
  }

  private async handleQuestion(transcript: string, state: StoryState, timer: StageTimer, sink?: StorySink, resume?: StoryResume): Promise<TurnResult> {
    // Die Sicherheitsweiche lief schon (handle). Ein Abspann oder nur der Erkennungshinweis
    // ist keine Äußerung des Kindes: wie eine leere Erkennung behandeln.
    if (!transcript || isLikelySttArtifact(transcript, this.sttPrompt)) {
      return {
        kind: 'hinweis',
        speech: UNCLEAR_RESPONSE_DE,
        story_state: state,
        fixed: 'unklar',
        wav: this.synthesizeWav(UNCLEAR_RESPONSE_DE, 'hinweis'),
      };
    }

    // Wenn ein Sprachmodell konfiguriert ist, befragen
    const llm = this.llm;
    if (llm) {
      // Punkt B1 (Schalter, Standard aus): Klingt die Äußerung nach einer Geschichte, beginnt sie schon
      // jetzt, gleichzeitig mit der Einordnung. Gesprochen wird erst, wenn die Einordnung passt.
      const guessed = this.parallelClassification ? storyCallFor(likelyStoryTurn(transcript, storyActive(state)), storyActive(state)) : null;
      const early = guessed ? this.startEarlyStory(guessed, state, transcript, timer, sink, resume) : null;
      try {
        const systemPrompt = ANSWER_SYSTEM(this.age, this.answerMaxWords);
        const active = storyActive(state);
        // Läuft eine Folge, bekommt Claude ihren bisherigen Inhalt (nur die Zusammenfassung, nicht den
        // Plan), damit Fragen zur Geschichte passend beantwortet werden, ohne die Auflösung zu verraten.
        const storyContext = active && state.summary ? `\nBisher in der laufenden Geschichte: ${state.summary}` : '';
        const userPrompt = `Läuft gerade eine Kunibert-Geschichte: ${active ? 'ja' : 'nein'}${storyContext}\nErkannte Äußerung des Kindes: «${transcript}»`;

        // Vor der Messung: Ein Aufruf, der gar nicht erst startet, zählt nicht als Aufruf.
        const timeoutMs = this.llmTimeoutMs(timer);
        const parsed = await timer.time('sprachmodell', () => llm.generateJson({
          system: systemPrompt,
          user: userPrompt,
          schemaName: 'kunibert_antwort',
          schema: QUESTION_SCHEMA,
          timeoutMs,
          mayRetry: () => llmAllowed(timer),
          onUsage: this.meter(timer),
        })) as { category?: string; speech?: string };
        if (early) {
          // Dieselbe Geschichte, die die Einordnung jetzt verlangen würde: nehmen. Sonst verwerfen, und
          // es geht weiter wie ohne Schalter (auch bei "sicherheit").
          if (parsed.category !== 'sicherheit' && storyCallFor(parsed.category, active) === early.call) return await early.use();
          early.discard();
        }
        if (parsed.category === 'sicherheit') {
          return {
            kind: 'hinweis',
            speech: SAFETY_RESPONSE_DE,
            story_state: state,
            fixed: 'sicherheit',
            wav: this.synthesizeWav(SAFETY_RESPONSE_DE, 'hinweis'),
          };
        }
        if (parsed.category === 'geschichte') {
          return await this.handleStory(true, state, transcript, timer, '', sink);
        }
        if (parsed.category === 'weiter') {
          return await this.handleStory(!storyActive(state), state, '', timer, '', sink, resume);
        }
        if (parsed.category === 'idee') {
          // Idee für die laufende Folge: weitererzählen und die Idee einbauen. Läuft keine Folge,
          // ist die Idee der Wunsch für eine neue. Hat das Kind den letzten Teil per Taste angehalten
          // (resume, Punkt B2), setzt die Idee an der gehörten Stelle an.
          return storyActive(state)
            ? await this.handleStory(false, state, '', timer, transcript, sink, resume)
            : await this.handleStory(true, state, transcript, timer, '', sink);
        }
        if (parsed.category === 'unklar') {
          // Das Sprachmodell hat die Äußerung als leer oder unverständlich eingestuft: um
          // Wiederholung bitten, statt mit dem Ersatztext unten auf Unverstandenes zu antworten.
          return {
            kind: 'hinweis',
            speech: UNCLEAR_RESPONSE_DE,
            story_state: state,
            fixed: 'unklar',
            wav: this.synthesizeWav(UNCLEAR_RESPONSE_DE, 'hinweis'),
          };
        }
        if (parsed.category === 'frage' && parsed.speech) {
          // Gleiche Vorlese-Glättung wie bei Geschichten: kein Markdown, Zahlen als Wörter.
          const speech = prepareStoryText(trimWords(parsed.speech, this.answerMaxWords + 20));
          if (!speech) throw new LlmError('Antwort des Sprachmodells ist leer');
          // Ausgabe-Check: bei Treffer greift der Fallback unten (catch-Pfad).
          if (timer.timeSync('ausgabecheck', () => screenOutput(speech, 'answer'))) {
            throw new LlmError('Antwort des Sprachmodells durch Ausgabe-Check abgelehnt');
          }
          return {
            kind: 'frage',
            speech,
            story_state: state,
            wav: this.synthesizeWav(speech, 'frage'),
          };
        }
      } catch (llmErr) {
        // Fällt die Einordnung aus, gilt wie ohne Schalter der feste Ersatz, nicht die frühe Geschichte.
        early?.discard();
        console.warn(`LLM-Antwort (${this.llmName}) fehlgeschlagen, verwende Fallback:`, logReason(llmErr));
      }
    }

    // Fallback Beantwortung
    return this.fallbackQuestion(transcript, state);
  }

  private fallbackQuestion(transcript: string, state: StoryState): TurnResult {
    // Ganze Wörter statt Teilwörter: "Schwein" enthält "wein", "Weiterbildung" enthält "weiter".
    const words = new Set(transcript.toLowerCase().split(/[^a-zäöüß]+/).filter(Boolean));
    const has = (...candidates: string[]) => candidates.some((word) => words.has(word));

    // Angst zuerst (Punkt N1120-1610-d): vor „Geschichte“ und vor „Kunibert“, weil Kinder Kunibert mit Namen
    // ansprechen („Kunibert, ich hab Angst“) und „Die Geschichte ist so gruselig“ sonst eine neue Folge mit dem
    // Drachen beginnt. Nur eine klare Bitte ums Erzählen geht vor (`explicitStoryRequest`). Für eine Geschichte
    // gibt es außerdem die Erzähltaste.
    const comfort = fearComfortFor(transcript);
    if (comfort && !explicitStoryRequest(transcript)) {
      return { kind: 'frage', speech: comfort, story_state: state, fixed: 'ersatz', wav: this.synthesizeWav(comfort, 'frage') };
    }

    if (has('geschichte', 'geschichten', 'märchen', 'erzähl', 'erzähle', 'erzählst', 'erzählen')) {
      return this.fallbackStory(true, state, transcript);
    }
    if (has('weiter', 'weitererzählen', 'nochmal')) {
      return this.fallbackStory(!storyActive(state), state, '');
    }

    // Feste Antworten ohne Sprachmodell. Die Äußerung des Kindes wird nie nachgesprochen:
    // Sie käme sonst ungeprüft am Ausgabe-Check vorbei in den Lautsprecher, auch mit
    // Erkennungsfehlern oder Wörtern, die Kunibert nicht sagen soll.
    let speech = '';
    if (has('kunibert', 'kuniberts')) {
      speech =
        'Ritter Kunibert ist ein mutiger, höflicher und großzügiger Ritter. ' +
        'Er wohnt im Dachzimmer eines Gasthauses und trifft im düsteren Wald eine geheimnisvolle Hexe. ' +
        'Immer wieder zieht er auf den Berg zum bösen Drachen, vor dem alle Angst haben. ' +
        'Eines Tages will er ihn mit Klugheit überlisten und besiegen. ' +
        'Wenn du eine Geschichte hören willst, drück die Erzähltaste.';
    } else if (has('himmel') && has('blau')) {
      speech =
        'Der Himmel wirkt blau, weil das weiße Sonnenlicht in der Luft auf winzig kleine Teilchen trifft ' +
        'und dabei in alle Richtungen gestreut wird. Blaues Licht wird dabei viel stärker gestreut als ' +
        // „leuchtet der Himmel“, nicht „sehen wir“: Das Gerät spricht nicht als Mensch (Kanon, Abschnitt 2).
        'rotes Licht, deshalb leuchtet der Himmel blau.';
    } else if (has('traurig', 'weine', 'weinen', 'geweint', 'allein', 'alleine', 'einsam')) {
      speech =
        // „Jeder Mensch“, nicht „Jeder von uns“: Das Gerät spricht nicht als Mensch (Kanon, Abschnitt 2).
        // Der Rat zum Erwachsenen steht allein und heißt wie bei Angst „dem du vertraust“ (siehe FEAR_COMFORT_DE).
        'Es ist ganz in Ordnung, manchmal traurig zu sein. Jeder Mensch fühlt sich ab und zu so, ' +
        'sogar Ritter Kunibert, wenn er vom Drachenberg zurückkehrt. ' +
        'Sprich am besten mit einem Erwachsenen, dem du vertraust.';
    } else if (has('drache', 'drachen')) {
      speech =
        'In den Geschichten von Ritter Kunibert wohnt der Drache oben am Berg in einer dunklen Höhle. ' +
        'Er ist böse, brüllt und spuckt Feuer, und alle haben Angst vor ihm. ' +
        'Aber Kunibert ist klug und gibt nicht auf. Eines Tages will er ihn mit Klugheit überlisten und besiegen.';
    } else {
      speech = FALLBACK_ANSWER_DE;
    }

    return {
      kind: 'frage',
      speech,
      story_state: state,
      // Alle Texte hier sind fest: Die Sprachausgabe kommt nach dem ersten Mal aus dem
      // Zwischenspeicher. Das hilft gerade dann, wenn das Sprachmodell ausfällt.
      fixed: 'ersatz',
      wav: this.synthesizeWav(speech, 'frage'),
    };
  }

  /** Neue Folge: Zähler weiter, Stimmung und Anlass auslosen, Wunsch und Gedächtnis der letzten Folgen mitnehmen. */
  private startEpisode(state: StoryState, wish: string): StoryState {
    return {
      v: 1,
      ep: (state.ep || 0) + 1,
      part: 0,
      target: this.partsPerEpisode,
      seed: `${pick(seedsForSeason(seasonOf(this.now())))} ${pick(EPISODE_SPARKS)}`,
      summary: '',
      threads: '',
      hook: '',
      done: false,
      plan: '',
      wish: cleanText(wish, STATE_LIMITS.wish),
      last: '',
      recent: state.recent,
      miss: 0,
      at: 0,
      usd: 0,
    };
  }

  private async handleStory(
    newEpisode: boolean,
    state: StoryState,
    wish: string,
    timer: StageTimer,
    idea = '',
    sink?: StorySink,
    resume?: StoryResume
  ): Promise<TurnResult> {
    // Nach einem Stopp per Taste (Punkt B2): denselben Teil noch einmal erzählen, auf dem Stand davor und
    // ab der gehörten Stelle, mit oder ohne Idee. Geht das schief, gilt wie sonst `state`.
    const retell = resume && !newEpisode ? resume : undefined;
    const current = newEpisode ? this.startEpisode(state, wish) : { ...(retell ? retell.before : state) };
    // Stand, der bei einem Ausfall gilt (Pause oder Ton-Strom angehalten): nie ein Schritt zurück.
    const kept = retell ? state : current;
    const part = current.part + 1;
    const phase = storyPhase(part, current.target);
    const basis: PartBasis = { before: { ...current }, heard: retell?.heard ?? '' };
    // Nach einem Stopp zählt für die Erinnerung nach langer Pause der Zeitpunkt des Stopps, nicht der
    // Zeitpunkt des Teils davor: Sonst käme die Erinnerung mitten im Teil ein zweites Mal.
    const promptState = retell ? { ...current, at: retell.at || current.at } : current;
    const wordRange = remainingWords(this.storyMinWords, this.storyMaxWords, retell?.heard ?? '');

    const llm = this.llm;
    if (llm) {
      const now = this.now();
      const settings = {
        storyMinWords: wordRange.min, storyMaxWords: wordRange.max, bedtime: isBedtime(now), nowMs: now.getTime(), idea,
        heard: retell?.heard ?? '',
      };
      let retryNote = '';
      let spent = 0;
      // Ton-Strom: schon gesprochene Absätze. Sobald einer gesprochen ist, gibt es keinen zweiten
      // Versuch mehr; ein Fehler danach endet mit der kurzen Pause (streamAbort).
      const spoken: string[] = [];
      let spokenWords = 0;
      let rawDone = 0;
      let blocked = false;
      // Der Teil ist lang genug: Der Rest wird nicht mehr gesprochen. Anders als blocked ist das kein Fehler,
      // die Geschichte rückt weiter.
      let full = false;
      const speak = (raw: string): void => {
        let paragraph = prepareStoryText(raw);
        if (!paragraph) return;
        const rest = this.storyMaxWords + 50 - spokenWords;
        if (paragraph.split(/\s+/).length > rest) {
          full = true;
          // Was noch passt, bis zum Ende eines Satzes. Passt kein ganzer Satz, endet der Teil mit dem Absatz davor.
          paragraph = rest > 0 ? trimWords(paragraph, rest) : '';
          if (!paragraph || paragraph.endsWith(' ...')) return;
        }
        const words = paragraph.split(/\s+/).length;
        if (timer.timeSync('ausgabecheck', () => screenOutput(paragraph, 'story'))) {
          blocked = true;
          return;
        }
        if (!spoken.length) sink!.begin({ done: phase === 'finale', resumed: Boolean(retell) });
        spoken.push(paragraph);
        spokenWords += words;
        sink!.say(paragraph);
      };
      // Höchstens zwei Versuche: Lehnt der Ausgabe-Check einen Teil ab, bekommt das Modell einen
      // Hinweis und schreibt ihn neu, wenn noch genug Zeit bleibt. Sonst greift die Ersatzgeschichte.
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          // Vor der Messung: Ein Aufruf, der gar nicht erst startet, zählt nicht als Aufruf.
          const timeoutMs = this.llmTimeoutMs(timer);
          const parsed = await timer.time('sprachmodell', () => llm.generateJson({
            system: STORYTELLER_SYSTEM(this.age),
            user: buildStoryPrompt(promptState, part, settings, retryNote),
            schemaName: 'kunibert_geschichte',
            schema: STORY_SCHEMA,
            maxOutputTokens: 2000,
            timeoutMs,
            // Auch die eine Wiederholung in llm.ts nur, solange die Anfrage noch an Claude darf (nicht
            // gesperrt, nicht verworfen).
            mayRetry: () => llmAllowed(timer),
            onUsage: this.meter(timer, (usd) => { spent += usd; }),
            // Nur im ersten Versuch und nur mit Empfänger: fertige Absätze sofort weitergeben.
            ...(sink && attempt === 1 ? {
              onText: (partial: string) => {
                const pieces = partial.split(PARAGRAPH_SPLIT);
                while (!blocked && !full && rawDone < pieces.length - 1) speak(pieces[rawDone++]);
              },
            } : {}),
          })) as {
            text?: string; summary?: string; open_threads?: string; next_hook?: string;
            episode_finished?: boolean; episode_plan?: string; episode_motif?: string;
          };
          if (spoken.length || blocked) {
            // Ton-Strom: den Rest sprechen; der Text des Teils ist genau das Gesprochene.
            const pieces = String(parsed.text || '').split(PARAGRAPH_SPLIT);
            while (!blocked && !full && rawDone < pieces.length) speak(pieces[rawDone++]);
            if (blocked || !spoken.length) {
              if (!spoken.length) {
                // Nichts gesprochen: wie ein abgelehnter Teil behandeln (zweiter Versuch ohne Strom).
                blocked = false;
                rawDone = 0;
                if (attempt === 1 && timer.remainingMs() >= STORY_RETRY_MIN_MS) {
                  warnTurn(timer, `LLM-Geschichte (${this.llmName}) durch Ausgabe-Check abgelehnt, zweiter Versuch`);
                  retryNote = 'Wichtig: Ein erster Entwurf wurde vom automatischen Prüfer abgelehnt. Schreib den Teil neu und vermeide jedes Wort über Blut, Tod, Sterben, Töten und Verletzungen, auch in Redewendungen.';
                  continue;
                }
                throw new LlmError('Geschichte des Sprachmodells durch Ausgabe-Check abgelehnt');
              }
              warnTurn(timer, `LLM-Geschichte (${this.llmName}) mitten im Strom angehalten (${spoken.length} Absätze gesprochen)`);
              return this.streamAbort(newEpisode ? state : kept, spoken, sink!);
            }
          }
          const text = spoken.length
            ? spoken.join('\n\n')
            : prepareStoryText(trimWords(String(parsed.text || ''), this.storyMaxWords + 50));
          if (!text) {
            // Ohne erzwungenes Werkzeug (PR #55) kann eine Antwort leer sein: einmal neu, wenn Zeit bleibt.
            if (attempt === 1 && timer.remainingMs() >= STORY_RETRY_MIN_MS) {
              warnTurn(timer, `LLM-Geschichte (${this.llmName}) leer, zweiter Versuch`);
              retryNote = 'Wichtig: Rufe das Werkzeug auf und schreibe den ganzen Teil in das Feld text.';
              continue;
            }
            throw new LlmError('Geschichte des Sprachmodells ist leer');
          }
          const metrics = storyMetrics(text);
          // Nur Zahlen ins Protokoll, nie der Text (CLAUDE.md).
          const hint = phase === 'trick' ? hintFromPlan(current.plan) : '';
          const hintNote = hint ? `, Hinweis der Hexe ${usesHint(text, hint) ? 'aufgegriffen' : 'nicht erkennbar'}` : '';
          logTurn(timer, `Geschichte Teil ${part}/${current.target}${retell ? ' ab Stopp' : ''}: ${formatMetrics(metrics)}${hintNote}`);
          // Viel zu kurz (abgeschnitten oder Zusammenfassung statt Szene): einmal neu, wenn Zeit bleibt.
          // Nur mit echtem Zeitbudget (jede Geräteanfrage hat eins); ohne Budget gilt der Text, wie er ist.
          const left = timer.remainingMs();
          if (!spoken.length && metrics.words < wordRange.min * 0.5 && attempt === 1 && Number.isFinite(left) && left >= STORY_RETRY_MIN_MS) {
            retryNote = `Wichtig: Ein erster Entwurf war viel zu kurz. Erzähle diesen Teil als lebendige Szene mit ${wordRange.min} bis ${wordRange.max} Wörtern.`;
            continue;
          }
          if (timer.timeSync('ausgabecheck', () => screenOutput(text, 'story'))) {
            // Treffer erst im ganzen Text (über Absätze hinweg): schon gesprochen, also anhalten.
            if (spoken.length) return this.streamAbort(newEpisode ? state : kept, spoken, sink!);
            if (attempt === 1 && timer.remainingMs() >= STORY_RETRY_MIN_MS) {
              warnTurn(timer, `LLM-Geschichte (${this.llmName}) durch Ausgabe-Check abgelehnt, zweiter Versuch`);
              retryNote =
                'Wichtig: Ein erster Entwurf wurde vom automatischen Prüfer abgelehnt. Schreib den Teil neu und vermeide ' +
                'jedes Wort über Blut, Tod, Sterben, Töten und Verletzungen, auch in Redewendungen.';
              continue;
            }
            throw new LlmError('Geschichte des Sprachmodells durch Ausgabe-Check abgelehnt');
          }
          // Ende nur im Finale: Eine Folge ist ein ganzer Tag und endet am Abend im Gasthaus (Wort des
          // Betreibers 14.11., 10:42). Ein früheres "fertig" von Claude zählt nicht; es gilt die Teilezahl.
          const done = phase === 'finale';
          const plan = part === 1 ? cleanText(parsed.episode_plan, STATE_LIMITS.plan) : current.plan;
          const updatedState: StoryState = {
            ...current,
            part,
            done,
            plan: done ? '' : plan,
            summary: done ? '' : cleanText(parsed.summary, STATE_LIMITS.summary),
            threads: done ? '' : cleanText(parsed.open_threads, STATE_LIMITS.threads),
            hook: done ? '' : cleanText(parsed.next_hook, STATE_LIMITS.hook),
            last: done ? '' : lastSentences(text),
            wish: done ? '' : current.wish,
            recent: done ? rememberMotif(current.recent, String(parsed.episode_motif || plan || '')) : current.recent,
            miss: 0,
            at: now.getTime(),
            // Nach einem Stopp zählt auch, was der ersetzte Teil gekostet hat (`kept` ist der Stand des Geräts).
            usd: kept.usd + spent,
          };
          // Kosten der ganzen Folge, wenn sie endet (Punkt 72b). Nur Zahlen.
          if (done) logTurn(timer, `Folge fertig: teile=${part} kosten_usd=${formatUsd(updatedState.usd)}`);
          return this.storyResult(text, part, updatedState, spoken.length ? sink : undefined, basis);
        } catch (err) {
          if (spoken.length) {
            warnTurn(timer, `LLM-Geschichte (${this.llmName}) mitten im Strom abgebrochen (${spoken.length} Absätze gesprochen):`, logReason(err));
            return this.streamAbort(newEpisode ? state : kept, spoken, sink!);
          }
          warnTurn(timer, `LLM-Geschichte (${this.llmName}) fehlgeschlagen, verwende Fallback:`, logReason(err));
          break;
        }
      }
    }

    // Fällt Claude mitten in einer laufenden Claude-Folge aus (sie hat einen Plan), rückt die Folge
    // einmal nicht weiter: eine kurze Pause, und der nächste Druck versucht denselben Teil. Erst beim
    // zweiten Ausfall in Folge übernimmt die Ersatzgeschichte.
    // Nach einem Stopp (retell) gilt dabei der Stand des Geräts (`kept`), nie der Stand vor dem Teil.
    if (llm && !newEpisode && kept.plan && !kept.done && kept.part >= 1 && kept.miss < 1) {
      return {
        kind: 'weiter',
        speech: STORY_PAUSE_TEXT,
        story_state: { ...kept, miss: kept.miss + 1 },
        fixed: 'pause',
        wav: this.synthesizeWav(STORY_PAUSE_TEXT, 'hinweis'),
      };
    }

    return this.fallbackStory(newEpisode, state, wish);
  }

  /**
   * Ton-Strom angehalten, nachdem schon Absätze gesprochen wurden (Ausgabe-Check schlägt an, Claude
   * bricht ab). Gesagtes lässt sich nicht zurücknehmen: Kunibert macht die kurze Pause, und die Folge
   * rückt nicht vor. Der nächste Druck erzählt den Teil neu; fällt Claude dann wieder aus, greift
   * wie sonst die Ersatzfolge (STORY_PAUSE_TEXT, miss). `base` ist der Stand, der bleibt: bei einer
   * neuen Folge der alte Stand, sonst der Stand vor diesem Aufruf.
   */
  private streamAbort(base: StoryState, spoken: string[], sink: StorySink): TurnResult {
    sink.say(STORY_PAUSE_TEXT);
    return {
      kind: 'weiter',
      speech: [...spoken, STORY_PAUSE_TEXT].join('\n\n'),
      story_state: { ...base, miss: Math.min(3, base.miss + 1) },
      fixed: 'pause',
      streamed: true,
      wav: this.synthesizeWav(STORY_PAUSE_TEXT, 'hinweis'),
    };
  }

  private storyResult(text: string, part: number, state: StoryState, sink: StorySink | undefined, basis: PartBasis): TurnResult {
    // Den Hinweis auf die Sprechtaste hören Kinder in den ersten beiden Folgen; danach kennen sie ihn.
    const closing = state.done ? EPISODE_CLOSING : part === 1 && state.ep <= 2 ? STORY_CLOSING_FIRST : STORY_CLOSING;
    // Leerzeile vor dem Abschluss: Die Stimme setzt dort eine längere Pause.
    const fullSpeech = `${text}\n\n${closing}`;
    if (sink) sink.say(closing);
    return {
      kind: part === 1 ? 'geschichte' : 'weiter',
      speech: fullSpeech,
      story_state: state,
      ...(sink ? { streamed: true } : {}),
      basis,
      wav: this.synthesizeWav(fullSpeech, 'geschichte'),
    };
  }

  /**
   * Feste Ersatzgeschichte ohne Sprachmodell. Die Bausteine folgen der Rolle des Teils (Anfang,
   * Hexe, Berg, Wendung, Heimkehr), damit auch eine Folge mit drei oder acht Teilen sauber endet.
   * Hat die laufende Folge einen Plan von Claude, kommen nur Brücken (`fallbackBridge`): ohne eigenes
   * Geschenk und ohne Worte der festen Varianten, damit nichts springt.
   */
  private fallbackStory(newEpisode: boolean, state: StoryState, wish: string): TurnResult {
    const current = newEpisode ? this.startEpisode(state, wish) : { ...state };
    const part = current.part + 1;
    const phase = storyPhase(part, current.target);
    const wishKeyword = extractWishKeyword(current.wish || wish);
    const mood = EPISODE_SEEDS.find((seed) => current.seed.startsWith(seed)) ?? '';
    const variant = FALLBACK_VARIANTS[(current.ep || 1) % FALLBACK_VARIANTS.length];

    let text = '';
    let summary = '';
    let threads = '';
    let hook = '';
    let plan = current.plan;

    if (!newEpisode && current.plan && phase !== 'start') {
      // Die Folge hat einen Plan von Claude: Das Kind hat Claudes Handlung gehört (Punkt N1120-1610-e).
      ({ text, summary, threads, hook, plan } = fallbackBridge(phase, current, part));
    } else if (phase === 'start') {
      text =
        `Kunibert erwachte im Dachzimmer des Gasthauses. ${mood}\n\n` +
        `Der schiefe Balken hing wie immer über seinem Bett. Durch das kleine Fenster sah er ` +
        `die Dächer des Dorfes und ganz hinten den hohen Berg mit dem dunklen Fleck. Das war die Drachenhöhle. ` +
        `Er zog seine Stiefel an, nahm sein Schwert und ging die knarrende Treppe hinunter.\n\n` +
        `In der Gaststube roch es nach frischem Brot und warmem Brei. Die Wirtin stellte ` +
        `ihm eine Schale hin. „Iss, Kunibert“, sagte sie. Er aß, bezahlte und bedankte sich.\n\n` +
        `An der steinernen Brücke hielt ein Kutscher die Pferde an. „Steig auf, Ritter“, brummte er. ` +
        `Die Räder rumpelten über das grobe Pflaster, und Kuniberts Helm wackelte bei jedem Stein. ` +
        `Am Rand des düsteren Waldes stieg Kunibert ab und gab dem Kutscher ein paar Münzen, obwohl der abwinkte.\n\n` +
        (wishKeyword
          ? `Zwischen den hohen Tannen entdeckte er eine seltsame Spur. Sie schien etwas mit „${wishKeyword}“ zu tun zu haben.`
          : `Ein leiser Wind raschelte im Moos, und etwas silbern Schimmerndes lockte ihn tiefer zwischen die Bäume.`);
      summary = `Kunibert ist aus dem Gasthaus aufgebrochen, mit dem Kutscher gefahren und steht am Waldrand.`;
      threads = wishKeyword ? `Die Spur zu „${wishKeyword}“ im Wald ergründen.` : `Das Schimmern im Wald erkunden.`;
      hook = `Kunibert betritt den Pfad zur Hexe.`;
    } else if (phase === 'weg') {
      text =
        `Kunibert ging vorsichtig in den düsteren Wald hinein. Tropfen perlten von den Farnen, und ` +
        `im Dickicht knackte ein Zweig. Dann sah er die Hütte der Hexe. Aus dem Schornstein stieg blauer Rauch.\n\n` +
        `Die Hexe stand an ihrem Topf und rührte. „Du gehst zum Drachen“, sagte sie, ohne aufzusehen. ` +
        `${variant.gift} „${variant.hint}“, sagte sie.\n\n` +
        `„Habt Dank“, sagte Kunibert und verbeugte sich. Er steckte ${variant.item} gut ein. ` +
        `Bald wurde der Weg steiler. Die Bäume wurden weniger, und die Felsen des Berges kamen näher.`;
      summary = `Die Hexe gab Kunibert ${variant.item} und sagte: „${variant.hint}“`;
      threads = `${variant.itemCap} der Hexe am Berg benutzen.`;
      hook = `Kunibert erreicht den Aufstieg zur Drachenhöhle.`;
    } else if (phase === 'middle') {
      text = `${MIDDLE_APPROACH} Er tastete nach seiner Tasche. ${variant.itemCap} war noch da.`;
      summary = `Kunibert traf am Berg auf den Drachen und merkte, dass er eine List braucht.`;
      threads = `${variant.itemCap} der Hexe im richtigen Moment benutzen.`;
      hook = `Kunibert überlegt sich eine List.`;
    } else if (phase === 'trick') {
      text = variant.trick;
      summary = `Kunibert überlistete den Drachen mit dem Geschenk der Hexe. Besiegt war der Drache nicht.`;
      threads = ``;
      hook = `Kunibert kehrt ins Dorf zurück.`;
    } else {
      text = FINALE_HOMEWARD;
    }

    const done = phase === 'finale';
    const updatedState: StoryState = {
      ...current,
      part,
      done,
      summary: done ? '' : summary,
      threads: done ? '' : threads,
      hook: done ? '' : hook,
      last: done ? '' : lastSentences(text),
      plan: done ? '' : plan,
      wish: done ? '' : current.wish,
      // Endet eine Folge von Claude mit der Brücke, merkt sich der Stand ihre Kernidee wie bei Claude
      // (dort: episode_motif oder Plan), damit die nächste Folge etwas anderes erfindet.
      recent: done && current.plan
        ? rememberMotif(current.recent, current.plan.replace(PLAN_NOTE_HINT, '').replace(PLAN_NOTE_SILENT, ''))
        : current.recent,
      miss: 0,
      at: this.now().getTime(),
    };
    return this.storyResult(text, part, updatedState, undefined, { before: { ...current }, heard: '' });
  }

  private synthesizeWav(text: string, kind: string): Buffer {
    const rate = config.audioSampleRate;
    // Generiert ein sanftes akustisches Bestätigungssignal / Glockenklang
    if (kind === 'hinweis') {
      return generateMelodyWav([523.25, 440], [0.3, 0.4], rate); // C5 -> A4 (sanftes Melodie-Signal)
    }
    if (kind === 'geschichte') {
      return generateMelodyWav([440, 554.37, 659.25], [0.25, 0.25, 0.5], rate); // A4 -> C#5 -> E5 (Erzähl-Fanfare)
    }
    return generateToneWav(523.25, 0.6, rate); // C5 Glockenton
  }
}
