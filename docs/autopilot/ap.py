#!/usr/bin/env python3
"""Hilfsprogramm für den Wochen-Autopiloten (siehe README.md in diesem Ordner).

Es spart den Läufen Schritte und Nutzungslimit. Die Regeln stehen im Auftrag der
Läufe und in README.md; dieses Programm setzt sie nur um. Im Zweifel gilt der
Auftrag. Meldet das Programm einen Fehler, geht es von Hand mit `gh api` weiter.

Aufrufe im Repo-Ordner:
  python3 docs/autopilot/ap.py fahrplan <Rolle>            arbeitet dieser Lauf (Fahrplan, Wochenbudget)?
  python3 docs/autopilot/ap.py lage                        die Lage in wenigen Zeilen
  python3 docs/autopilot/ap.py status <PR> <Wert>          in-arbeit | fertig | "blockiert: <Grund>"
  python3 docs/autopilot/ap.py mergen <PR>                 prüfen, auf Checks warten, mergen
  python3 docs/autopilot/ap.py lauf <Rolle> start|ende ["<Ergebnis>"]
  python3 docs/autopilot/ap.py bericht <Datei>             Bericht ins Issue (ohne Projects)
  python3 docs/autopilot/ap.py schalter [aus|abgleich|an]  Autopilot aus- und anschalten (nur im Chat mit dem Betreiber)
  python3 docs/autopilot/ap.py notbremse [stand|loesen]    Notbremse ansehen oder lösen (lösen nur im Chat mit dem Betreiber)

Rückgabe von `fahrplan`: 0 arbeiten, 10 Pause (auch wenn der Autopilot aus ist).
Rückgabe von `lauf … start`: 0 eingetragen, 10 Pause (ein anderer Lauf arbeitet noch an der Werkstatt, oder der Lauf
gehört in die alte Woche).
Rückgabe von `mergen`: 0 gemergt, 1 rot, 2 läuft noch, 3 erst main einmergen,
4 nicht erlaubt, 5 gemergt, aber main danach rot. Sonst: 0 gut, 1 Fehler.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import time
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

REPO = "manuelpicard/picastAI.com"
EIGENTUEMER = "manuelpicard"
BRANCH_PRAEFIX = "claude/autopilot-"
PFLICHT_CHECKS = ("test", "pi-audio", "firestore-emulator", "pi-installer", "caddy")
GUTE_ERGEBNISSE = {"success", "skipped", "neutral"}
BERLIN = ZoneInfo("Europe/Berlin")
WOCHENTAGE = ("Mo", "Di", "Mi", "Do", "Fr", "Sa", "So")
VERWAIST_NACH = timedelta(minutes=60)
PLANUNG_UEBERFAELLIG = timedelta(hours=30)
PRUEFUNG_UEBERFAELLIG = timedelta(hours=36)
# So weit zurück sucht `lage` gemergte PRs ohne „Autopilot-Prüfung“ (N1122-1808-a). Überfällig sind sie
# ab PRUEFUNG_UEBERFAELLIG, ohne Obergrenze im Auftrag; 7 Tage decken auch eine Woche ohne Prüfläufe ab.
PRUEFUNG_ZEITRAUM = timedelta(days=7)
FAHRPLAN_TOLERANZ_MIN = 120
# Neustart des Wochenlimits: Wochentag (Mo = 0), Stunde, Minute (Europe/Berlin). Standard Fr 08:00;
# main() liest die Zeile „Neustart des Wochenlimits: So 17:30“ aus fahrplan.md.
NEUSTART = (4, 8, 0)
ENDSPURT_DAUER = timedelta(hours=25)
# Schlussrunde (seit 15.12.2026, Wort des Betreibers): Vor dem Neustart bremsen weder Wochenbudget noch Notbremse.
# Seit 18.12.2026 (Wort des Betreibers: „das wochenlimit sollte immer aufgebraucht werden“) zehn Stunden statt zwei
# (Do 22:00 bis Fr 07:59): Prüfen 23:23, Bauen 01:37, 04:37 und 06:37 verbrauchen, was übrig ist.
SCHLUSSRUNDE_DAUER = timedelta(hours=10)
# Läufe, die in der Schlussrunde am Wochenlimit hängen bleiben, wachen beim Neustart von selbst wieder auf (Fr 25.12.2026,
# 08:02 bis 08:06: vier Läufe). So lange nach dem Neustart gilt ein Lauf ohne eigenen Start als einer von ihnen.
NACH_DEM_NEUSTART = timedelta(hours=2)
# Ziel für die Arbeitsliste: Darüber entstehen neue Punkte nur noch für Prio 1 und 2 (Regeln in backlog.md).
LISTE_ZIEL = 80
ISSUE_BERICHTE = "Wochen-Autopilot: Berichte"
ISSUE_LAEUFE = "Wochen-Autopilot: Laufprotokoll"
ISSUE_SCHALTER = "Wochen-Autopilot: Schalter"
SCHALTER_TITEL = "[Autopilot Schalter"   # PRs mit diesem Titelanfang darf `mergen` auch mergen, wenn der Autopilot aus ist
ORDNER = Path(__file__).resolve().parent
ARBEITSLISTE = ORDNER / "backlog.md"
# Erledigte, verworfene und ruhende Punkte (seit Fassung 9). `lage` liest sie nur für „Nach …“.
ARCHIV = ORDNER / "backlog-archiv.md"
STAFFEL_PLAN = ORDNER.parent / "Abenteuer-Staffel-1.md"
# Mehrere Staffeln (seit 07.12.2026, Punkt N1205-1300-a): Der Plan jeder Staffel steht in docs/Abenteuer-Staffel-<n>.md.
# Die Werkstatt arbeitet an der ersten Staffel, die noch nicht fertig ist (alle Tage überarbeitet, Spielprobe erledigt).
# So darf das Gerüst der nächsten Staffel schon dastehen, während die Folgen davor entstehen (seit 22.12.2026). Nach Staffel 5
# (Epilog mit drei Tagen, Wort des Betreibers, 11.12.2026, 13:27) endet sie (Auftrag, Abschnitt 6).
PLAN_NAME_RE = re.compile(r"^Abenteuer-Staffel-([1-9]\d*)\.md$")
LETZTE_STAFFEL = 5
WERKZEUGE_PUNKT = "N1205-1300-a"   # Werkzeuge für mehrere Staffeln: vor Station 4 erledigt
# Auftrag und Kopf der Läufe ändert nur Claude im Chat auf das Wort des Betreibers. `mergen` mergt einen PR,
# der eine dieser Dateien ändert, nur mit --chat. So schreibt sich kein Lauf seinen Auftrag selbst um.
NUR_IM_CHAT = ("docs/autopilot/auftrag.md", "docs/autopilot/kopf.md")
FAHRPLAN = ORDNER / "fahrplan.md"


class GhFehler(RuntimeError):
    """`gh api` ist gescheitert."""


# ---------------------------------------------------------------- Zeit

def jetzt() -> datetime:
    return datetime.now(timezone.utc)


def iso(text: str | None) -> datetime | None:
    if not text:
        return None
    return datetime.fromisoformat(text.replace("Z", "+00:00"))


def berlin(zeit: datetime) -> str:
    b = zeit.astimezone(BERLIN)
    return f"{WOCHENTAGE[b.weekday()]} {b:%d.%m. %H:%M}"


def zeitpunkt_text(zeit: datetime) -> str:
    b = zeit.astimezone(BERLIN)
    return f"{WOCHENTAGE[b.weekday()]} {b:%H:%M}"


def in_schlussrunde(zeit: datetime) -> bool:
    """True in den letzten SCHLUSSRUNDE_DAUER vor dem Neustart des Wochenlimits."""
    b = zeit.astimezone(BERLIN)
    return b >= wochenbeginn(b) + timedelta(days=7) - SCHLUSSRUNDE_DAUER


def phase(zeit: datetime) -> tuple[str, str]:
    """Wochenphase: Endspurt in den letzten 25 Stunden vor dem Neustart des Wochenlimits, sonst Wochenmodus."""
    b = zeit.astimezone(BERLIN)
    beginn = wochenbeginn(b)
    endspurt = endspurt_beginn(beginn)
    if b >= endspurt:
        ende = beginn + timedelta(days=7) - timedelta(minutes=1)
        return "Endspurt", f"weiter, solange das Wochenbudget reicht (bis {zeitpunkt_text(ende)})"
    return "Wochenmodus", f"ein Punkt oder ein Bündel je Lauf (Endspurt ab {zeitpunkt_text(endspurt)})"


# ---------------------------------------------------------------- Status-Zeile

STATUS_RE = re.compile(r"^\s*Status:\s*(in Arbeit|fertig|blockiert)\b\s*(?:\((.*)\))?", re.IGNORECASE)
STATUS_ZEILE_RE = re.compile(r"^\s*Status:", re.IGNORECASE)
ZEIT_RE = re.compile(r"(\d{1,2})\.(\d{1,2})\.(\d{2,4})?\s*,?\s*(\d{1,2}):(\d{2})")


@dataclass
class Status:
    art: str  # "in Arbeit", "fertig", "blockiert" oder "ohne"
    zeit: datetime | None = None
    grund: str = ""


def zeit_aus(text: str, bezug: datetime) -> datetime | None:
    """Liest „TT.MM. HH:MM“ (Europe/Berlin). Ohne Jahr gilt das Jahr von `bezug`."""
    treffer = ZEIT_RE.search(text or "")
    if not treffer:
        return None
    tag, monat, jahr, stunde, minute = treffer.groups()
    b = bezug.astimezone(BERLIN)
    j = int(jahr) if jahr else b.year
    if jahr and j < 100:
        j += 2000
    try:
        zeit = datetime(j, int(monat), int(tag), int(stunde), int(minute), tzinfo=BERLIN)
    except ValueError:
        return None
    if not jahr and zeit - b > timedelta(days=1):
        zeit = zeit.replace(year=j - 1)
    return zeit


def lies_status(text: str | None, bezug: datetime) -> Status:
    erste = (text or "").split("\n", 1)[0].strip()
    treffer = STATUS_RE.match(erste)
    if not treffer:
        return Status("ohne")
    art = {"in arbeit": "in Arbeit", "fertig": "fertig", "blockiert": "blockiert"}[treffer.group(1).lower()]
    klammer = (treffer.group(2) or "").strip()
    if art == "in Arbeit":
        return Status(art, zeit=zeit_aus(klammer, bezug))
    if art == "blockiert":
        return Status(art, grund=klammer)
    return Status(art)


def status_zeile(art: str, zeit: datetime, grund: str = "") -> str:
    if art == "in Arbeit":
        return f"Status: in Arbeit ({zeit.astimezone(BERLIN):%d.%m. %H:%M})"
    if art == "fertig":
        return "Status: fertig"
    if art == "blockiert":
        return f"Status: blockiert ({grund.strip() or 'ohne Grund'})"
    raise ValueError(art)


def setze_status(text: str | None, zeile: str) -> str:
    """Ersetzt die erste Zeile, wenn sie eine Status-Zeile ist; sonst kommt die Zeile davor."""
    text = text or ""
    erste, trenner, rest = text.partition("\n")
    if STATUS_ZEILE_RE.match(erste):
        return zeile + trenner + rest
    return zeile + ("\n\n" + text if text else "")


# ---------------------------------------------------------------- PRs

def ist_autopilot_titel(titel: str | None) -> bool:
    return "[autopilot" in (titel or "").lower()


def ist_aus_dem_repo(pr: dict) -> bool:
    """Branch in diesem Repo (kein Fork), angelegt vom Eigentümer: ein Lauf des Autopiloten oder Claude im Chat."""
    repo = ((pr.get("head") or {}).get("repo") or {}).get("full_name") or ""
    return repo.lower() == REPO.lower() and ((pr.get("user") or {}).get("login") or "") == EIGENTUEMER


def ist_eigen(pr: dict) -> bool:
    """Nur PRs aus diesem Repo, Branch claude/autopilot-…, angelegt vom Eigentümer."""
    return (
        ist_autopilot_titel(pr.get("title"))
        and ist_aus_dem_repo(pr)
        and ((pr.get("head") or {}).get("ref") or "").startswith(BRANCH_PRAEFIX)
    )


def belegt_station(pr: dict, kategorie: str) -> bool:
    """Belegt der Titel dieses offenen PRs Tage und Stationen der Werkstatt? Auch ein PR aus dem Chat („andere“) tut es,
    ein PR aus einem Fork nie (das Repo ist öffentlich), ein verwaister nicht: Den übernimmt der nächste Lauf."""
    return ist_aus_dem_repo(pr) and kategorie not in ("fremd", "verwaist")


def belegte_ids(titel: str | None) -> list[str]:
    treffer = re.search(r"\[Autopilot\s+([^\]]+)\]", titel or "", re.IGNORECASE)
    return treffer.group(1).split() if treffer else []


def kurz(text: str | None, laenge: int = 70) -> str:
    text = " ".join((text or "").split())
    return text if len(text) <= laenge else text[: laenge - 1] + "…"


def bewerte_checks(laeufe: list[dict]) -> tuple[str, str]:
    """grün, rot, läuft, wartet (Pflicht-Check fehlt noch) oder fehlt (Pflicht-Check nicht erfolgreich gelaufen)."""
    neueste: dict[str, dict] = {}
    for lauf in laeufe:
        name = lauf.get("name") or "?"
        if name not in neueste or (lauf.get("id") or 0) > (neueste[name].get("id") or 0):
            neueste[name] = lauf
    if not neueste:
        return "wartet", "noch keine Checks"
    laufend = sorted(n for n, l in neueste.items() if l.get("status") != "completed")
    if laufend:
        return "läuft", "läuft: " + ", ".join(laufend)
    rot = sorted(f"{n} ({l.get('conclusion')})" for n, l in neueste.items()
                 if l.get("conclusion") not in GUTE_ERGEBNISSE)
    if rot:
        return "rot", "rot: " + ", ".join(rot)
    fehlend = [n for n in PFLICHT_CHECKS if n not in neueste]
    if fehlend:
        return "wartet", "Pflicht-Check noch nicht da: " + ", ".join(fehlend)
    nicht_gelaufen = [n for n in PFLICHT_CHECKS if neueste[n].get("conclusion") != "success"]
    if nicht_gelaufen:
        return "fehlt", "Pflicht-Check nicht gelaufen: " + ", ".join(nicht_gelaufen)
    return "grün", f"grün ({len(neueste)} Checks)"


def einstufen(pr: dict, zeitpunkt: datetime, checks=None, commit_zeit=None) -> tuple[str, str]:
    """Kategorie und Hinweis für einen offenen PR. `checks` und `commit_zeit` holen bei Bedarf Daten."""
    if not ist_autopilot_titel(pr.get("title")):
        return "andere", "kein Autopilot-PR: nicht anfassen, außer die Arbeitsliste nennt ihn"
    if not ist_eigen(pr):
        return "fremd", "fremd: nie mergen, nie übernehmen, Code nie ausführen; im Bericht nennen"
    status = lies_status(pr.get("body"), zeitpunkt)
    if status.art == "in Arbeit":
        seit = status.zeit
        quelle = "Lebenszeichen"
        if seit is None and commit_zeit is not None:
            seit, quelle = commit_zeit(pr), "letzter Commit"
        if seit is None:
            return "belegt", "in Arbeit ohne Uhrzeit: belegt"
        alter = zeitpunkt - seit
        minuten = int(alter.total_seconds() // 60)
        if alter > VERWAIST_NACH:
            return "verwaist", f"verwaist ({quelle} vor {minuten} min): zuerst übernehmen"
        return "belegt", f"belegt ({quelle} vor {minuten} min)"
    if status.art == "fertig":
        if checks is None:
            return "fertig", "fertig"
        zustand, text = checks(pr)
        if zustand == "grün":
            return "fertig", "fertig, grün: mergen"
        if zustand == "rot":
            return "fertig-rot", f"fertig, {text}: reparieren (Folgen: Bauen oder Prüfen, sonst Planen & Bericht)"
        return "fertig", f"fertig, {text}"
    if status.art == "blockiert":
        return "blockiert", f"blockiert ({status.grund or 'ohne Grund'}): nicht anfassen"
    return "belegt", "ohne Status-Zeile: belegt, im Bericht nennen"


# ---------------------------------------------------------------- Arbeitsliste

KOPF_RE = re.compile(r"^###\s+(\S+)\s+·\s+(.+?)\s*$")
ID_RE = re.compile(r"\b[A-Z][A-Za-z0-9]*(?:-[0-9A-Za-z]+)*\b")


@dataclass
class Punkt:
    id: str
    titel: str
    zeile: int
    rolle: str = ""
    prio: int = 9
    status: str = ""
    nach: list[str] = field(default_factory=list)

    @property
    def erledigt(self) -> bool:
        return self.status.startswith(("erledigt", "verworfen"))

    @property
    def offen(self) -> bool:
        return self.status.startswith("offen")


def lies_arbeitsliste(text: str) -> list[Punkt]:
    punkte: list[Punkt] = []
    aktuell: Punkt | None = None
    for nummer, zeile in enumerate(text.splitlines(), 1):
        kopf = KOPF_RE.match(zeile)
        if kopf:
            aktuell = Punkt(kopf.group(1), kopf.group(2), nummer)
            punkte.append(aktuell)
            continue
        if aktuell is None or aktuell.rolle or not zeile.startswith("- Rolle:"):
            continue
        for teil in (t.strip() for t in zeile[2:].split(" · ")):
            schluessel, _, wert = teil.partition(":")
            if schluessel == "Rolle":
                aktuell.rolle = wert.strip()
            elif schluessel == "Prio":
                zahl = re.match(r"\s*(\d+)", wert)
                aktuell.prio = int(zahl.group(1)) if zahl else 9
            elif schluessel == "Status":
                aktuell.status = wert.strip()
            elif teil.startswith("Nach "):
                aktuell.nach = ID_RE.findall(teil[5:])
    return punkte


def listen_hinweis(offen: int) -> str:
    """Hinweis zur Größe der Arbeitsliste für `lage`."""
    if offen > LISTE_ZIEL:
        return (f"über dem Ziel von {LISTE_ZIEL}: neue Punkte nur für Prio 1 und 2, Kleines in den PR-Bericht, "
                "Verwandtes an einen offenen Punkt anhängen")
    return f"im Ziel (höchstens {LISTE_ZIEL})"


def freie_punkte(punkte: list[Punkt], belegt: set[str], archiv: list[Punkt] | None = None) -> list[Punkt]:
    """Offen, nicht belegt, „Nach …“ erfüllt; sortiert nach Prio, dann Position. Für „Nach …“ zählen auch
    die Punkte im Archiv (backlog-archiv.md); steht eine ID in beiden Dateien, gilt die Arbeitsliste."""
    nach_id = {p.id: p for p in (archiv or [])}
    nach_id.update({p.id: p for p in punkte})
    frei = []
    for punkt in punkte:
        if not punkt.offen or punkt.id in belegt:
            continue
        if any(not (nach_id.get(n) and nach_id[n].erledigt) for n in punkt.nach):
            continue
        frei.append(punkt)
    return sorted(frei, key=lambda p: (p.prio, p.zeile))


# ---------------------------------------------------------------- Fahrplan

TAG_ZEILE_RE = re.compile(r"^\|\s*(\d+)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*$", re.MULTILINE)


def lies_tage(text: str) -> list[tuple[int, str, str]]:
    """Die Tabelle „Die Tage“ im Plan der Staffel: (Tag, Folge, Stand)."""
    return [(int(m.group(1)), m.group(2), m.group(3)) for m in TAG_ZEILE_RE.finditer(text)]


def tag_fertig(stand: str) -> bool:
    """Fertig ist ein Tag nur mit „überarbeitet“. Jeder andere Stand (offen, Entwurf) ist es nicht, und einer mit
    „in Arbeit“ auch nicht: An dem Tag schreibt gerade Claude im Chat (Auftrag, Abschnitt 6)."""
    return stand.lower().startswith("überarbeitet") and "in arbeit" not in stand.lower()


WERKSTATT_RE = re.compile(r"^[ \t>*_-]*Werkstatt:[ \t*_]*(offen|ruht)\b[ \t]*(?:\((.*)\))?", re.IGNORECASE | re.MULTILINE)


def lies_werkstatt(text: str) -> tuple[bool, str]:
    """(ruht, Grund). Ruht die Werkstatt, arbeitet der Betreiber oder Claude im Chat selbst an den Folgen."""
    treffer = WERKSTATT_RE.search(text)
    if not treffer or treffer.group(1).lower() != "ruht":
        return False, ""
    return True, (treffer.group(2) or "").strip()


SPIELPROBE_RE = re.compile(r"^[ \t>*_-]*Spielprobe[ \t*_]*:[ \t*_]*(erledigt|offen)\b", re.IGNORECASE | re.MULTILINE)


def lies_spielprobe(text: str) -> bool:
    """Ist die Spielprobe der ganzen Staffel gemacht (Station 3)? Ihr PR setzt unter der Tabelle „Spielprobe: erledigt (…)“.

    Es zählt die letzte solche Zeile im Plan (die unter der Tabelle wird beim Setzen meist ans Ende geschrieben).
    """
    treffer = SPIELPROBE_RE.findall(text)
    return bool(treffer) and treffer[-1].lower() == "erledigt"


def staffel_plaene(ordner: Path | None = None) -> list[tuple[int, Path]]:
    """Die Pläne aller Staffeln (docs/Abenteuer-Staffel-<n>.md), aufsteigend nach Nummer."""
    ordner = ordner or STAFFEL_PLAN.parent
    if not ordner.is_dir():
        return []
    return sorted((int(t.group(1)), d) for d in ordner.iterdir() if (t := PLAN_NAME_RE.match(d.name)))


def aktuelle_staffel(plaene: list[tuple[int, Path]]) -> tuple[int, Path]:
    """Die erste Staffel, die noch nicht fertig ist. Sind alle fertig: die höchste (danach kommt Station 4).
    Ein Plan ohne lesbare Tabelle gilt als nicht fertig; so fällt er auf."""
    for nummer, plan in plaene:
        text = plan.read_text(encoding="utf-8")
        tage = lies_tage(text)
        if not tage or not lies_spielprobe(text) or not all(tag_fertig(stand) for _, _, stand in tage):
            return nummer, plan
    return plaene[-1]


# Dürfen Tage nebeneinander entstehen? In Fassung 20 (22. und 23.12.2026) ja, seit Fassung 21 wieder ein Tag nach dem
# anderen (Wort des Betreibers, 23.12.2026, 19:12). Auf True nur auf sein Wort, zusammen mit WERKSTATT_ZUGLEICH.
NEBENEINANDER = False

TAG_IM_TITEL_RE = re.compile(
    r"Staffel\s+(\d+)\s*[,:]\s*(Tage?\s+\d+(?:(?:\s*,\s*|\s+und\s+|\s+bis\s+|[-–])(?:Tage?\s+)?\d+)*)")


def belegte_tage(titel: str | None, staffel: int) -> set[int]:
    """Welche Tage einer Staffel nennt der Titel eines PR? „Staffel 2, Tag 4: Entwurf“, „Staffel 2, Tag 5 und 6“,
    „Staffel 2, Tag 4 bis 7“; auch „Staffel 2: Tag 4“, „Tag 5 und Tag 6“ und „Tag 4-7“."""
    tage: set[int] = set()
    for nummer, teil in TAG_IM_TITEL_RE.findall(titel or ""):
        if int(nummer) != staffel:
            continue
        for von, bis in re.findall(r"(\d+)(?:(?:\s+bis\s+|[-–])(?:Tage?\s+)?(\d+))?", teil):
            tage.update({int(von), *range(int(von), int(bis or von) + 1)})
    return tage


def belegte_stationen(titel: str | None, staffel: int) -> set[int]:
    """Belegt der Titel eines PR Station 3 oder 4 dieser Staffel? Station 3: „Staffel 2: Schlusslesung und Spielprobe“;
    nennt der Titel genau einen Tag dieser Staffel, ist die Schlusslesung des Tages gemeint (Station 2, seit Fassung 23 so benannt).
    Station 4 ist das Gerüst der nächsten Staffel: „Gerüst Staffel 3“, „Staffel 3: Gerüst …“ („Gerüst-Werkzeug“ zählt nicht)."""
    titel = titel or ""
    staffeln = {int(n) for n in re.findall(r"\bStaffel\s+(\d+)\b", titel)}
    stationen = set()
    if staffel in staffeln and re.search(r"\b(?:Spielprobe|Schlusslesung)\b", titel) and len(belegte_tage(titel, staffel)) != 1:
        stationen.add(3)
    if staffel + 1 in staffeln and re.search(r"\bGerüst\b(?!-)", titel):
        stationen.add(4)
    return stationen


def belegt_in(titel: list[str], staffel: int) -> tuple[set[int], set[int]]:
    """(belegte Tage, belegte Stationen 3 und 4) dieser Staffel laut den Titeln der offenen PRs."""
    return (set().union(*(belegte_tage(t, staffel) for t in titel)),
            set().union(*(belegte_stationen(t, staffel) for t in titel)))


def naechste_station(tage: list[tuple[int, str, str]], staffel: int = 1, spielprobe: bool = False,
                     werkzeuge: bool = False, belegt: frozenset[int] | set[int] = frozenset(),
                     stationen: frozenset[int] | set[int] = frozenset()) -> str:
    """Die nächste freie Station: erst jeden Entwurf überarbeiten, dann den nächsten Tag schreiben.

    Ob Tage nebeneinander entstehen dürfen, entscheidet NEBENEINANDER (`folgen_zeile`). Ein Tag ist belegt, wenn ein offener PR ihn im
    Titel nennt (`belegt`) oder seine Spalte „Stand“ „in Arbeit“ enthält (dann schreibt ihn Claude im Chat).
    Sind alle Tage überarbeitet: Station 3 (Spielprobe der ganzen Staffel), dann Station 4 (Gerüst der nächsten
    Staffel, erst wenn die Werkzeuge mehrere Staffeln kennen), bis Staffel 5 (Epilog) fertig ist (Auftrag, Abschnitt 6).
    Auch Station 3 und 4 belegt ein offener PR über seinen Titel (`stationen`, seit 23.12.2026).
    """
    sonst = ("Keine Station in dieser Staffel; steht darunter „VORZIEHEN“, nimmt der Lauf jene, sonst endet er" if NEBENEINANDER
             else "Kein neuer Tag: Ist der PR verwaist oder fertig und rot, macht der Lauf ihn fertig, sonst endet er")
    offen = [(tag, stand.lower()) for tag, _, stand in tage if not tag_fertig(stand)]
    frei = [(tag, stand) for tag, stand in offen if tag not in belegt and "in arbeit" not in stand]
    if offen and not frei:
        return ("keine frei: " + ", ".join(f"Tag {tag}" for tag, _ in offen)
                + f" in Arbeit (offener PR oder im Chat). {sonst}")
    for tag, stand in frei:
        if stand.startswith("entwurf"):
            return (f"Tag {tag}: Hörprobe und Überarbeitung (Station 2: der nächste Lauf der Geschichte, Bauen oder "
                    "Prüfen, nie der Lauf, der ihn schrieb; Wartezeit nach dem Merge des Entwurfs: Auftrag, Abschnitt 6)")
    for tag, stand in frei:
        if stand.startswith("offen"):
            return f"Tag {tag}: Entwurf (Station 1: der nächste Lauf der Geschichte, Bauen oder Prüfen)"
    if frei:
        return (f"keine frei: Den Stand von Tag {frei[0][0]} („{kurz(frei[0][1], 40)}“) kennt ap.py nicht; in der Tabelle "
                f"„Die Tage“ steht nur offen, Entwurf oder überarbeitet. {sonst}")
    if not spielprobe:
        if 3 in stationen:
            return f"keine frei: Station 3 (Schlusslesung und Spielprobe) ist in Arbeit (offener PR). {sonst}"
        return (f"Station 3: Spielprobe der ganzen Staffel {staffel} (ein Lauf der Geschichte, Bauen oder Prüfen; "
                "ihr PR, auch wenn sich an den Folgen nichts ändert, setzt unter der Tabelle die Zeile "
                "„Spielprobe: erledigt (PR #n, TT.MM.JJJJ)“; zuerst den PR anlegen, mit "
                f"„Staffel {staffel}: Schlusslesung und Spielprobe“ im Titel: Das belegt die Station)")
    if staffel >= LETZTE_STAFFEL:
        return (f"keine: Staffel {staffel} ist fertig geschrieben, die Werkstatt endet "
                "(eine weitere Staffel nur auf das Wort des Betreibers)")
    neu = staffel + 1
    if not werkzeuge:
        return (f"Station 4: Gerüst Staffel {neu}, aber erst wenn die Werkzeuge mehrere Staffeln kennen "
                f"(Punkt {WERKZEUGE_PUNKT} ist nicht erledigt): keine Station, im Bericht nennen")
    if 4 in stationen:
        return f"keine frei: Station 4 (Gerüst Staffel {neu}) ist in Arbeit (offener PR). {sonst}"
    return (f"Station 4: Gerüst Staffel {neu} (ein Lauf der Geschichte: Bauen; Grundlage docs/Kunibert-Bogen.md; "
            f"neu: docs/Abenteuer-Staffel-{neu}.md, docs/Abenteuer-Staffel-{neu}-Geruest.md, "
            f"abenteuer/staffel-{neu}.json, abenteuer/geruest-{neu}/; Tests: node --test abenteuer/geruest.test.mjs, "
            f"Zahlen: node abenteuer/geruest.mjs --staffel {neu}; zuerst den PR anlegen, mit „Gerüst Staffel {neu}“ im "
            "Titel: Das belegt die Station)")


def naechste_mit_freiem_tag(plaene: list[tuple[int, Path]], staffel: int, titel: list[str]) -> tuple[int, Path] | None:
    """Ist in der aktuellen Staffel nichts frei, zieht ein Lauf einen Tag der nächsten Staffel vor (seit 23.12.2026).

    Nur, wenn deren Gerüst schon steht (es gibt ihren Plan) und dort ein Tag frei ist. Gibt (Nummer, Plan) zurück.
    Sind alle Tage der aktuellen Staffel überarbeitet, geht ihre Station 3 vor; erst wenn ein PR sie belegt, wird vorgezogen.
    """
    def offene_tage(plan: Path) -> bool:
        return any(not tag_fertig(stand) for _, _, stand in lies_tage(plan.read_text(encoding="utf-8")))

    def frei(nummer: int, plan: Path) -> bool:
        tage = lies_tage(plan.read_text(encoding="utf-8"))
        return offene_tage(plan) and not naechste_station(
            tage, nummer, belegt=belegt_in(titel, nummer)[0]).startswith("keine frei")

    alle = dict(plaene)
    if staffel not in alle or frei(staffel, alle[staffel]):
        return None
    if not offene_tage(alle[staffel]) and 3 not in belegt_in(titel, staffel)[1]:
        return None   # alle Tage überarbeitet: Station 3 dieser Staffel ist dran, nicht die nächste Staffel
    return next(((n, plan) for n, plan in plaene if n > staffel and frei(n, plan)), None)


def folgen_zeile(text: str, staffel: int = 1, werkzeuge: bool = False,
                 ruht_anderswo: tuple[bool, str] | None = None, titel: list[str] | None = None) -> str:
    """Die Zeile „Folgen“ für `lage`. ruht_anderswo: ruht die Werkstatt laut dem Plan einer anderen Staffel?
    titel: die Titel der offenen PRs, die Tage und Stationen belegen."""
    tage = lies_tage(text)
    if not tage:
        return f"Folgen: Tabelle „Die Tage“ nicht gefunden (docs/Abenteuer-Staffel-{staffel}.md lesen)."
    stand = " · ".join(f"Tag {tag} {kurz(s, 28)}" for tag, _, s in tage)
    ruht, grund = lies_werkstatt(text)
    if not ruht and ruht_anderswo and ruht_anderswo[0]:
        ruht, grund = ruht_anderswo
    if ruht:
        return (f"Folgen (Staffel {staffel}): {stand}. WERKSTATT RUHT ({kurz(grund, 160) or 'ohne Grund'}): keine "
                "Station, kein Lauf ändert eine Folge; Befunde zu Folgen nur in den Prüf-Kommentar.")
    belegt, stationen = belegt_in(titel or [], staffel)
    besetzt = [] if NEBENEINANDER else [
        tag for tag, _, s in tage if not tag_fertig(s) and (tag in belegt or "in arbeit" in s.lower())]
    if besetzt:
        station = ("keine frei: " + ", ".join(f"Tag {tag}" for tag in besetzt) + " in Arbeit (offener PR oder im Chat), "
                   "und ein Tag entsteht nach dem anderen. Kein neuer Tag: Ist der PR verwaist oder fertig und rot, macht der Lauf ihn "
                   "fertig, sonst endet er")
    else:
        station = naechste_station(tage, staffel, lies_spielprobe(text), werkzeuge, belegt, stationen)
    return f"Folgen (Staffel {staffel}): {stand}. Nächste Station: {station}."


def werkzeuge_fertig() -> bool:
    """Kennen die Werkzeuge mehrere Staffeln? Ja, wenn der Punkt N1205-1300-a erledigt ist (Liste oder Archiv)."""
    punkte: list[Punkt] = []
    for datei in (ARBEITSLISTE, ARCHIV):
        if datei.exists():
            punkte += lies_arbeitsliste(datei.read_text(encoding="utf-8"))
    return any(p.id == WERKZEUGE_PUNKT and p.status.startswith("erledigt") for p in punkte)


ZEILE_FAHRPLAN_RE = re.compile(r"^\|\s*([^|]+?)\s*\|\s*(\d{1,2}):(\d{2})\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|")


def normale_rolle(rolle: str) -> str:
    rolle = " ".join(rolle.lower().replace("&", " und ").split())
    if rolle.startswith("planen"):
        return "planen"
    return rolle.split(" ")[0] if rolle else ""


def lies_fahrplan(text: str) -> list[tuple[str, int, str, str]]:
    """Zeilen (Rolle, Minute des Tages, Wochenmodus, Endspurt) aus der Tabelle in fahrplan.md."""
    zeilen = []
    for zeile in text.splitlines():
        treffer = ZEILE_FAHRPLAN_RE.match(zeile)
        if treffer and treffer.group(1).lower() != "rolle":
            rolle, stunde, minute, woche, endspurt = treffer.groups()
            zeilen.append((rolle.strip(), int(stunde) * 60 + int(minute), woche.strip(), endspurt.strip()))
    return zeilen


def entscheide_fahrplan(zeilen, rolle: str, zeitpunkt: datetime) -> tuple[bool, str]:
    """Sucht den Termin der Rolle, der am nächsten an der Startzeit liegt."""
    b = zeitpunkt.astimezone(BERLIN)
    jetzt_min = b.hour * 60 + b.minute
    name, _ = phase(zeitpunkt)
    beste = None
    for r, minute, woche, endspurt in zeilen:
        if normale_rolle(r) != normale_rolle(rolle):
            continue
        abstand = min((jetzt_min - minute) % 1440, (minute - jetzt_min) % 1440)
        if beste is None or abstand < beste[0]:
            beste = (abstand, r, minute, woche, endspurt)
    if beste is None or beste[0] > FAHRPLAN_TOLERANZ_MIN:
        return True, f"Fahrplan: kein Termin für „{rolle}“ nahe {b:%H:%M}; der Lauf arbeitet."
    _, r, minute, woche, endspurt = beste
    eintrag = endspurt if name == "Endspurt" else woche
    termin = f"{r} {minute // 60:02d}:{minute % 60:02d}"
    if eintrag.lower().startswith("pause"):
        return False, f"Fahrplan: {termin} im {name}: Pause. Lauf beenden."
    tage = re.findall(r"\b(Mo|Di|Mi|Do|Fr|Sa|So)\b", eintrag)
    heute = WOCHENTAGE[b.weekday()]
    if tage and heute not in tage:
        return False, f"Fahrplan: {termin} im {name}: heute ({heute}) Pause. Lauf beenden."
    return True, f"Fahrplan: {termin} im {name}: arbeiten ({phase(zeitpunkt)[1]})."


def termin_seit_neustart(zeilen, rolle: str, zeitpunkt: datetime) -> bool:
    """Lag seit dem Neustart des Wochenlimits schon ein Termin dieser Rolle? Rollen ohne Termin in der Tabelle: ja."""
    b = zeitpunkt.astimezone(BERLIN)
    minuten = [minute for r, minute, _, _ in zeilen if normale_rolle(r) == normale_rolle(rolle)]
    for minute in minuten:
        termin = b.replace(hour=minute // 60, minute=minute % 60, second=0, microsecond=0)
        if termin > b:
            termin -= timedelta(days=1)
        if termin >= wochenbeginn(b):
            return True
    return not minuten


def aus_alter_woche(zeilen, rolle: str, zeitpunkt: datetime, eigener_start: datetime | None = None) -> str:
    """Warum dieser Lauf nach dem Neustart des Wochenlimits nichts Neues beginnt, sonst „“ (Auftrag, Abschnitt 2,
    Schlussrunde: „Nach dem Neustart (Fr 08:00) beginnst du keinen neuen Punkt mehr, machst nur den laufenden fertig“).

    Bis zum ersten Termin der Rolle in der neuen Woche gehört ein Lauf in die alte, wenn sein Eintrag „Start“ vor dem
    Neustart liegt oder wenn er keinen hat und der Neustart höchstens NACH_DEM_NEUSTART her ist.
    """
    if termin_seit_neustart(zeilen, rolle, zeitpunkt):
        return ""
    beginn = wochenbeginn(zeitpunkt)
    if eigener_start:
        return (f"Dieser Lauf begann {berlin(eigener_start)}, vor dem Neustart des Wochenlimits ({berlin(beginn)}). Er macht "
                "nur fertig, was er schon angefangen hat, trägt sein Ende ein und beginnt nichts Neues"
                ) if eigener_start < beginn else ""
    if zeitpunkt - beginn < NACH_DEM_NEUSTART:
        return (f"Der Neustart des Wochenlimits war {berlin(beginn)}, und „{rolle}“ hatte seither keinen Termin: Dieser Lauf "
                "gehört in die alte Woche und beginnt nichts Neues")
    return ""


# ---------------------------------------------------------------- Wochenbudget

WOCHENBUDGET_RE = re.compile(r"^[ \t>*_-]*Wochenbudget\b[^:\n]*:[ \t*_]*(\d+)\s*Minuten", re.IGNORECASE | re.MULTILINE)
LAUF_ZEILE_RE = re.compile(r"^\s*(Start|Ende)\s*·\s*([^·\n]+?)\s*·([^·\n]*)")
GENANNTER_START_RE = re.compile(r"\(Start ((?:Mo|Di|Mi|Do|Fr|Sa|So) \d{2}\.\d{2}\. \d{2}:\d{2})\)")
# So kennzeichnet `lauf … ende` ein Ende, zu dem dieser Lauf nie einen Start eingetragen hat. Es zählt für keinen Lauf.
OHNE_START = "(ohne Start)"
# Steht seit 25.12.2026 am Ende jeder Start-Zeile: Daran findet ein Lauf seinen Start auch in einem neuen Container wieder.
KENNUNG_RE = re.compile(r"·\s*Kennung ([0-9a-f]{8})\s*$")
# `lauf … start` merkt sich hier die Uhrzeit seiner Zeile, `lauf … ende` nennt sie. Jeder Lauf hat seinen eigenen Container.
START_MERKER = Path(tempfile.gettempdir()) / "kunibert-autopilot-start.json"
# Diese Rollen zählen zum Verbrauch, je Minute mit ihrem Gewicht (Fassung 9, 04.12.2026): Bauen und Prüfen
# doppelt (Schätzwert aus der Zeit, als Fable schrieb; das Budget ist damit geeicht), Recherche einfach.
# Planen & Bericht zählt nicht mit. main() liest die Zeile „Gewichte im Wochenbudget: Bauen 2 ·
# Prüfen 2 · Recherche 1“ aus fahrplan.md; wer sie ändert, eicht das Budget neu.
# Gebremst werden Bauen und Prüfen (die Läufe der Geschichte); Recherche und Planen & Bericht laufen, wenn die
# Tabelle „arbeiten“ sagt.
GEWICHT = {"bauen": 2.0, "prüfen": 2.0, "recherche": 1.0}
GEBREMST = {"bauen", "prüfen"}
ABGEBROCHEN_MIN = 45       # ein Start ohne Ende zählt so viele Minuten
LAUF_HOECHSTENS_MIN = 240  # mehr zählt ein einzelner Lauf nicht
# Notbremse: Ein Lauf ohne Ende-Zeile gilt nach dieser Zeit als abgebrochen, bis er doch noch ein Ende meldet. Seit
# 22.12.2026 175 statt 150 Minuten: knapp unter dem Abstand von drei Stunden zwischen zwei Terminen. Wartet ein Lauf auf
# das 5-Stunden-Fenster, dauert er länger (22. und 23.12.2026: 381 und 351 Minuten).
ABBRUCH_NACH = timedelta(minutes=175)
WERKSTATT_ZUGLEICH = 1   # so viele Läufe „Bauen“ und „Prüfen“ dürfen zugleich arbeiten (Fassung 21; in Fassung 20 drei)
NOTBREMSE_GELOEST_RE = re.compile(r"^\s*Notbremse\s*·\s*gelöst\b", re.IGNORECASE)
GEWICHTE_RE = re.compile(r"^[ \t>*_-]*Gewichte im Wochenbudget\b[^:\n]*:[ \t*_]*(.+)$", re.IGNORECASE | re.MULTILINE)


def lies_gewichte(text: str) -> dict[str, float] | None:
    """Gewichte aus der Zeile „Gewichte im Wochenbudget: Bauen 2 · Prüfen 2 · Recherche 1“ in fahrplan.md.
    Nur vollständige, sinnvolle Zeilen zählen (alle drei Rollen, Werte von 0,1 bis 10); sonst None."""
    treffer = GEWICHTE_RE.search(text or "")
    if not treffer:
        return None
    gewichte: dict[str, float] = {}
    for rolle, zahl in re.findall(r"(Bauen|Prüfen|Recherche)\s+(\d+(?:[.,]\d+)?)", treffer.group(1), re.IGNORECASE):
        gewichte[rolle.lower()] = float(zahl.replace(",", "."))
    if set(gewichte) != {"bauen", "prüfen", "recherche"} or not all(0.1 <= g <= 10 for g in gewichte.values()):
        return None
    return gewichte


def lies_wochenbudget(text: str, zeitpunkt: datetime | None = None) -> int | None:
    """Minuten aus der Zeile „Wochenbudget für die ganze Woche: <n> Minuten“ in fahrplan.md, sonst None.

    Liegt `zeitpunkt` in einer Zeile „Wochenbudget befristet: <von> bis <bis> · <n> Minuten“, gilt deren Zahl. Nach dem
    Ende gilt von selbst wieder die erste Zeile."""
    if zeitpunkt:
        for von, bis, minuten in BEFRISTET_RE.findall(text or ""):
            raum = _zeitraum(von, bis)
            if raum and raum[0] <= zeitpunkt < raum[1] and int(minuten):
                return int(minuten)
    treffer = WOCHENBUDGET_RE.search(text or "")
    return int(treffer.group(1)) if treffer else None


NEUSTART_RE = re.compile(r"^[ \t>*_-]*Neustart des Wochenlimits\b[^:\n]*:[ \t*_]*(Mo|Di|Mi|Do|Fr|Sa|So)\s+(\d{1,2}):(\d{2})",
                         re.IGNORECASE | re.MULTILINE)


def lies_neustart(text: str) -> tuple[int, int, int] | None:
    """(Wochentag, Stunde, Minute) aus der Zeile „Neustart des Wochenlimits: So 17:30“, sonst None."""
    treffer = NEUSTART_RE.search(text or "")
    if not treffer:
        return None
    tag = WOCHENTAGE.index(treffer.group(1).capitalize())
    stunde, minute = int(treffer.group(2)), int(treffer.group(3))
    return (tag, stunde, minute) if stunde < 24 and minute < 60 else None


def wochenbeginn(zeit: datetime) -> datetime:
    """Letzter Neustart des Wochenlimits (Europe/Berlin) vor `zeit`."""
    tag, stunde, minute = NEUSTART
    b = zeit.astimezone(BERLIN)
    beginn = (b - timedelta(days=(b.weekday() - tag) % 7)).replace(hour=stunde, minute=minute, second=0, microsecond=0)
    if beginn > b:
        beginn -= timedelta(days=7)
    return beginn


def endspurt_beginn(beginn: datetime) -> datetime:
    """Beginn des Endspurts: 25 Stunden vor dem nächsten Neustart (Uhrzeit Europe/Berlin)."""
    return beginn + timedelta(days=7) - ENDSPURT_DAUER


ZEITRAUM = r"(\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}) bis (\d{2}\.\d{2}\.\d{4} \d{2}:\d{2})"
AKTION_RE = re.compile(r"^Nutzung zählt anders: " + ZEITRAUM + r" · mal (\d+(?:[.,]\d+)?)[ \t]*$", re.MULTILINE)
OHNE_BREMSE_RE = re.compile(r"^Ohne Bremse: " + ZEITRAUM + r"[ \t]*$", re.MULTILINE)
BEFRISTET_RE = re.compile(r"^Wochenbudget befristet: " + ZEITRAUM + r" · (\d+) Minuten[ \t]*$", re.MULTILINE)
# Zeiträume, in denen eine Minute anders zählt (Aktionen von Anthropic): (von, bis, Faktor). main() liest sie aus fahrplan.md.
AKTIONEN: list[tuple[datetime, datetime, float]] = []


def _zeitraum(von: str, bis: str) -> tuple[datetime, datetime] | None:
    try:
        a, e = (datetime.strptime(t, "%d.%m.%Y %H:%M").replace(tzinfo=BERLIN) for t in (von, bis))
    except ValueError:
        return None
    return (a, e) if a < e else None


def lies_aktionen(text: str) -> list[tuple[datetime, datetime, float]]:
    """Zeilen „Nutzung zählt anders: 21.12.2026 20:00 bis 04.01.2027 01:00 · mal 0,5“ in fahrplan.md (Europe/Berlin)."""
    aktionen = []
    for von, bis, faktor in AKTION_RE.findall(text or ""):
        raum, zahl = _zeitraum(von, bis), float(faktor.replace(",", "."))
        if raum and 0.1 <= zahl <= 10:
            aktionen.append((*raum, zahl))
    return aktionen


def aktionsfaktor(start: datetime) -> float:
    """Faktor für einen Lauf, der um `start` begann (außerhalb jeder Aktion 1)."""
    for von, bis, faktor in AKTIONEN:
        if von <= start < bis:
            return faktor
    return 1.0


def ohne_bremse_bis(text: str, zeitpunkt: datetime) -> datetime | None:
    """Ende des Zeitraums „Ohne Bremse: … bis …“ in fahrplan.md, in dem `zeitpunkt` liegt, sonst None."""
    for von, bis in OHNE_BREMSE_RE.findall(text or ""):
        raum = _zeitraum(von, bis)
        if raum and raum[0] <= zeitpunkt < raum[1]:
            return raum[1]
    return None


@dataclass
class Lauf:
    """Ein Lauf laut Laufprotokoll. `ende` ist None, solange er keine Ende-Zeile hat (er arbeitet noch oder brach ab).
    `uhrzeit` steht so in der Start-Zeile („Mi 23.12. 12:21“)."""
    start: datetime
    name: str
    uhrzeit: str = ""
    ende: datetime | None = None
    kennung: str = ""

    @property
    def rolle(self) -> str:
        return normale_rolle(self.name)


def lies_laeufe(eintraege: list[dict]) -> list[Lauf]:
    """Ordnet im Laufprotokoll jedes „Ende · Rolle · …“ einem „Start · Rolle · …“ zu; der älteste Lauf zuerst.

    Seit Fassung 20 (22.12.2026) laufen mehrere Läufe derselben Rolle zugleich. Seit 23.12.2026 nennt das Ende darum
    seinen Start: „Ende · Bauen · Mi 23.12. 14:32 (Start Mi 23.12. 12:21) · …“. Liegt der vor den Einträgen (Neustart
    der Woche), zählt das Ende nicht; „(ohne Start)“ (seit 25.12.2026) zählt auch nicht. Fehlt die Angabe (ältere
    Einträge, von Hand geschrieben), gilt die beste Vermutung, Starts ohne Kennung zuerst: der älteste offene Start, der noch keine ABBRUCH_NACH alt ist, sonst der jüngste ältere (ein Lauf, der auf
    das 5-Stunden-Fenster wartet, endet auch nach sechs Stunden noch). Starts vor „Notbremse · gelöst“ kommen zuletzt.
    """
    laeufe: list[Lauf] = []
    enden: list[tuple[datetime, str, str]] = []   # (Zeit, Rolle, genannter Start oder „“)
    geloest: list[datetime] = []
    for eintrag in sorted(eintraege, key=lambda e: e.get("created_at") or ""):
        erste = (eintrag.get("body") or "").split("\n", 1)[0]
        zeit = iso(eintrag.get("created_at"))
        treffer = LAUF_ZEILE_RE.match(erste)
        if zeit and NOTBREMSE_GELOEST_RE.match(erste):
            geloest.append(zeit)
        if not treffer or not zeit:
            continue
        art, name, uhrzeit = treffer.group(1).lower(), treffer.group(2).strip(), treffer.group(3).strip()
        if art == "start":
            marke = KENNUNG_RE.search(erste)
            lauf = Lauf(zeit, name, uhrzeit, kennung=marke.group(1) if marke else "")
            doppelt = lauf.kennung and any((l.rolle, l.uhrzeit, l.kennung) == (lauf.rolle, uhrzeit, lauf.kennung) for l in laeufe)
            if not doppelt:   # dieselbe Zeile noch einmal: Der erste Eintrag kam an, nur die Antwort von GitHub fehlte
                laeufe.append(lauf)
        elif OHNE_START not in uhrzeit:
            genannt = GENANNTER_START_RE.search(uhrzeit)
            enden.append((zeit, normale_rolle(name), genannt.group(1) if genannt else ""))
    for zeit, rolle, genannt in enden:
        lauf = next((l for l in laeufe if genannt and l.rolle == rolle and l.uhrzeit == genannt and l.ende is None), None)
        if lauf:
            lauf.ende = zeit
    for zeit, rolle, genannt in enden:
        if genannt:
            continue
        offen = [l for l in laeufe if l.ende is None and l.rolle == rolle and l.start <= zeit]
        offen = [l for l in offen if not l.kennung] or offen
        zuletzt_geloest = max((g for g in geloest if g <= zeit), default=None)
        offen = [l for l in offen if zuletzt_geloest is None or l.start >= zuletzt_geloest] or offen
        frisch = [l for l in offen if zeit - l.start <= ABBRUCH_NACH]
        if offen:
            (frisch[0] if frisch else offen[-1]).ende = zeit
    return laeufe


def wochenverbrauch(eintraege: list[dict], beginn: datetime, bis: datetime, zeitpunkt: datetime) -> float:
    """Gewichtete Minuten der Läufe, die zwischen `beginn` und `bis` gestartet sind.

    Grundlage sind die Kommentare im Laufprotokoll („Start · Rolle · …“ und „Ende · Rolle · …“) mit
    ihrer Zeit `created_at`. Ein Start ohne Ende zählt ABGEBROCHEN_MIN Minuten (läuft er noch, die Zeit
    seit dem Start, höchstens ABGEBROCHEN_MIN). In einer Aktion (AKTIONEN) zählt der Lauf mit deren Faktor;
    es gilt die Zeit des Starts.
    """
    summe = 0.0
    for lauf in lies_laeufe(eintraege):
        if lauf.rolle not in GEWICHT or not beginn <= lauf.start < bis:
            continue
        minuten = ((lauf.ende or zeitpunkt) - lauf.start).total_seconds() / 60
        hoechstens = LAUF_HOECHSTENS_MIN if lauf.ende else ABGEBROCHEN_MIN
        summe += aktionsfaktor(lauf.start) * GEWICHT[lauf.rolle] * max(0.0, min(minuten, hoechstens))
    return summe


def taktung(verbrauch: float, budget: int, beginn: datetime, bis: datetime,
            zeitpunkt: datetime) -> tuple[bool, float]:
    """Das Budget wächst gleichmäßig von `beginn` bis `bis`. Ein Lauf arbeitet, solange der Verbrauch
    unter dem bis jetzt erlaubten Anteil liegt. Gibt (arbeiten, erlaubte Minuten) zurück."""
    gesamt = (bis.astimezone(timezone.utc) - beginn.astimezone(timezone.utc)).total_seconds()
    vergangen = (zeitpunkt.astimezone(timezone.utc) - beginn.astimezone(timezone.utc)).total_seconds()
    anteil = min(1.0, max(0.0, vergangen / gesamt)) if gesamt > 0 else 1.0
    erlaubt = budget * anteil
    return verbrauch < erlaubt, erlaubt


def abbrueche(eintraege: list[dict], beginn: datetime, bis: datetime, zeitpunkt: datetime) -> list[tuple[datetime, str]]:
    """Läufe, die zwischen `beginn` und `bis` gestartet sind und kein Ende gemeldet haben:
    (Startzeit, Rolle), der älteste zuerst. Meist hat das Nutzungslimit sie abgebrochen.

    Ein Start ohne Ende gilt als abgebrochen, wenn er älter als ABBRUCH_NACH ist. Startet dieselbe Rolle danach neu,
    heißt das seit Fassung 20 nichts mehr: Es dürfen mehrere zugleich arbeiten. Meldet der Lauf doch noch ein Ende,
    gilt er nicht mehr als abgebrochen. Ein Eintrag „Notbremse · gelöst“ (nur Claude im Chat) hebt alle Abbrüche davor auf.
    """
    geloest = [zeit for eintrag in eintraege if (zeit := iso(eintrag.get("created_at")))
               and NOTBREMSE_GELOEST_RE.match((eintrag.get("body") or "").split("\n", 1)[0])]
    ab = max(geloest, default=beginn)
    return [(lauf.start, lauf.name) for lauf in lies_laeufe(eintraege)
            if lauf.ende is None and beginn <= lauf.start < bis and lauf.start >= ab
            and zeitpunkt - lauf.start > ABBRUCH_NACH]


def wochenbericht_da(seit_neustart: list[dict]) -> bool:
    """Ist seit dem Neustart ein Lauf „Planen & Bericht“ gestartet und fertig geworden? Meldet ein Lauf der alten Woche
    erst danach sein Ende, zählt er nicht: Er hat keinen Wochenbericht geschrieben."""
    return any(lauf.rolle == "planen" and lauf.ende for lauf in lies_laeufe(seit_neustart))


def laufende_werkstatt(eintraege: list[dict], zeitpunkt: datetime) -> list[tuple[datetime, str]]:
    """Die Läufe „Bauen“ und „Prüfen“, die gestartet sind, noch kein Ende gemeldet haben und nicht als abgebrochen
    gelten, der älteste zuerst. Welches Ende zu welchem Start gehört, sagt `lies_laeufe`.

    In Fassung 20 (22. und 23.12.2026) durften mehrere Läufe zugleich arbeiten, jeder an einem anderen Tag (den Tag
    belegt der offene PR); seit Fassung 21 wieder nur einer. Mehr als WERKSTATT_ZUGLEICH lässt `lauf … start` nicht zu.
    """
    return [(lauf.start, lauf.name) for lauf in lies_laeufe(eintraege)
            if lauf.ende is None and lauf.rolle in GEBREMST and zeitpunkt - lauf.start <= ABBRUCH_NACH]


def notbremse_text(gefunden: list[tuple[datetime, str]], rolle: str) -> tuple[bool, str]:
    """(arbeiten, Meldung) für `fahrplan`, wenn die Notbremse greift."""
    zeit, name = gefunden[0]
    kopf = (f"NOTBREMSE: Der Lauf „{name}“ von {berlin(zeit)} hat kein Ende gemeldet (meist: Nutzungslimit). "
            "Bis zum Neustart des Wochenlimits (oder bis er doch noch ein Ende meldet) arbeitet nur noch die Folgen-Werkstatt.")
    r = normale_rolle(rolle)
    if r == "recherche":
        return False, kopf + " Recherche: Pause. Lauf beenden."
    if r in ("bauen", "prüfen"):
        return True, kopf + (" Dieser Lauf: höchstens eine Station der Folgen-Werkstatt. Ist keine frei, Lauf beenden. "
                             "Keine anderen Punkte, keine Prüfung gemergter PRs.")
    return True, kopf + (" Planen & Bericht: nur fertige PRs mergen, Arbeitsliste kurz, Tagesbericht mit der "
                         "Notbremse unter „Für dich wichtig“. Keine Prüfung gemergter PRs.")


# ---------------------------------------------------------------- Schalter (an und aus)

SCHALTER_RE = re.compile(r"^\s*Autopilot:\s*(an|aus)\b(?:\s*·\s*seit\s+(\S+))?", re.IGNORECASE | re.MULTILINE)


@dataclass
class Schalter:
    an: bool = True
    seit: datetime | None = None
    nummer: int | None = None


def lies_schalter(text: str | None) -> tuple[bool, datetime | None]:
    """(an, seit) aus der Zeile „Autopilot: aus · seit 2026-11-29T10:15:00+01:00“. Ohne Zeile: an."""
    treffer = SCHALTER_RE.search(text or "")
    if not treffer:
        return True, None
    try:
        seit = iso(treffer.group(2))
    except ValueError:
        seit = None
    return treffer.group(1).lower() == "an", seit


def schalter_text(an: bool, zeitpunkt: datetime) -> str:
    stempel = zeitpunkt.astimezone(BERLIN).replace(microsecond=0).isoformat()
    return (f"Autopilot: {'an' if an else 'aus'} · seit {stempel}\n\n"
            "Schalter des Wochen-Autopiloten. Es zählt die erste Zeile. Ist er aus, machen alle Läufe Pause, "
            "und `ap.py mergen` mergt nichts. Umschalten nur auf das Wort des Betreibers, im Chat: "
            "`python3 docs/autopilot/ap.py schalter aus` oder `… schalter an` "
            "(Ablauf in `docs/autopilot/README.md`, Abschnitt „An und Aus“).")


def schalter_seit(stand: Schalter) -> str:
    return f"seit {berlin(stand.seit)}" if stand.seit else "Zeitpunkt unbekannt"


# ---------------------------------------------------------------- GitHub

def gh(pfad: str, *, methode: str = "GET", daten: dict | None = None):
    befehl = ["gh", "api", "-X", methode, pfad]
    datei = None
    try:
        if daten is not None:
            datei = tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8")
            json.dump(daten, datei, ensure_ascii=False)
            datei.close()
            befehl += ["--input", datei.name]
        lauf = subprocess.run(befehl, capture_output=True, text=True, timeout=90)
    except subprocess.TimeoutExpired:
        raise GhFehler(f"gh api {methode} {pfad}: keine Antwort nach 90 Sekunden") from None
    finally:
        if datei is not None:
            Path(datei.name).unlink(missing_ok=True)
    if lauf.returncode != 0:
        meldung = (lauf.stderr or lauf.stdout).strip().splitlines()
        raise GhFehler(f"gh api {methode} {pfad}: {meldung[-1] if meldung else 'Fehler'}")
    text = lauf.stdout.strip()
    return json.loads(text) if text else None


def checks_von(sha: str) -> list[dict]:
    return (gh(f"repos/{REPO}/commits/{sha}/check-runs?per_page=100") or {}).get("check_runs") or []


def eigene_kommentare(nummer: int, seit: datetime | None = None, seiten: int = 1) -> list[dict]:
    ergebnis: list[dict] = []
    for seite in range(1, seiten + 1):
        pfad = f"repos/{REPO}/issues/{nummer}/comments?per_page=100&page={seite}"
        if seit is not None:
            pfad += "&since=" + seit.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        teil = gh(pfad) or []
        ergebnis += [k for k in teil if ((k.get("user") or {}).get("login")) == EIGENTUEMER]
        if len(teil) < 100:
            break
    return ergebnis


def finde_issues(titel: str) -> list[int]:
    """Nummern aller offenen eigenen Issues mit diesem Titel, das älteste zuerst."""
    liste = gh(f"repos/{REPO}/issues?state=open&creator={EIGENTUEMER}&per_page=100") or []
    return sorted(e["number"] for e in liste if "pull_request" not in e and e.get("title") == titel)


def finde_issue(titel: str, anlegen: bool, beschreibung: str = "") -> int | None:
    """Das älteste offene Issue mit diesem Titel. Legen zwei Läufe es gleichzeitig an, gilt danach das älteste."""
    nummern = finde_issues(titel)
    if nummern:
        return nummern[0]
    if not anlegen:
        return None
    neu = gh(f"repos/{REPO}/issues", methode="POST", daten={"title": titel, "body": beschreibung})["number"]
    nummern = finde_issues(titel)
    return nummern[0] if nummern else neu


def schalter_stand() -> Schalter:
    """Stand laut dem ältesten offenen eigenen Issue „Wochen-Autopilot: Schalter“. Ohne Issue: an."""
    liste = gh(f"repos/{REPO}/issues?state=open&creator={EIGENTUEMER}&per_page=100") or []
    eigene = sorted((e for e in liste if "pull_request" not in e and e.get("title") == ISSUE_SCHALTER),
                    key=lambda e: e["number"])
    if not eigene:
        return Schalter()
    # Die Liste kann einige Sekunden hinter einer Änderung liegen; das einzelne Issue nicht.
    nummer = eigene[0]["number"]
    issue = gh(f"repos/{REPO}/issues/{nummer}") or {}
    an, seit = lies_schalter(issue.get("body"))
    return Schalter(an, seit, nummer)


def schalter_sicher() -> Schalter:
    """Wie schalter_stand; ist GitHub nicht lesbar, gilt „an“ (wie beim Wochenbudget: im Zweifel arbeiten)."""
    try:
        return schalter_stand()
    except (GhFehler, OSError, ValueError, KeyError, TypeError) as fehler:
        print(f"Schalter: nicht lesbar ({fehler}); es gilt „an“.")
        return Schalter()


def stand_ist_alt(sha: str) -> bool:
    """Fehlt dem Stand auf der Platte der neueste Commit von main (`sha`)? Dann ist die Tabelle „Die Tage“ vielleicht
    veraltet, und `lage` nennt einen Tag, den ein anderer Lauf schon fertig hat. Ohne sha oder ohne das Programm Git: nein."""
    if not sha:
        return False
    try:
        return subprocess.run(["git", "-C", str(ORDNER), "merge-base", "--is-ancestor", sha, "HEAD"],
                              capture_output=True, timeout=30).returncode != 0
    except (OSError, subprocess.SubprocessError):
        return False


def main_ci() -> tuple[str, str, str]:
    # event=push: Auch ein PR aus einem Fork, dessen Branch „main“ heißt, hat Läufe mit branch=main.
    lauf = ((gh(f"repos/{REPO}/actions/workflows/tests.yml/runs?branch=main&event=push&per_page=1") or {})
            .get("workflow_runs") or [{}])[0]
    zustand = lauf.get("conclusion") or lauf.get("status") or "?"
    return (lauf.get("head_sha") or "")[:7], zustand, lauf.get("updated_at") or ""


# ---------------------------------------------------------------- Befehle

def protokoll_der_woche(zeitpunkt: datetime) -> tuple[list[dict], datetime, datetime]:
    """Einträge des Laufprotokolls seit dem Neustart des Wochenlimits, dazu Wochenbeginn und Endspurt-Beginn."""
    beginn = wochenbeginn(zeitpunkt)
    eintraege = [k for n in finde_issues(ISSUE_LAEUFE) for k in eigene_kommentare(n, seit=beginn, seiten=3)]
    return eintraege, beginn, endspurt_beginn(beginn)


def verbrauch_der_woche(zeitpunkt: datetime) -> tuple[float, datetime, datetime]:
    """Verbrauch dieser Woche laut Laufprotokoll, dazu Wochenbeginn und nächster Neustart.
    Seit 11.12.2026 gilt das Wochenbudget für die ganze Woche, auch im Endspurt; seit 15.12.2026 nicht mehr
    in der Schlussrunde (siehe SCHLUSSRUNDE_DAUER)."""
    eintraege, beginn, _ = protokoll_der_woche(zeitpunkt)
    bis = beginn + timedelta(days=7)
    return wochenverbrauch(eintraege, beginn, bis, zeitpunkt), beginn, bis


def abbrueche_der_woche(zeitpunkt: datetime) -> list[tuple[datetime, str]]:
    """Abgebrochene Läufe dieser Woche (Notbremse). Seit 11.12.2026 auch im Endspurt: Das Limit soll erst
    in der Schlussrunde aufgebraucht sein (seit 15.12.2026), ein Abbruch vorher ist kein Ziel."""
    eintraege, beginn, _ = protokoll_der_woche(zeitpunkt)
    return abbrueche(eintraege, beginn, beginn + timedelta(days=7), zeitpunkt)


def gewichte_text() -> str:
    text = ", ".join(f"{rolle.capitalize()} ×{gewicht:g}" for rolle, gewicht in GEWICHT.items())
    faktor = aktionsfaktor(jetzt())
    return text + (f"; Aktion: jeder Lauf zählt mal {faktor:g}" if faktor != 1 else "")


def wochenbudget_zeile(budget: int, zeitpunkt: datetime) -> tuple[bool, str]:
    verbrauch, beginn, bis = verbrauch_der_woche(zeitpunkt)
    frei, erlaubt = taktung(verbrauch, budget, beginn, bis, zeitpunkt)
    return frei, (f"Wochenbudget ({gewichte_text()}): {verbrauch:.0f} Minuten verbraucht, "
                  f"bis jetzt erlaubt {erlaubt:.0f} von {budget} (wächst gleichmäßig bis zum Neustart)")


def befehl_fahrplan(rolle: str) -> int:
    stand = schalter_sicher()
    if not stand.an:
        print(f"Fahrplan: Der Autopilot ist aus ({schalter_seit(stand)}, Wort des Betreibers). Pause. Lauf beenden.")
        return 10
    if not FAHRPLAN.exists():
        print("Fahrplan: fahrplan.md fehlt; der Lauf arbeitet.")
        return 0
    text = FAHRPLAN.read_text(encoding="utf-8")
    zeitpunkt = jetzt()
    if grund := nach_dem_neustart(lies_fahrplan(text), rolle, zeitpunkt):
        print(f"Fahrplan: {grund}. Pause. Lauf beenden.")
        return 10
    arbeiten, meldung = entscheide_fahrplan(lies_fahrplan(text), rolle, zeitpunkt)
    print(meldung)
    if arbeiten and in_schlussrunde(zeitpunkt):
        print("Schlussrunde (letzte zehn Stunden vor dem Neustart): kein Wochenbudget, keine Notbremse. "
              "Verbrauche, was vom Wochenlimit übrig ist; nach dem Neustart keinen neuen Punkt beginnen. Der Lauf arbeitet.")
        return 0
    if arbeiten and (bis := ohne_bremse_bis(text, zeitpunkt)):
        print(f"Ohne Bremse bis {berlin(bis)} (fahrplan.md): kein Wochenbudget, keine Notbremse. "
              "Je Lauf höchstens zwei Stationen (Auftrag, Abschnitt 6). Der Lauf arbeitet.")
        return 0
    if arbeiten:
        try:
            gefunden = abbrueche_der_woche(zeitpunkt)
        except (GhFehler, OSError, ValueError, KeyError, TypeError) as fehler:
            print(f"Notbremse: Laufprotokoll nicht lesbar ({fehler}); es gilt der Fahrplan.")
            gefunden = []
        if gefunden:
            arbeiten, meldung = notbremse_text(gefunden, rolle)
            print(meldung)
            if not arbeiten:
                return 10
    budget = lies_wochenbudget(text, zeitpunkt)
    if arbeiten and budget and normale_rolle(rolle) in GEBREMST:
        try:
            arbeiten, zeile = wochenbudget_zeile(budget, zeitpunkt)
        except (GhFehler, OSError, ValueError, KeyError, TypeError) as fehler:
            print(f"Wochenbudget: nicht lesbar ({fehler}); der Lauf arbeitet laut Fahrplan.")
            return 0
        print(zeile + (". Der Lauf arbeitet." if arbeiten else ". Pause. Lauf beenden."))
    return 0 if arbeiten else 10


def nummer_aus_url(url: str | None) -> int | None:
    """Nummer des Issues oder PRs aus `issue_url` eines Kommentars (…/issues/69 → 69)."""
    ende = (url or "").rstrip("/").rsplit("/", 1)[-1]
    return int(ende) if ende.isdigit() else None


def gepruefte_prs(kommentare: list[dict]) -> dict[int, datetime]:
    """PRs mit einem Kommentar „Autopilot-Prüfung“ vom Konto des Eigentümers: Nummer und Zeit des
    jüngsten solchen Kommentars. Kommentare anderer Konten zählen nie (das Repo ist öffentlich)."""
    geprueft: dict[int, datetime] = {}
    for k in kommentare:
        if ((k.get("user") or {}).get("login")) != EIGENTUEMER or not (k.get("body") or "").startswith("Autopilot-Prüfung"):
            continue
        nummer, zeit = nummer_aus_url(k.get("issue_url")), iso(k.get("created_at"))
        if nummer is not None and zeit is not None and (nummer not in geprueft or zeit > geprueft[nummer]):
            geprueft[nummer] = zeit
    return geprueft


def kommentare_seit(seit: datetime, seiten: int = 10) -> list[dict]:
    """Alle Kommentare an Issues und PRs des Repos seit `seit`: wenige Aufrufe statt einem je PR.
    Höchstens `seiten` mal 100; greift die Grenze, sagt eine Zeile das (dann fehlen die jüngsten, und
    `lage` meldet eher zu viele PRs ohne Prüfung als zu wenige)."""
    ergebnis: list[dict] = []
    stempel = seit.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    for seite in range(1, seiten + 1):
        teil = gh(f"repos/{REPO}/issues/comments?per_page=100&page={seite}&sort=created&direction=asc&since={stempel}") or []
        ergebnis += teil
        if len(teil) < 100:
            return ergebnis
    print(f"Hinweis: mehr als {seiten * 100} Kommentare seit {berlin(seit)}; die jüngsten fehlen in der Prüfliste.")
    return ergebnis


def gemergte_prs_seit(seit: datetime, seiten: int = 5) -> list[dict]:
    """Gemergte PRs, die seit `seit` zuletzt geändert wurden (ein Merge ist auch eine Änderung).

    Die Liste ist nach der letzten Änderung sortiert. Sie wird seitenweise gelesen, bis eine Seite
    über `seit` hinaus zurückreicht oder nicht mehr voll ist.
    """
    ergebnis: list[dict] = []
    for seite in range(1, seiten + 1):
        teil = gh(f"repos/{REPO}/pulls?state=closed&sort=updated&direction=desc&per_page=100&page={seite}") or []
        ergebnis += teil
        if len(teil) < 100 or (iso(teil[-1].get("updated_at")) or seit) < seit:
            break
    return [p for p in ergebnis if p.get("merged_at")]


# Prüfen nach Risiko (Fassung 9, 04.12.2026): Nach dem Merge wird nur geprüft, wo ein Fehler ein Kind, Daten
# oder das Versprechen treffen kann. Alles andere bekommt eine Stichprobe oder keine zweite Prüfung.
KINDER_TITEL = "ändert, was kinder hören"
# In jeder Staffel: die Folgen, die Sätze der Staffel und das Gerüst (Staffel 1: folgen/, staffel-1.json, geruest/;
# Staffel n: folgen-<n>/, staffel-<n>.json, geruest-<n>/). Die Werkzeuge geruest.mjs und folge.mjs sind keine davon.
KINDER_PFAD_RE = re.compile(r"^abenteuer/(?:folgen(?:-\d+)?/|staffel-\d+\.json$|geruest(?:-\d+)?/)")
# Logik dessen, was das Gerät spielt, die Prüfer davor, die ruhenden Bausteine mit Kinderdaten und die CI.
LOGIK_PFADE = ("firmware/esp32-s3/main/", "abenteuer/folge.mjs", "abenteuer/karte.mjs", "abenteuer/pruefen.mjs",
               "abenteuer/geruest.mjs", "server.ts", "server-api/", "pi-client/", "deploy/", ".github/",
               "docs/autopilot/ap.py", "docs/autopilot/pruefen.sh")
STICHPROBE_JEDER = 5
RISIKO_OFFEN = ("kinder", "logik", "stichprobe")   # diese Klassen brauchen eine „Autopilot-Prüfung“
RISIKO_TEXT = ("kinder: Lauf „Prüfen“ mit einem Unteragenten Opus, höchstens einer je Lauf · logik und stichprobe: "
               "„Planen & Bericht“ mit einem Unteragenten Opus je PR, höchstens zwei je Lauf, die ältesten zuerst")


def ist_test_datei(name: str) -> bool:
    letzter = name.rsplit("/", 1)[-1]
    return ".test." in letzter or letzter.startswith("test_") or "/test/" in name or name.endswith(".md")


def risiko(titel: str | None, dateien: list[str], nummer: int) -> str:
    """Wie ein gemergter PR nach dem Merge geprüft wird:

    - kinder: Ein PR aus einem Chat ändert, was Kinder hören. Das beurteilt der Lauf „Prüfen“ an der Messlatte (Opus).
    - logik: Der PR ändert, was das Gerät spielt, einen Prüfer, die ruhenden Bausteine, die CI oder den
      Autopiloten selbst (ap.py, pruefen.sh, Auftrag, Kopf) (Opus).
    - werkstatt: eine Station der Folgen-Werkstatt. Lektorat, Hörprobe und die Freigabe des Betreibers
      prüfen die Geschichte; es gibt keine zweite Prüfung.
    - stichprobe: jeder fünfte der übrigen PRs (Opus). ohne: keine zweite Prüfung.
    """
    kinder = KINDER_TITEL in (titel or "").lower() or any(KINDER_PFAD_RE.match(d) for d in dateien)
    if kinder and not ist_autopilot_titel(titel):
        return "kinder"
    # Auftrag und Kopf steuern jeden Lauf: Wer sie ändert, ändert Logik, auch wenn es Text ist.
    if any(d in NUR_IM_CHAT or (d.startswith(LOGIK_PFADE) and not ist_test_datei(d)) for d in dateien):
        return "logik"
    if kinder:
        return "werkstatt"
    return "stichprobe" if nummer % STICHPROBE_JEDER == 0 else "ohne"


def pruefliste(gemergt: list[dict], zeitpunkt: datetime, geprueft: dict[int, datetime],
               klasse=None) -> tuple[list[str], list[str]]:
    """Gemergte PRs ohne „Autopilot-Prüfung“ (bis PRUEFUNG_ZEITRAUM zurück) und davon die überfälligen
    (älter als PRUEFUNG_UEBERFAELLIG). Als Prüfung zählt nur ein Kommentar nach dem Merge. Planungs-PRs
    brauchen keine zweite Prüfung.

    Mit `klasse` (eine Funktion PR → Risiko-Klasse) bleiben nur die PRs, die nach ihrem Risiko eine
    Prüfung brauchen (RISIKO_OFFEN); die Klasse steht dann hinter der Nummer."""
    ohne_pruefung, ueberfaellig = [], []
    for pr in sorted(gemergt, key=lambda p: p["merged_at"], reverse=True):
        gemergt_um = iso(pr["merged_at"])
        if zeitpunkt - gemergt_um > PRUEFUNG_ZEITRAUM:
            break  # absteigend sortiert: alle weiteren sind älter
        if (pr.get("title") or "").startswith("[Autopilot Planung]"):
            continue
        if pr["number"] in geprueft and geprueft[pr["number"]] >= gemergt_um:
            continue
        name = f"#{pr['number']}"
        if klasse is not None:
            art = klasse(pr)
            if art not in RISIKO_OFFEN:
                continue
            name += f" {art}"
        ohne_pruefung.append(f"{name} ({berlin(gemergt_um)})")
        if zeitpunkt - gemergt_um > PRUEFUNG_UEBERFAELLIG:
            ueberfaellig.append(name)
    return ohne_pruefung, ueberfaellig


def zeile_ohne_pruefung(ohne_pruefung: list[str]) -> str:
    tage = PRUEFUNG_ZEITRAUM.days
    return f"Gemergt in {tage} Tagen ohne „Autopilot-Prüfung“: " + (", ".join(ohne_pruefung) or "keine")


def befehl_lage() -> int:
    zeitpunkt = jetzt()
    name, regel = phase(zeitpunkt)
    print(f"Lage {berlin(zeitpunkt)} (Europe/Berlin) · {name}: {regel}")
    stand = schalter_sicher()
    print("Autopilot: an" + (f" ({schalter_seit(stand)})" if stand.seit else "") if stand.an
          else f"Autopilot: AUS ({schalter_seit(stand)}). Läufe machen Pause und mergen nichts.")
    sha, zustand, zeit = main_ci()
    hinweis = "  ROT: Reparatur zuerst (Planen & Bericht)" if zustand not in ("success", "in_progress", "queued") else ""
    print(f"main {sha} · CI „Tests“: {zustand}" + (f" ({berlin(iso(zeit))})" if zeit else "") + hinweis)
    if stand_ist_alt(sha):
        print("ALTER STAND: Dieser Ordner kennt den neuesten Commit von main nicht. Stand der Folgen und Arbeitsliste unten "
              "können veraltet sein: erst `git fetch origin main` und `git merge origin/main`, dann `lage` noch einmal.")

    offene = gh(f"repos/{REPO}/pulls?state=open&per_page=100") or []
    belegt: set[str] = set()
    eigene_offen = 0
    titel_belegt: list[str] = []   # Titel der offenen eigenen PRs, die nicht verwaist sind
    print("Offene PRs:" if offene else "Offene PRs: keine")
    for pr in offene:
        kategorie, text = einstufen(
            pr, zeitpunkt,
            checks=lambda p: bewerte_checks(checks_von(p["head"]["sha"])),
            commit_zeit=lambda p: iso(((gh(f"repos/{REPO}/git/commits/{p['head']['sha']}") or {})
                                       .get("committer") or {}).get("date")),
        )
        if kategorie not in ("andere", "fremd"):
            belegt.update(belegte_ids(pr.get("title")))
            if kategorie != "blockiert":
                eigene_offen += 1
        if belegt_station(pr, kategorie):
            titel_belegt.append(pr.get("title") or "")
        print(f"  #{pr['number']} [{kategorie}] {text} · {kurz(pr.get('title'))}")
    grenze = 6 if name == "Endspurt" else 3
    erlaubt = "ja" if eigene_offen < grenze else "nein, erst einen fertig machen"
    print(f"Eigene Autopilot-PRs offen (ohne blockiert): {eigene_offen} von höchstens {grenze} · neue Punkte: {erlaubt}")

    gemergt = gemergte_prs_seit(zeitpunkt - PRUEFUNG_ZEITRAUM)
    letzte_planung = max((iso(p["merged_at"]) for p in gemergt if (p.get("title") or "").startswith("[Autopilot Planung]")),
                         default=None)
    geprueft = gepruefte_prs(kommentare_seit(zeitpunkt - PRUEFUNG_ZEITRAUM))
    alle_ohne, _ = pruefliste(gemergt, zeitpunkt, geprueft)
    ohne_pruefung, ueberfaellig = pruefliste(
        gemergt, zeitpunkt, geprueft,
        klasse=lambda p: risiko(p.get("title"), geaenderte_dateien(p["number"]), p["number"]))
    print(zeile_ohne_pruefung(ohne_pruefung)
          + f" · nach Risiko ohne zweite Prüfung: {len(alle_ohne) - len(ohne_pruefung)}")
    if ohne_pruefung:
        print(f"  Wer prüft: {RISIKO_TEXT}.")
    punkte_ueberfaellig = []
    if letzte_planung is None or zeitpunkt - letzte_planung > PLANUNG_UEBERFAELLIG:
        seit = berlin(letzte_planung) if letzte_planung else f"nicht in den letzten {PRUEFUNG_ZEITRAUM.days} Tagen"
        punkte_ueberfaellig.append(f"Planung (zuletzt gemergt: {seit})")
    if ueberfaellig:
        stunden = int(PRUEFUNG_UEBERFAELLIG.total_seconds() // 3600)
        punkte_ueberfaellig.append("Prüfung von " + ", ".join(ueberfaellig) + f" (gemergt vor mehr als {stunden} h)")
    print("Überfällig: " + ("; ".join(punkte_ueberfaellig) or "nichts"))

    plaene = staffel_plaene()
    if plaene:
        staffel_nr, plan = aktuelle_staffel(plaene)   # die Staffel, an der die Werkstatt gerade arbeitet
        # „Werkstatt: ruht“ gilt, egal im Plan welcher Staffel es steht (der Auftrag nennt den Plan von Staffel 1).
        ruht = next(((True, f"Plan Staffel {n}: {grund}" if n != staffel_nr else grund)
                     for n, p in plaene for ruht_hier, grund in [lies_werkstatt(p.read_text(encoding="utf-8"))]
                     if ruht_hier), None)
        print(folgen_zeile(plan.read_text(encoding="utf-8"), staffel_nr, werkzeuge_fertig(), ruht, titel_belegt))
        vor = naechste_mit_freiem_tag(plaene, staffel_nr, titel_belegt) if NEBENEINANDER and not ruht else None
        if vor:
            print("VORZIEHEN (in der aktuellen Staffel ist nichts frei, das hier ist die Station dieses Laufs): "
                  + folgen_zeile(vor[1].read_text(encoding="utf-8"), vor[0], werkzeuge_fertig(), None, titel_belegt))

    if ARBEITSLISTE.exists():
        punkte = lies_arbeitsliste(ARBEITSLISTE.read_text(encoding="utf-8"))
        archiv = lies_arbeitsliste(ARCHIV.read_text(encoding="utf-8")) if ARCHIV.exists() else []
        frei = freie_punkte(punkte, belegt, archiv)
        offen = [p for p in punkte if p.offen]
        print(f"Arbeitsliste: {len(offen)} offen, {len(frei)} frei ({listen_hinweis(len(offen))}). "
              "Freie Punkte (Bedingungen im Punkt lesen):")
        for rolle in ("Bauen", "Prüfen", "Recherche"):
            der_rolle = [p for p in frei if p.rolle == rolle]
            wichtig = sum(1 for p in der_rolle if p.prio <= 2)
            zeile = " · ".join(f"{p.id} (P{p.prio}) {kurz(p.titel, 48)}" for p in der_rolle[:4]) or "keine"
            print(f"  {rolle} ({len(der_rolle)} frei, davon {wichtig} mit Prio 1 oder 2): {zeile}")

    nummern = finde_issues(ISSUE_LAEUFE)
    nummer = nummern[0] if nummern else None
    if nummer:
        eintraege = sorted((k for n in nummern for k in eigene_kommentare(n, seit=zeitpunkt - timedelta(hours=24))),
                           key=lambda k: k.get("created_at") or "")
        zeilen = [kurz((k.get("body") or "").split("\n", 1)[0], 90) for k in eintraege][-8:]
        print("Laufprotokoll (24 h): " + (" | ".join(zeilen) if zeilen else "keine Einträge"))

    beginn = wochenbeginn(zeitpunkt)
    print(f"Neustart des Wochenlimits: {zeitpunkt_text(beginn)} (zuletzt {berlin(beginn)}, "
          f"nächster {berlin(beginn + timedelta(days=7))}).")
    if nummer and zeitpunkt - beginn < timedelta(hours=48):  # nur in den ersten zwei Tagen nach dem Neustart
        seit_neustart = [k for n in nummern for k in eigene_kommentare(n, seit=beginn, seiten=3)]
        print("Wochenbericht fällig: " + ("nein (seit dem Neustart lief „Planen & Bericht“ schon)" if wochenbericht_da(seit_neustart)
                                          else "ja (erster Lauf „Planen & Bericht“ seit dem Neustart)"))
    fahrplan_text = FAHRPLAN.read_text(encoding="utf-8") if FAHRPLAN.exists() else ""
    budget = lies_wochenbudget(fahrplan_text, zeitpunkt)
    if bis := ohne_bremse_bis(fahrplan_text, zeitpunkt):
        print(f"Ohne Bremse bis {berlin(bis)}: Wochenbudget und Notbremse gelten bis dahin nicht.")
    if budget:
        try:
            print(wochenbudget_zeile(budget, zeitpunkt)[1] + ".")
        except (GhFehler, OSError, ValueError, KeyError, TypeError) as fehler:
            print(f"Wochenbudget: nicht lesbar ({fehler}).")
    try:
        gefunden = abbrueche_der_woche(zeitpunkt)
    except (GhFehler, OSError, ValueError, KeyError, TypeError) as fehler:
        print(f"Notbremse: nicht lesbar ({fehler}).")
        return 0
    print(notbremse_zeile(gefunden))
    return 0


def notbremse_zeile(gefunden: list[tuple[datetime, str]]) -> str:
    if not gefunden:
        return "Notbremse: frei (kein Lauf dieser Woche ohne Ende-Zeile)."
    liste = ", ".join(f"{name} {berlin(zeit)}" for zeit, name in gefunden)
    return (f"NOTBREMSE: Läufe ohne Ende-Zeile: {liste}. Bis zum Neustart oder bis das Ende doch kommt nur die Folgen-Werkstatt: keine "
            "anderen Punkte, keine Prüfung gemergter PRs, Recherche hat Pause. Lösen kann sie nur Claude im Chat.")


def befehl_notbremse(wert: str, grund: str) -> int:
    zeitpunkt = jetzt()
    eintraege, beginn, _ = protokoll_der_woche(zeitpunkt)
    gefunden = abbrueche(eintraege, beginn, beginn + timedelta(days=7), zeitpunkt)
    print(notbremse_zeile(gefunden))
    if wert != "loesen":
        return 0
    if not gefunden:
        print("Es gibt nichts zu lösen.")
        return 0
    nummer = finde_issue(ISSUE_LAEUFE, anlegen=False)
    if nummer is None:
        print("Laufprotokoll nicht gefunden. Nichts gelöst.")
        return 1
    zeile = f"Notbremse · gelöst · {berlin(zeitpunkt)}" + (f" · {kurz(grund, 200)}" if grund else "")
    gh(f"repos/{REPO}/issues/{nummer}/comments", methode="POST", daten={"body": zeile})
    print(zeile + f" (Issue #{nummer}). Die Läufe arbeiten wieder nach Fahrplan und Wochenbudget.")
    return 0


def befehl_status(nummer: int, wert: str) -> int:
    zeitpunkt = jetzt()
    pr = gh(f"repos/{REPO}/pulls/{nummer}")
    if pr.get("state") != "open":
        print(f"#{nummer} ist nicht offen. Status nicht gesetzt.")
        return 1
    if not ist_eigen(pr):
        print(f"#{nummer} ist kein eigener Autopilot-PR. Status nicht gesetzt.")
        return 1
    w = wert.strip()
    if w.lower() in ("in-arbeit", "in arbeit"):
        zeile = status_zeile("in Arbeit", zeitpunkt)
    elif w.lower() == "fertig":
        zeile = status_zeile("fertig", zeitpunkt)
    elif w.lower().startswith("blockiert"):
        zeile = status_zeile("blockiert", zeitpunkt, w.partition(":")[2])
    else:
        print('Wert: in-arbeit, fertig oder "blockiert: <Grund>"')
        return 1
    gh(f"repos/{REPO}/pulls/{nummer}", methode="PATCH", daten={"body": setze_status(pr.get("body"), zeile)})
    print(f"#{nummer}: {zeile}")
    if not schalter_sicher().an:
        print("Hinweis: Der Autopilot ist aus (Wort des Betreibers). Ein Lauf pusht seinen Stand, "
              "lässt den PR offen und endet. Gemergt wird erst wieder, wenn der Autopilot an ist.")
    return 0


def geaenderte_dateien(nummer: int, seiten: int = 10) -> list[str]:
    """Die Dateien, die ein PR ändert (auch der alte Name einer umbenannten Datei)."""
    namen: list[str] = []
    for seite in range(1, seiten + 1):
        teil = gh(f"repos/{REPO}/pulls/{nummer}/files?per_page=100&page={seite}") or []
        for datei in teil:
            namen.append(datei.get("filename") or "")
            if datei.get("previous_filename"):
                namen.append(datei["previous_filename"])
        if len(teil) < 100:
            break
    return namen


def befehl_mergen(nummer: int, warten: int, warten_main: int, trotz_aus: bool = False) -> int:
    pr = gh(f"repos/{REPO}/pulls/{nummer}")
    if pr.get("state") != "open":
        print(f"#{nummer} ist nicht offen ({'schon gemergt' if pr.get('merged_at') else pr.get('state')}).")
        return 4
    if not ist_eigen(pr):
        print(f"#{nummer} ist kein eigener Autopilot-PR: nicht mergen.")
        return 4
    if not trotz_aus:
        geschuetzt = [d for d in geaenderte_dateien(nummer) if d in NUR_IM_CHAT]
        if geschuetzt:
            print(f"#{nummer} ändert {', '.join(geschuetzt)}: Auftrag und Kopf ändert nur Claude im Chat "
                  "auf das Wort des Betreibers (dort: `ap.py mergen <PR> --chat`). Nicht mergen, auch nicht von Hand.")
            return 4
    if not trotz_aus and not (pr.get("title") or "").startswith(SCHALTER_TITEL):
        stand = schalter_sicher()
        if not stand.an:
            print(f"#{nummer}: Der Autopilot ist aus ({schalter_seit(stand)}, Wort des Betreibers). Nicht mergen. "
                  "PR offen lassen, Lauf beenden.")
            return 4
    if lies_status(pr.get("body"), jetzt()).art != "fertig":
        print(f"#{nummer}: Die Status-Zeile ist nicht „fertig“. Erst `ap.py status {nummer} fertig`, dann erneut.")
        return 4
    sha = pr["head"]["sha"]
    hinter = int((gh(f"repos/{REPO}/compare/main...{sha}") or {}).get("behind_by") or 0)
    if hinter:
        print(f"#{nummer} liegt {hinter} Commit(s) hinter main. Erst `git fetch --depth=200 origin main`, "
              "`git merge origin/main`, Prüfungen, pushen; dann erneut.")
        return 3
    ende = time.monotonic() + max(0, warten)
    while True:
        laeufe = checks_von(sha)
        zustand, text = bewerte_checks(laeufe)
        if zustand in ("grün", "rot", "fehlt") or time.monotonic() >= ende:
            break
        time.sleep(30)
    if zustand in ("rot", "fehlt"):
        print(f"#{nummer} nicht gemergt: {text}")
        for lauf in laeufe:
            if lauf.get("status") == "completed" and lauf.get("conclusion") not in GUTE_ERGEBNISSE:
                print(f"  {lauf.get('name')}: {lauf.get('details_url') or lauf.get('html_url')}")
        return 1
    if zustand != "grün":
        print(f"#{nummer}: Checks noch nicht fertig ({text}). Gleich noch einmal aufrufen.")
        return 2
    try:
        ergebnis = gh(f"repos/{REPO}/pulls/{nummer}/merge", methode="PUT",
                      daten={"merge_method": "merge", "sha": sha}) or {}
    except GhFehler as fehler:
        print(f"#{nummer}: Mergen abgelehnt oder nicht bestätigt ({fehler}). Nachsehen, ob der PR schon gemergt ist; "
              "sonst Stand von main prüfen, dann erneut.")
        return 3
    merge_sha = ergebnis.get("sha") or ""
    print(f"#{nummer} gemergt: {merge_sha[:7]} ({text})")
    ende = time.monotonic() + max(0, warten_main)
    zustand_main = "läuft noch"
    while True:
        laeufe = (gh(f"repos/{REPO}/actions/workflows/tests.yml/runs?branch=main&per_page=5") or {}).get("workflow_runs") or []
        lauf = next((l for l in laeufe if l.get("head_sha") == merge_sha), None)
        if lauf and lauf.get("status") == "completed":
            zustand_main = "grün" if lauf.get("conclusion") == "success" else f"ROT ({lauf.get('conclusion')})"
            break
        if time.monotonic() >= ende:
            break
        time.sleep(30)
    if zustand_main.startswith("ROT"):
        print(f"main nach dem Merge {zustand_main}: sofort reparieren (PR „[Autopilot Reparatur] …“).")
        return 5
    print(f"main nach dem Merge: {zustand_main}")
    name, hinweis = phase(jetzt())
    print(f"Phase jetzt: {name} – {hinweis}.")
    return 0


def merke_start(rolle: str, uhrzeit: str) -> None:
    """Ohne Uhrzeit: einen alten Merker löschen (vor dem Eintragen, falls das Eintragen scheitert)."""
    try:
        if not uhrzeit:
            START_MERKER.unlink(missing_ok=True)
            return
        START_MERKER.write_text(json.dumps({"rolle": normale_rolle(rolle), "uhrzeit": uhrzeit}), encoding="utf-8")
    except OSError:
        pass   # dann sucht das Ende seinen Start im Laufprotokoll (eigener_start)


def gemerkter_start(rolle: str) -> str:
    """Die Uhrzeit aus der Start-Zeile dieses Laufs („Mi 23.12. 12:21“), sonst „“. Der Merker bleibt liegen: Meldet ein
    Lauf sein Ende zweimal, nennt auch das zweite seinen Start und nimmt keinem anderen Lauf das Ende weg."""
    try:
        merker = json.loads(START_MERKER.read_text(encoding="utf-8"))
        return str(merker["uhrzeit"]) if merker["rolle"] == normale_rolle(rolle) else ""
    except (OSError, ValueError, KeyError, TypeError):
        return ""


def kennung() -> str:
    """Acht Zeichen, die in allen Containern desselben Laufs gleich sind (Prüfsumme seiner Sitzung), sonst „“.
    Das Laufprotokoll ist öffentlich: Die Sitzung selbst steht dort nicht."""
    sitzung = os.environ.get("CLAUDE_CODE_REMOTE_SESSION_ID", "")
    return hashlib.sha256(sitzung.encode("utf-8")).hexdigest()[:8] if sitzung else ""


def start_im_protokoll(eintraege: list[dict], rolle: str, kennzeichen: str) -> str | None:
    """Die Uhrzeit aus der jüngsten Start-Zeile dieser Rolle mit dieser Kennung. Gibt es keine: None, wenn ein Start
    ohne Kennung offen ist (von Hand eingetragen; es könnte der eigene sein), sonst „“."""
    laeufe = [lauf for lauf in lies_laeufe(eintraege) if lauf.rolle == normale_rolle(rolle)]
    eigene = [lauf.uhrzeit for lauf in laeufe if lauf.kennung and lauf.kennung == kennzeichen]
    if eigene:
        return eigene[-1]
    return None if any(lauf.ende is None and not lauf.kennung for lauf in laeufe) else ""


def eigener_start(rolle: str, zeitpunkt: datetime, nummern: list[int] | None = None) -> str | None:
    """Die Uhrzeit aus der Start-Zeile dieses Laufs: aus dem Merker, sonst über die Kennung aus dem Laufprotokoll der
    letzten sieben Tage. „“: Er hat keinen Start eingetragen. None: nicht zu klären (keine Kennung, Protokoll nicht lesbar,
    ein offener Start ohne Kennung)."""
    if uhrzeit := gemerkter_start(rolle):
        return uhrzeit
    if not kennung():
        return None
    try:
        eintraege = [k for n in (nummern or finde_issues(ISSUE_LAEUFE))
                     for k in eigene_kommentare(n, seit=zeitpunkt - timedelta(days=7), seiten=5)]
    except (GhFehler, OSError, ValueError, KeyError, TypeError):
        return None
    return start_im_protokoll(eintraege, rolle, kennung())


def nach_dem_neustart(zeilen, rolle: str, zeitpunkt: datetime) -> str:
    """`aus_alter_woche` mit dem eigenen Start dieses Laufs. Das Laufprotokoll liest er nur, wenn es darauf ankommt."""
    if termin_seit_neustart(zeilen, rolle, zeitpunkt):
        return ""
    return aus_alter_woche(zeilen, rolle, zeitpunkt, zeit_aus(eigener_start(rolle, zeitpunkt) or "", zeitpunkt))


def befehl_lauf(rolle: str, art: str, ergebnis: str) -> int:
    zeitpunkt = jetzt()
    nummer = finde_issue(
        ISSUE_LAEUFE, anlegen=True,
        beschreibung=("Hier schreiben die Läufe des Wochen-Autopiloten je eine Zeile beim Start und am Ende. "
                      "Fehlt die Ende-Zeile, hat meist das Nutzungslimit den Lauf abgebrochen. "
                      "Siehe `docs/autopilot/README.md`."),
    )
    if art == "start" and FAHRPLAN.exists():
        if grund := nach_dem_neustart(lies_fahrplan(FAHRPLAN.read_text(encoding="utf-8")), rolle, zeitpunkt):
            print(f"Pause: {grund}. Nichts eingetragen. Lauf beenden, ohne neue Zeile „Start“.")
            return 10
    if art == "start" and normale_rolle(rolle) in GEBREMST:
        try:
            laufend = laufende_werkstatt(eigene_kommentare(nummer, seit=zeitpunkt - ABBRUCH_NACH, seiten=3), zeitpunkt)
        except (GhFehler, OSError, ValueError, KeyError, TypeError) as fehler:
            print(f"Laufprotokoll nicht lesbar ({fehler}); der Lauf arbeitet.")
            laufend = []
        if len(laufend) >= WERKSTATT_ZUGLEICH:
            wer = ", ".join(f"{name} {berlin(zeit)}" for zeit, name in laufend)
            print(f"Pause: An der Werkstatt arbeitet schon jemand ({wer}). "
                  "Nichts eingetragen. Lauf sofort beenden, ohne Ende-Zeile.")
            return 10
    if art == "start":
        merke_start(rolle, "")
    angabe = ""
    if art == "ende":
        start = eigener_start(rolle, zeitpunkt, [nummer])
        angabe = f" (Start {start})" if start else f" {OHNE_START}" if start == "" else ""
    zeile = (f"{art.capitalize()} · {rolle} · {berlin(zeitpunkt)}{angabe}" + (f" · {kurz(ergebnis, 200)}" if ergebnis else "")
             + (f" · Kennung {kennung()}" if art == "start" and kennung() else ""))
    try:
        gh(f"repos/{REPO}/issues/{nummer}/comments", methode="POST", daten={"body": zeile})
    except GhFehler:
        print(f"GitHub hat den Eintrag nicht bestätigt. Erst in Issue #{nummer} nachsehen; fehlt die Zeile, genau so eintragen: {zeile}")
        raise
    if art == "start":
        merke_start(rolle, berlin(zeitpunkt))
    print(zeile)
    return 0


def befehl_bericht(datei: str) -> int:
    text = Path(datei).read_text(encoding="utf-8")
    if len(text) > 60000:
        text = text[:60000] + "\n\n… gekürzt (zu lang für einen Kommentar)."
    nummer = finde_issue(
        ISSUE_BERICHTE, anlegen=True,
        beschreibung="Berichte des Wochen-Autopiloten, wenn das Claude-Projekt nicht erreichbar war.",
    )
    gh(f"repos/{REPO}/issues/{nummer}/comments", methode="POST", daten={"body": text})
    print(f"Bericht im Issue #{nummer} abgelegt.")
    return 0


def abgleich(stand: Schalter, zeitpunkt: datetime) -> list[str]:
    """Was seit dem Ausschalten ohne den Autopiloten geschah: Zeilen für den Chat, der wieder anschaltet."""
    seit = stand.seit or zeitpunkt - timedelta(days=7)
    utc = seit.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    zeilen = [f"Abgleich seit {berlin(seit)} (Autopilot aus):"]

    gemergt = [p for p in gemergte_prs_seit(seit) if (iso(p.get("merged_at")) or seit) >= seit]
    zeilen.append(f"Gemergte PRs: {len(gemergt)}" + ("" if gemergt else " (keine)"))
    ids: set[str] = set()
    for p in sorted(gemergt, key=lambda p: p.get("merged_at") or ""):
        art = "Autopilot" if ist_eigen(p) else "ohne Autopilot"
        zeilen.append(f"  #{p['number']} · {art} · {kurz(p.get('title'), 90)}")
        ids.update(belegte_ids(p.get("title")))

    punkte = lies_arbeitsliste(ARBEITSLISTE.read_text(encoding="utf-8")) if ARBEITSLISTE.exists() else []
    noch_offen = [p for p in punkte if p.offen and p.id in ids]
    if noch_offen:
        zeilen.append("Punkte, die ein gemergter PR im Titel nennt und die noch „offen“ sind (erledigt?): "
                      + ", ".join(p.id for p in noch_offen))

    davor = gh(f"repos/{REPO}/commits?sha=main&until={utc}&per_page=1") or []
    if davor:
        vergleich = gh(f"repos/{REPO}/compare/{davor[0]['sha']}...main") or {}
        dateien = [d.get("filename") or "" for d in vergleich.get("files") or []]
        zeilen.append(f"Commits auf main seitdem: {vergleich.get('total_commits', '?')} · geänderte Dateien: {len(dateien)}"
                      + (" (Liste von GitHub gekürzt)" if len(dateien) >= 300 else ""))
        ordner: dict[str, int] = {}
        for name in dateien:
            kopf = name.split("/", 1)[0] if "/" in name else "(oben)"
            ordner[kopf] = ordner.get(kopf, 0) + 1
        if ordner:
            zeilen.append("  je Ordner: " + ", ".join(f"{k} {v}" for k, v in sorted(ordner.items(), key=lambda e: -e[1])))
        andere = [n for n in dateien if not n.startswith("docs/autopilot/")][:40]
        if andere:
            zeilen.append("  Dateien (höchstens 40): " + ", ".join(andere))

    offene = gh(f"repos/{REPO}/pulls?state=open&per_page=100") or []
    zeilen.append("Offene PRs:" if offene else "Offene PRs: keine")
    for p in offene:
        alt = "vor dem Ausschalten angelegt" if (iso(p.get("created_at")) or seit) < seit else "seitdem angelegt"
        art = "Autopilot" if ist_eigen(p) else "ohne Autopilot"
        erste = kurz(((p.get("body") or "").split("\n", 1)[0]), 40)
        zeilen.append(f"  #{p['number']} · {art} · {alt} · {erste} · {kurz(p.get('title'), 70)}")

    offen = sum(1 for p in punkte if p.offen)
    zeilen += [
        f"Arbeitsliste: {offen} offen.",
        "Vor dem Anschalten (im Chat):",
        "  1. Im Claude-Projekt `claude/aufgaben.md` und das neueste Stand-Dokument lesen: Was hat der Betreiber "
        "entschieden, gekauft, getestet oder selbst erledigt?",
        "  2. `docs/autopilot/backlog.md` anpassen: Erledigtes auf „erledigt (…)“, Überholtes auf „verworfen (…)“, "
        "Neues und geänderte Prio nach den Regeln oben in der Datei. Woran der Betreiber selbst weiterarbeitet: "
        "„blockiert (Betreiber arbeitet daran, <Datum>)“.",
        "  3. Offene Autopilot-PRs von vor dem Ausschalten: überholt? Dann schließen. Sonst bleiben sie; der nächste "
        "Lauf mergt erst main ein.",
        "  4. PR „[Autopilot Schalter] Abgleich <TT.MM.JJJJ>“ (Branch `claude/autopilot-schalter-…`), Status „fertig“, "
        "`ap.py mergen <PR>`. Ohne Änderung entfällt der PR.",
        "  5. `python3 docs/autopilot/ap.py schalter an`.",
    ]
    return zeilen


def befehl_schalter(wert: str, grund: str) -> int:
    zeitpunkt = jetzt()
    stand = schalter_stand()
    if wert == "stand":
        print("Autopilot: an" + (f" ({schalter_seit(stand)})" if stand.seit else "") if stand.an
              else f"Autopilot: aus ({schalter_seit(stand)})")
        return 0
    if wert == "abgleich":
        if stand.an:
            print("Der Autopilot ist an. Es gibt nichts abzugleichen.")
            return 0
        print("\n".join(abgleich(stand, zeitpunkt)))
        return 0
    an = wert == "an"
    if stand.an == an and (stand.nummer or an):
        print(f"Der Autopilot ist schon {'an' if an else 'aus'}" + (f" ({schalter_seit(stand)})." if stand.seit else "."))
        return 0
    text = schalter_text(an, zeitpunkt)
    if stand.nummer:
        gh(f"repos/{REPO}/issues/{stand.nummer}", methode="PATCH", daten={"body": text})
        nummer = stand.nummer
    else:
        nummer = gh(f"repos/{REPO}/issues", methode="POST", daten={"title": ISSUE_SCHALTER, "body": text})["number"]
    zeile = f"Schalter · {'an' if an else 'aus'} · {berlin(zeitpunkt)}"
    if an and stand.seit and not stand.an:
        zeile += f" · war aus seit {berlin(stand.seit)}"
    if grund:
        zeile += f" · {kurz(grund, 200)}"
    gh(f"repos/{REPO}/issues/{nummer}/comments", methode="POST", daten={"body": zeile})
    print(zeile + f" (Issue #{nummer})")
    if an:
        print("Die Läufe arbeiten ab dem nächsten Termin wieder nach Fahrplan.")
    else:
        print("Ab jetzt macht jeder Lauf beim Start Pause, und `ap.py mergen` mergt nichts mehr. Ein Lauf, der gerade "
              "arbeitet, wird nicht abgebrochen; sein PR bleibt offen. Wieder an: erst `ap.py schalter abgleich`.")
    return 0


def main(argumente: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Hilfsprogramm für den Wochen-Autopiloten")
    befehle = parser.add_subparsers(dest="befehl", required=True)
    befehle.add_parser("lage")
    p = befehle.add_parser("fahrplan")
    p.add_argument("rolle")
    p = befehle.add_parser("status")
    p.add_argument("pr", type=int)
    p.add_argument("wert")
    p = befehle.add_parser("mergen")
    p.add_argument("pr", type=int)
    p.add_argument("--warten", type=int, default=360)
    p.add_argument("--warten-main", type=int, default=180)
    p.add_argument("--trotz-aus", "--chat", dest="trotz_aus", action="store_true",
                   help="nur im Chat mit dem Betreiber: auch mergen, wenn der Autopilot aus ist "
                        "oder der PR Auftrag oder Kopf der Läufe ändert")
    p = befehle.add_parser("lauf")
    p.add_argument("rolle")
    p.add_argument("art", choices=["start", "ende"])
    p.add_argument("ergebnis", nargs="?", default="")
    p = befehle.add_parser("bericht")
    p.add_argument("datei")
    p = befehle.add_parser("schalter")
    p.add_argument("wert", nargs="?", default="stand", choices=["stand", "aus", "abgleich", "an"])
    p.add_argument("grund", nargs="?", default="")
    p = befehle.add_parser("notbremse")
    p.add_argument("wert", nargs="?", default="stand", choices=["stand", "loesen"])
    p.add_argument("grund", nargs="?", default="")
    a = parser.parse_args(argumente)
    global NEUSTART, GEWICHT, AKTIONEN
    if FAHRPLAN.exists():
        fahrplan_text = FAHRPLAN.read_text(encoding="utf-8")
        NEUSTART = lies_neustart(fahrplan_text) or NEUSTART
        GEWICHT = lies_gewichte(fahrplan_text) or GEWICHT
        AKTIONEN = lies_aktionen(fahrplan_text)
    try:
        if a.befehl == "lage":
            return befehl_lage()
        if a.befehl == "fahrplan":
            return befehl_fahrplan(a.rolle)
        if a.befehl == "status":
            return befehl_status(a.pr, a.wert)
        if a.befehl == "mergen":
            return befehl_mergen(a.pr, a.warten, a.warten_main, a.trotz_aus)
        if a.befehl == "lauf":
            return befehl_lauf(a.rolle, a.art, a.ergebnis)
        if a.befehl == "schalter":
            return befehl_schalter(a.wert, a.grund)
        if a.befehl == "notbremse":
            return befehl_notbremse(a.wert, a.grund)
        return befehl_bericht(a.datei)
    except GhFehler as fehler:
        print(f"Fehler: {fehler}. Von Hand mit `gh api` weitermachen.", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
