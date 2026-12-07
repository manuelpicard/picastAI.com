// KI-Hinweis (Art. 50 KI-Verordnung, Versprechen Satz 8 „Es ist ehrlich“). Keine Rechtsberatung.
// Wortlaut: Claude Opus 5.5 am 07.12.2026 (Fable war bis 11.12.2026 gesperrt), vorläufig bis zur Hörprobe durch den Betreiber.
// Begründung und Prüfung: docs/Stimme.md, Abschnitt „KI-Hinweis: Wortlaut (07.12.2026)“.
//
// Regeln für jede Änderung: nur sagen, was wahr ist. Der Erzähler spricht, nie in der Ich-Form eines Freundes (Satz 4).
// Nicht behaupten, dass ein Mensch jede Folge gehört hat, solange Tage automatisch freigegeben werden.
// Kommen eigene Aufnahmen statt KI-Geräuschen auf die Karte, Text anpassen.

/** Gesprochen vom Erzähler am Anfang von Tag 1 (rund 15 s, höchstens 35 Wörter). Vertont, steht auf der Karte (Format 6), wird seit 07.12.2026, 17:44 nicht gesprochen (Wort des Betreibers). */
export const KI_HINWEIS_TAG_1 =
  "Bevor es losgeht: Die Stimme, die erzählt, hat ein Computer gemacht. Auch alle anderen Stimmen, die Geräusche und die Musik. Das nennt man KI. Die Geschichte hat ein Computer mit ausgedacht. Und nun zu Kunibert.";

/** Gesprochen vom Erzähler am Anfang jedes weiteren Tages (rund 6 s), immer gleich. Vertont, steht auf der Karte (Format 6), wird seit 07.12.2026, 17:44 nicht gesprochen (Wort des Betreibers). */
export const KI_HINWEIS_JEDER_TAG =
  "Die Stimmen, Geräusche und Musik hat ein Computer gemacht, die Geschichte hat er mit ausgedacht.";

/** Name der Textdatei im Ordner KUNIBERT der Speicherkarte. Die Firmware liest sie nicht. */
export const KI_HINWEIS_DATEINAME = "KI-HINWEIS.TXT";

/** Inhalt der Textdatei für Erwachsene. Die Karte ist offen (Versprechen Satz 7), Dateien werden kopiert. */
export const KI_HINWEIS_DATEI = [
  "Ritter Kunibert (picastAI.com) - Hinweis zu KI",
  "",
  "Diese Hörabenteuer sind mit künstlicher Intelligenz (KI) gemacht.",
  "Alle Stimmen sind mit KI von ElevenLabs erzeugt. Die Erzählerstimme ist eine fertige KI-Stimme aus der Stimmenbibliothek von ElevenLabs; die Stimmen der Figuren wurden dort am Computer neu gestaltet.",
  "Die Geräusche und die Musik sind größtenteils mit KI von ElevenLabs erzeugt; einzelne Geräusche berechnet ein eigenes Programm.",
  "Die Geschichten schreibt die KI Claude von Anthropic nach einem Plan von picastAI.com mit.",
  "Das Gerät selbst enthält keine KI, kein Mikrofon und keinen Internetzugang. Es spielt nur die Dateien dieser Speicherkarte ab und hört nicht zu.",
  "",
].join("\r\n");
