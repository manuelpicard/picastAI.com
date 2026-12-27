"""Tests für das Hilfsprogramm des Wochen-Autopiloten (ohne Netz).

Aufruf im Repo-Ordner: python3 -m unittest discover -s docs/autopilot -p "test_*.py"
"""
import contextlib
import io
import subprocess
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest import mock

import ap

BERLIN = ap.BERLIN


def b(jahr, monat, tag, stunde, minute=0):
    return datetime(jahr, monat, tag, stunde, minute, tzinfo=BERLIN)


def pr(titel="[Autopilot B2] Stopp", body="Status: fertig", ref="claude/autopilot-b2-stopp",
       repo="manuelpicard/picastAI.com", login="manuelpicard"):
    return {"title": titel, "body": body, "head": {"ref": ref, "repo": {"full_name": repo}, "sha": "abc"},
            "user": {"login": login}, "number": 7}


class PhaseTest(unittest.TestCase):
    def test_grenzen(self):
        # 26.11.2026 ist ein Donnerstag, 27.11. ein Freitag.
        self.assertEqual(ap.phase(b(2026, 11, 26, 6, 59))[0], "Wochenmodus")
        self.assertEqual(ap.phase(b(2026, 11, 26, 7, 0))[0], "Endspurt")
        self.assertEqual(ap.phase(b(2026, 11, 27, 7, 59))[0], "Endspurt")
        self.assertEqual(ap.phase(b(2026, 11, 27, 8, 0))[0], "Wochenmodus")
        self.assertEqual(ap.phase(b(2026, 11, 25, 23, 0))[0], "Wochenmodus")

    def test_utc_wird_umgerechnet(self):
        # Do 06:30 UTC ist Do 07:30 in Berlin (Winterzeit).
        self.assertEqual(ap.phase(datetime(2026, 11, 26, 6, 30, tzinfo=timezone.utc))[0], "Endspurt")


class NeustartTest(unittest.TestCase):
    def setUp(self):
        self.alt = ap.NEUSTART
        ap.NEUSTART = (6, 17, 30)  # So 17:30

    def tearDown(self):
        ap.NEUSTART = self.alt

    def test_lesen(self):
        self.assertEqual(ap.lies_neustart("Neustart des Wochenlimits: So 17:30"), (6, 17, 30))
        self.assertEqual(ap.lies_neustart("**Neustart des Wochenlimits:** Fr 08:00"), (4, 8, 0))
        self.assertIsNone(ap.lies_neustart("- Neustart des Wochenlimits am Sonntag"))
        self.assertIsNone(ap.lies_neustart("Neustart des Wochenlimits: So 25:00"))

    def test_sonntag(self):
        # 22.11.2026 und 29.11.2026 sind Sonntage, 28.11. ein Samstag.
        self.assertEqual(ap.wochenbeginn(b(2026, 11, 22, 17, 55)), b(2026, 11, 22, 17, 30))
        self.assertEqual(ap.wochenbeginn(b(2026, 11, 22, 17, 29)), b(2026, 11, 15, 17, 30))
        self.assertEqual(ap.endspurt_beginn(b(2026, 11, 22, 17, 30)), b(2026, 11, 28, 16, 30))
        self.assertEqual(ap.phase(b(2026, 11, 28, 16, 29))[0], "Wochenmodus")
        self.assertEqual(ap.phase(b(2026, 11, 28, 16, 30))[0], "Endspurt")
        self.assertEqual(ap.phase(b(2026, 11, 29, 17, 29))[0], "Endspurt")
        self.assertEqual(ap.phase(b(2026, 11, 29, 17, 30))[0], "Wochenmodus")
        self.assertIn("Sa 16:30", ap.phase(b(2026, 11, 24, 12, 0))[1])


class StatusTest(unittest.TestCase):
    bezug = b(2026, 11, 20, 10, 0)

    def test_in_arbeit_mit_zeit(self):
        status = ap.lies_status("Status: in Arbeit (20.11. 09:42)\n\nPlan", self.bezug)
        self.assertEqual(status.art, "in Arbeit")
        self.assertEqual(status.zeit, b(2026, 11, 20, 9, 42))

    def test_fertig_und_blockiert(self):
        self.assertEqual(ap.lies_status("Status: fertig", self.bezug).art, "fertig")
        blockiert = ap.lies_status("Status: blockiert (wartet auf Gerät (Pi))", self.bezug)
        self.assertEqual((blockiert.art, blockiert.grund), ("blockiert", "wartet auf Gerät (Pi)"))

    def test_ohne_status_und_ohne_zeit(self):
        self.assertEqual(ap.lies_status("Plan ohne Status", self.bezug).art, "ohne")
        self.assertEqual(ap.lies_status(None, self.bezug).art, "ohne")
        self.assertIsNone(ap.lies_status("Status: in Arbeit", self.bezug).zeit)

    def test_jahreswechsel(self):
        status = ap.lies_status("Status: in Arbeit (31.12. 23:50)", b(2027, 1, 1, 0, 30))
        self.assertEqual(status.zeit, b(2026, 12, 31, 23, 50))

    def test_status_setzen(self):
        zeit = b(2026, 11, 22, 16, 5)
        zeile = ap.status_zeile("in Arbeit", zeit)
        self.assertEqual(zeile, "Status: in Arbeit (22.11. 16:05)")
        self.assertEqual(ap.setze_status("Status: fertig\nRest\n", zeile), zeile + "\nRest\n")
        self.assertEqual(ap.setze_status("Nur Text", "Status: fertig"), "Status: fertig\n\nNur Text")
        self.assertEqual(ap.setze_status("", "Status: fertig"), "Status: fertig")
        self.assertEqual(ap.status_zeile("blockiert", zeit, " kein Gerät "), "Status: blockiert (kein Gerät)")


class PrTest(unittest.TestCase):
    def test_eigen_und_fremd(self):
        self.assertTrue(ap.ist_eigen(pr()))
        self.assertFalse(ap.ist_eigen(pr(repo="fremd/picastAI.com")))
        self.assertFalse(ap.ist_eigen(pr(ref="feature/x")))
        self.assertFalse(ap.ist_eigen(pr(login="jemand")))
        self.assertFalse(ap.ist_eigen(pr(titel="Wochen-Autopilot: Hilfsprogramm")))

    def test_wer_belegt_eine_station(self):
        """Ein PR aus einem Fork belegt nichts, auch ohne „[Autopilot“ im Titel; ein PR aus dem Chat schon."""
        jetzt = b(2026, 12, 23, 12, 0)
        titel = "Staffel 3, Tag 7: Entwurf (ändert, was Kinder hören)"
        chat = pr(titel=titel, ref="claude/project-thread-abc123")
        for wer, erwartet in ((chat, True), (pr(titel=titel, ref="tag-7", repo="fremd/picastAI.com", login="fremd"), False),
                              (pr(titel=titel, repo="fremd/picastAI.com"), False), (pr(titel=titel, login="fremd"), False),
                              ({"title": titel, "head": {"repo": None}, "user": None}, False),   # gelöschter Fork
                              (pr(titel="[Autopilot N1] " + titel, body="Status: in Arbeit (23.12. 11:30)"), True),
                              (pr(titel="[Autopilot N1] " + titel, body="Status: in Arbeit (23.12. 10:30)"), False)):  # verwaist
            self.assertEqual(ap.belegt_station(wer, ap.einstufen(wer, jetzt)[0]), erwartet, wer)

    def test_belegte_ids(self):
        self.assertEqual(ap.belegte_ids("[Autopilot R59 R60 R62] Abstimmung"), ["R59", "R60", "R62"])
        self.assertEqual(ap.belegte_ids("[Autopilot Planung] 21.11.2026"), ["Planung"])
        self.assertEqual(ap.belegte_ids("Bump firebase-admin"), [])

    def test_einstufen(self):
        jetzt = b(2026, 11, 20, 12, 0)
        kat, _ = ap.einstufen(pr(body="Status: in Arbeit (20.11. 10:30)"), jetzt)
        self.assertEqual(kat, "verwaist")
        kat, _ = ap.einstufen(pr(body="Status: in Arbeit (20.11. 11:30)"), jetzt)
        self.assertEqual(kat, "belegt")
        kat, _ = ap.einstufen(pr(body="Status: in Arbeit"), jetzt, commit_zeit=lambda p: jetzt - timedelta(hours=3))
        self.assertEqual(kat, "verwaist")
        kat, hinweis = ap.einstufen(pr(), jetzt, checks=lambda p: ("grün", "grün (3 Checks)"))
        self.assertEqual((kat, hinweis), ("fertig", "fertig, grün: mergen"))
        kat, _ = ap.einstufen(pr(), jetzt, checks=lambda p: ("rot", "rot: test (failure)"))
        self.assertEqual(kat, "fertig-rot")
        self.assertEqual(ap.einstufen(pr(login="jemand"), jetzt)[0], "fremd")
        self.assertEqual(ap.einstufen(pr(titel="Bump x"), jetzt)[0], "andere")
        self.assertEqual(ap.einstufen(pr(body="Status: blockiert (Gerät)"), jetzt)[0], "blockiert")


class ChecksTest(unittest.TestCase):
    @staticmethod
    def lauf(name, status="completed", conclusion="success", nummer=1):
        return {"name": name, "status": status, "conclusion": conclusion, "id": nummer}

    def alle(self, **abweichung):
        laeufe = [self.lauf(n, nummer=i) for i, n in enumerate(ap.PFLICHT_CHECKS, 1)]
        for name, wert in abweichung.items():
            laeufe.append(self.lauf(name.replace("_", "-"), nummer=99, **wert))
        return laeufe

    def test_zustaende(self):
        self.assertEqual(ap.bewerte_checks([])[0], "wartet")
        self.assertEqual(ap.bewerte_checks(self.alle())[0], "grün")
        self.assertEqual(ap.bewerte_checks(self.alle(test={"status": "in_progress", "conclusion": None}))[0], "läuft")
        self.assertEqual(ap.bewerte_checks(self.alle(test={"conclusion": "failure"}))[0], "rot")
        self.assertEqual(ap.bewerte_checks(self.alle(pi_audio={"conclusion": "skipped"}))[0], "fehlt")
        self.assertEqual(ap.bewerte_checks([self.lauf("firmware")])[0], "wartet")

    def test_neuester_lauf_zaehlt(self):
        laeufe = self.alle()
        laeufe.insert(0, self.lauf("test", conclusion="failure", nummer=0))
        self.assertEqual(ap.bewerte_checks(laeufe)[0], "grün")


ARBEITSLISTE = """# Arbeitsliste

### A1 · Erster Punkt
- Rolle: Bauen · Prio: 1 · Status: erledigt (PR #63, 20.11.2026)

### B1 · Zweiter Punkt (Kinder)
- Rolle: Bauen · Prio: 2 (vorher 3) · Status: offen · Nach A1 · Bezug: Nr. 1

### C1 · Wartet
- Rolle: Bauen · Prio: 1 · Status: offen · Nach N1121-0607-a

### N1121-0607-a · Neu
- Rolle: Prüfen · Prio: 1 · Status: offen (Teil 1 von 2 erledigt, PR #75)

### H5 · Recherche
- Rolle: Recherche · Prio: 1 · Status: offen
"""


class ArbeitslisteTest(unittest.TestCase):
    def test_lesen(self):
        punkte = ap.lies_arbeitsliste(ARBEITSLISTE)
        self.assertEqual([p.id for p in punkte], ["A1", "B1", "C1", "N1121-0607-a", "H5"])
        self.assertEqual((punkte[1].prio, punkte[1].nach, punkte[1].rolle), (2, ["A1"], "Bauen"))
        self.assertEqual(punkte[2].nach, ["N1121-0607-a"])
        self.assertTrue(punkte[0].erledigt)
        self.assertTrue(punkte[3].offen)

    def test_freie_punkte(self):
        punkte = ap.lies_arbeitsliste(ARBEITSLISTE)
        self.assertEqual([p.id for p in ap.freie_punkte(punkte, set())], ["N1121-0607-a", "H5", "B1"])
        self.assertEqual([p.id for p in ap.freie_punkte(punkte, {"H5"})], ["N1121-0607-a", "B1"])

    def test_nach_zaehlt_auch_das_archiv(self):
        # Fassung 9: Erledigte Punkte stehen im Archiv. „Nach A1“ bleibt erfüllt, „Nach X9“ (nirgends) nicht.
        liste = ARBEITSLISTE.replace("### A1 · Erster Punkt\n- Rolle: Bauen · Prio: 1 · Status: erledigt (PR #63, 20.11.2026)\n", "")
        archiv = ap.lies_arbeitsliste("### A1 · Erster Punkt\n- Rolle: Bauen · Prio: 1 · Status: erledigt (PR #63, 20.11.2026)\n"
                                      "### N1121-0607-a · Alt\n- Rolle: Prüfen · Prio: 1 · Status: erledigt (PR #1, 01.11.2026)\n")
        punkte = ap.lies_arbeitsliste(liste)
        self.assertNotIn("A1", [p.id for p in punkte])
        self.assertEqual([p.id for p in ap.freie_punkte(punkte, set())], ["N1121-0607-a", "H5"], "ohne Archiv fehlt B1")
        # Steht eine ID in beiden Dateien, gilt die Arbeitsliste: N1121-0607-a ist dort offen, C1 wartet weiter.
        self.assertEqual([p.id for p in ap.freie_punkte(punkte, set(), archiv)], ["N1121-0607-a", "H5", "B1"])

    def test_listen_im_repo(self):
        punkte = ap.lies_arbeitsliste(ap.ARBEITSLISTE.read_text(encoding="utf-8"))
        archiv = ap.lies_arbeitsliste(ap.ARCHIV.read_text(encoding="utf-8"))
        self.assertTrue(punkte and archiv)
        self.assertFalse({p.id for p in punkte} & {p.id for p in archiv}, "eine ID steht nur in einer der beiden Dateien")
        for punkt in punkte + archiv:
            self.assertTrue(punkt.rolle and punkt.status, punkt.id)
        self.assertFalse([p.id for p in punkte if p.erledigt or p.status.startswith("blockiert (ruht")],
                         "Erledigtes, Verworfenes und Ruhendes gehört ins Archiv")
        self.assertFalse([p.id for p in archiv if p.offen], "im Archiv steht nichts Offenes")
        bekannt = {p.id for p in punkte + archiv}
        self.assertFalse([p.id for p in punkte if p.offen and any(n not in bekannt for n in p.nach)],
                         "„Nach …“ nennt nur Punkte, die es gibt")


FAHRPLAN = """| Rolle | Zeit | Wochenmodus | Endspurt |
|---|---|---|---|
| Prüfen | 23:23 | arbeiten Mo Mi Fr So | arbeiten |
| Bauen | 00:37 | Pause | arbeiten |
| Bauen | 06:37 | arbeiten | arbeiten |
| Planen & Bericht | 18:07 | arbeiten | arbeiten |
"""


class FahrplanTest(unittest.TestCase):
    zeilen = ap.lies_fahrplan(FAHRPLAN)

    def entscheide(self, rolle, zeit):
        return ap.entscheide_fahrplan(self.zeilen, rolle, zeit)[0]

    def test_lesen(self):
        self.assertEqual(len(self.zeilen), 4)
        self.assertEqual(self.zeilen[1], ("Bauen", 37, "Pause", "arbeiten"))

    def test_wochenmodus_und_endspurt(self):
        # 23.11.2026 ist ein Montag, 24.11. ein Dienstag, 26.11. ein Donnerstag.
        self.assertFalse(self.entscheide("Bauen", b(2026, 11, 24, 0, 38)))
        self.assertTrue(self.entscheide("Bauen", b(2026, 11, 24, 6, 40)))
        self.assertTrue(self.entscheide("Bauen", b(2026, 11, 27, 0, 38)))  # Fr 00:38 ist noch Endspurt

    def test_tage_und_verspaetung(self):
        self.assertTrue(self.entscheide("Prüfen", b(2026, 11, 23, 23, 30)))   # Montag
        self.assertFalse(self.entscheide("Prüfen", b(2026, 11, 24, 23, 25)))  # Dienstag
        self.assertTrue(self.entscheide("Planen & Bericht", b(2026, 11, 24, 18, 50)))
        self.assertTrue(self.entscheide("Planen", b(2026, 11, 24, 18, 9)))

    def test_unbekannt_arbeitet(self):
        self.assertTrue(self.entscheide("Recherche", b(2026, 11, 24, 12, 0)))


def eintrag(zeit, text, login="manuelpicard"):
    return {"created_at": zeit.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "body": text,
            "user": {"login": login}}


class WochenbudgetTest(unittest.TestCase):
    # 27.11.2026 ist ein Freitag, 30.11. ein Montag, 03.12. ein Donnerstag.
    beginn, bis = b(2026, 11, 27, 8), b(2026, 12, 3, 7)

    def test_lesen(self):
        self.assertEqual(ap.lies_wochenbudget("x\nWochenbudget im Wochenmodus: 150 Minuten\n"), 150)
        self.assertEqual(ap.lies_wochenbudget("**Wochenbudget im Wochenmodus:** 90 Minuten"), 90)
        self.assertIsNone(ap.lies_wochenbudget("- **Wochenbudget:** Im Wochenmodus teilen sich drei Rollen 150 Minuten"))
        self.assertIsNone(ap.lies_wochenbudget("- 27.11.2026: Wochenbudget: 150 → 110 Minuten"))
        self.assertIsNone(ap.lies_wochenbudget(""))

    def test_wochenbeginn(self):
        self.assertEqual(ap.wochenbeginn(b(2026, 11, 22, 16, 45)), b(2026, 11, 20, 8))
        self.assertEqual(ap.wochenbeginn(b(2026, 11, 27, 7, 59)), b(2026, 11, 20, 8))
        self.assertEqual(ap.wochenbeginn(b(2026, 11, 27, 8, 0)), b(2026, 11, 27, 8))
        self.assertEqual(ap.wochenbeginn(datetime(2026, 11, 27, 7, 30, tzinfo=timezone.utc)), b(2026, 11, 27, 8))
        self.assertEqual(ap.endspurt_beginn(b(2026, 11, 27, 8)), self.bis)

    def test_verbrauch(self):
        eintraege = [
            eintrag(b(2026, 11, 27, 6, 40), "Start · Bauen · Fr 27.11. 06:40"),             # vor Wochenbeginn
            eintrag(b(2026, 11, 27, 9, 0), "Ende · Bauen · Fr 27.11. 09:00 · fertig"),
            eintrag(b(2026, 11, 27, 11, 55), "Start · Recherche · Fr 27.11. 11:55"),
            eintrag(b(2026, 11, 27, 12, 35), "Ende · Recherche · Fr 27.11. 12:35 · R3"),    # 40 × 1 (Opus)
            eintrag(b(2026, 11, 27, 18, 8), "Start · Planen & Bericht · Fr 27.11. 18:08"),  # zählt nicht
            eintrag(b(2026, 11, 27, 23, 25), "Start · Prüfen · Fr 27.11. 23:25"),           # ohne Ende: 45 × 2 (Fable)
            eintrag(b(2026, 11, 28, 6, 38), "Start · Bauen · Sa 28.11. 06:38"),
            eintrag(b(2026, 11, 28, 7, 8), "Ende · Bauen · Sa 28.11. 07:08 · B4 gemergt"),  # 30 × 2
            eintrag(b(2026, 11, 29, 6, 38), "Start · Bauen · So 29.11. 06:38"),             # läuft seit 10 min: × 2
            eintrag(b(2026, 11, 29, 6, 39), "Kein Laufeintrag"),
        ]
        verbrauch = ap.wochenverbrauch(eintraege, self.beginn, self.bis, b(2026, 11, 29, 6, 48))
        self.assertAlmostEqual(verbrauch, 40 + 2 * (45 + 30 + 10))
        self.assertEqual(ap.wochenverbrauch([], self.beginn, self.bis, b(2026, 11, 29, 6, 48)), 0)
        with mock.patch.object(ap, "GEWICHT", {"bauen": 1.0, "prüfen": 1.0, "recherche": 0.5}):   # wie bis Fassung 8
            self.assertAlmostEqual(ap.wochenverbrauch(eintraege, self.beginn, self.bis, b(2026, 11, 29, 6, 48)),
                                   20 + 45 + 30 + 10)

    def test_gewichte_lesen(self):
        zeile = "Gewichte im Wochenbudget: Bauen 2 · Prüfen 2,5 · Recherche 1"
        self.assertEqual(ap.lies_gewichte("x\n" + zeile + "\n"), {"bauen": 2.0, "prüfen": 2.5, "recherche": 1.0})
        self.assertEqual(ap.lies_gewichte("**Gewichte im Wochenbudget:** Bauen 1 · Prüfen 1 · Recherche 0.5"),
                         {"bauen": 1.0, "prüfen": 1.0, "recherche": 0.5})
        self.assertIsNone(ap.lies_gewichte("Gewichte im Wochenbudget: Bauen 2 · Prüfen 2"), "unvollständig")
        self.assertIsNone(ap.lies_gewichte("Gewichte im Wochenbudget: Bauen 0 · Prüfen 2 · Recherche 1"), "null bremst nie")
        self.assertIsNone(ap.lies_gewichte("Gewichte im Wochenbudget: Bauen 99 · Prüfen 2 · Recherche 1"))
        self.assertIsNone(ap.lies_gewichte("- 04.12.2026: Gewichte geändert, Bauen 2"))
        self.assertIsNone(ap.lies_gewichte(""))

    def test_fahrplan_im_repo_nennt_budget_und_gewichte(self):
        text = ap.FAHRPLAN.read_text(encoding="utf-8")
        self.assertIsNotNone(ap.lies_wochenbudget(text))
        self.assertEqual(ap.lies_gewichte(text), ap.GEWICHT, "Zeile in fahrplan.md und Standard in ap.py sind gleich")
        self.assertEqual(ap.lies_neustart(text), ap.NEUSTART)

    def test_zweiter_start_ohne_ende(self):
        eintraege = [
            eintrag(b(2026, 11, 28, 6, 38), "Start · Bauen · Sa 28.11. 06:38"),
            eintrag(b(2026, 11, 29, 6, 38), "Start · Bauen · So 29.11. 06:38"),
            eintrag(b(2026, 11, 29, 7, 0), "Ende · Bauen · So 29.11. 07:00"),
        ]
        self.assertAlmostEqual(ap.wochenverbrauch(eintraege, self.beginn, self.bis, b(2026, 11, 30, 8)), 2 * (45 + 22))


class ZugleichTest(unittest.TestCase):
    """Seit Fassung 20 laufen bis zu drei Läufe zugleich (Punkt N1223-1807-a): Ein zweiter Start derselben Rolle ist
    kein Zeichen, dass der erste abbrach."""
    beginn = b(2026, 12, 18, 8)
    bis = beginn + timedelta(days=7)

    def verbrauch(self, eintraege, zeit):
        return ap.wochenverbrauch([e for e in eintraege if ap.iso(e["created_at"]) <= zeit], self.beginn, self.bis, zeit)

    def abbrueche(self, eintraege, zeit):
        return ap.abbrueche([e for e in eintraege if ap.iso(e["created_at"]) <= zeit], self.beginn, self.bis, zeit)

    def test_zwei_laeufe_ueberlappen(self):
        eintraege = [
            eintrag(b(2026, 12, 19, 9, 37), "Start · Bauen · Sa 19.12. 09:37"),
            eintrag(b(2026, 12, 19, 11, 0), "Start · Bauen · Sa 19.12. 11:00"),
            eintrag(b(2026, 12, 19, 12, 0), "Ende · Bauen · Sa 19.12. 12:00 · Tag 4"),
            eintrag(b(2026, 12, 19, 13, 0), "Ende · Bauen · Sa 19.12. 13:00 · Tag 5"),
        ]
        for zeit in (b(2026, 12, 19, 11, 5), b(2026, 12, 19, 12, 5), b(2026, 12, 19, 13, 0), b(2026, 12, 20, 9, 0)):
            self.assertEqual(self.abbrueche(eintraege, zeit), [], zeit)
        self.assertEqual([(l.start, l.ende) for l in ap.lies_laeufe(eintraege)],
                         [(b(2026, 12, 19, 9, 37), b(2026, 12, 19, 12, 0)), (b(2026, 12, 19, 11, 0), b(2026, 12, 19, 13, 0))])
        self.assertAlmostEqual(self.verbrauch(eintraege, b(2026, 12, 20, 9)), 2 * (143 + 120))

    def test_laufprotokoll_vom_22_und_23_12(self):
        # Echte Einträge (gelesen am 23.12.2026). Bis dahin meldete `lage` hier zwei Abbrüche, die keine waren.
        eintraege = [
            eintrag(b(2026, 12, 22, 9, 46), "Start · Bauen · Di 22.12. 09:46"),
            eintrag(b(2026, 12, 22, 15, 54), "Start · Bauen · Di 22.12. 15:54"),
            eintrag(b(2026, 12, 22, 16, 7), "Ende · Bauen · Di 22.12. 16:07 · abgelöst"),
            eintrag(b(2026, 12, 22, 16, 8), "Ende · Bauen · Di 22.12. 16:07 · Staffel 2, Tag 3"),
            eintrag(b(2026, 12, 23, 7, 22), "Start · Bauen · Mi 23.12. 07:22"),
            eintrag(b(2026, 12, 23, 12, 22), "Start · Bauen · Mi 23.12. 12:21"),
            eintrag(b(2026, 12, 23, 12, 24), "Ende · Bauen · Mi 23.12. 12:24 · Staffel 3, Tag 1"),
            eintrag(b(2026, 12, 23, 12, 37), "Start · Bauen · Mi 23.12. 12:37"),
            eintrag(b(2026, 12, 23, 14, 7), "Ende · Bauen · Mi 23.12. 14:07 · Staffel 2, Tag 4"),
            eintrag(b(2026, 12, 23, 14, 32), "Ende · Bauen · Mi 23.12. 14:32 · Staffel 2, Tag 5"),
        ]
        self.assertEqual(self.abbrueche(eintraege, b(2026, 12, 22, 12, 0)), [], "läuft noch")
        self.assertEqual(self.abbrueche(eintraege, b(2026, 12, 22, 13, 0)), [(b(2026, 12, 22, 9, 46), "Bauen")])
        self.assertEqual(self.abbrueche(eintraege, b(2026, 12, 22, 16, 10)), [], "ein spätes Ende hebt den Abbruch auf")
        self.assertEqual(self.abbrueche(eintraege, b(2026, 12, 23, 14, 45)), [])
        # Kein Lauf zählt mehr nur pauschal 45 Minuten: 240 (Höchstwert) und 13, dann 240, 2 und 90.
        self.assertAlmostEqual(self.verbrauch(eintraege, b(2026, 12, 23, 14, 45)), 2 * (240 + 13 + 240 + 2 + 90))

    def test_echter_abbruch_bleibt_auch_bei_spaeteren_laeufen(self):
        """Ein Ende gehört nicht einfach zum ältesten Start: Sonst nähme es ein Lauf dem abgebrochenen ab."""
        abgebrochen = b(2026, 12, 19, 9, 37)
        eintraege = [eintrag(abgebrochen, "Start · Bauen · Sa 19.12. 09:37")]
        for stunde in (12, 15, 18):
            eintraege += [eintrag(b(2026, 12, 19, stunde, 37), f"Start · Bauen · Sa 19.12. {stunde}:37"),
                          eintrag(b(2026, 12, 19, stunde + 1, 37), f"Ende · Bauen · Sa 19.12. {stunde + 1}:37 · fertig")]
        for zeit in (b(2026, 12, 19, 12, 40), b(2026, 12, 19, 14, 0), b(2026, 12, 19, 18, 40), b(2026, 12, 21, 6, 0)):
            self.assertEqual(self.abbrueche(eintraege, zeit), [(abgebrochen, "Bauen")], zeit)
        self.assertAlmostEqual(self.verbrauch(eintraege, b(2026, 12, 21, 6)), 2 * (45 + 3 * 60))
        # Auch ein langer Lauf nimmt dem abgebrochenen das Ende nicht weg.
        lang = eintraege + [eintrag(b(2026, 12, 20, 2, 37), "Start · Bauen · So 20.12. 02:37"),
                            eintrag(b(2026, 12, 20, 7, 0), "Ende · Bauen · So 20.12. 07:00 · fertig")]
        self.assertEqual(self.abbrueche(lang, b(2026, 12, 21, 6)), [(abgebrochen, "Bauen")])

    def test_ende_nennt_seinen_start(self):
        """Seit 23.12.2026 nennt `lauf … ende` den Start, den sich `lauf … start` im selben Container gemerkt hat."""
        eintraege = []

        def posten(pfad, methode="GET", daten=None):
            eintraege.append(eintrag(uhr, daten["body"]))

        with tempfile.TemporaryDirectory() as ordner, mock.patch.object(ap, "finde_issue", return_value=1), \
                mock.patch.object(ap, "gh", side_effect=posten), mock.patch.object(ap, "eigene_kommentare", return_value=[]), \
                contextlib.redirect_stdout(io.StringIO()):
            for uhr, container, art in ((b(2026, 12, 23, 7, 22), "a", "start"), (b(2026, 12, 23, 12, 21), "b", "start"),
                                        (b(2026, 12, 23, 12, 24), "a", "ende"), (b(2026, 12, 23, 12, 25), "a", "ende")):
                with mock.patch.object(ap, "START_MERKER", Path(ordner) / container), mock.patch.object(ap, "jetzt", return_value=uhr):
                    self.assertEqual(ap.befehl_lauf("Bauen", art, "Tag 1" if art == "ende" else ""), 0)
            with mock.patch.object(ap, "START_MERKER", Path(ordner) / "a"):
                self.assertEqual(ap.gemerkter_start("Prüfen"), "", "gehört einer anderen Rolle")
                self.assertEqual(ap.gemerkter_start("Bauen"), "Mi 23.12. 07:22")
                with mock.patch.object(ap, "gh", side_effect=ap.GhFehler("500")), \
                        mock.patch.object(ap, "jetzt", return_value=b(2026, 12, 23, 15, 38)), self.assertRaises(ap.GhFehler):
                    ap.befehl_lauf("Bauen", "start", "")
                self.assertEqual(ap.gemerkter_start("Bauen"), "", "ein gescheiterter Start lässt keinen alten Merker liegen")
            (Path(ordner) / "a").write_text("[]", encoding="utf-8")
            with mock.patch.object(ap, "START_MERKER", Path(ordner) / "a"):
                self.assertEqual(ap.gemerkter_start("Bauen"), "", "unlesbar")
        self.assertEqual(eintraege[2]["body"], "Ende · Bauen · Mi 23.12. 12:24 (Start Mi 23.12. 07:22) · Tag 1")
        # Das Ende geht an den Start von 07:22, obwohl der ältere als 175 Minuten ist; das doppelte Ende geht an keinen.
        self.assertEqual([l.ende for l in ap.lies_laeufe(eintraege)], [b(2026, 12, 23, 12, 24), None])
        self.assertEqual(self.abbrueche(eintraege, b(2026, 12, 23, 14, 0)), [])
        self.assertEqual(ap.laufende_werkstatt(eintraege, b(2026, 12, 23, 14, 0)), [(b(2026, 12, 23, 12, 21), "Bauen")])
        # An der Wochengrenze: Der Start liegt vor den Einträgen, das Ende nimmt dem neuen Lauf nichts weg.
        freitag = [eintrag(b(2026, 12, 18, 9, 37), "Start · Bauen · Fr 18.12. 09:37"),
                   eintrag(b(2026, 12, 18, 10, 30), "Ende · Bauen · Fr 18.12. 10:30 (Start Fr 18.12. 06:37) · fertig")]
        self.assertEqual(self.abbrueche(freitag, b(2026, 12, 18, 13, 0)), [(b(2026, 12, 18, 9, 37), "Bauen")])
        # Von Hand geschrieben und unvollständig: Dann gilt die Vermutung.
        von_hand = [freitag[0], eintrag(b(2026, 12, 18, 10, 30), "Ende · Bauen · Fr 18.12. 10:30 (Start 09:37) · fertig")]
        self.assertEqual(self.abbrueche(von_hand, b(2026, 12, 18, 13, 0)), [])
        # Ein Ende ohne Angabe nimmt keinen Start, den ein anderes Ende nennt.
        gemischt = [eintrag(b(2026, 12, 19, 9, 37), "Start · Bauen · Sa 19.12. 09:37"),
                    eintrag(b(2026, 12, 19, 10, 0), "Start · Bauen · Sa 19.12. 10:00"),
                    eintrag(b(2026, 12, 19, 11, 0), "Ende · Bauen · Sa 19.12. 11:00 · ohne Angabe"),
                    eintrag(b(2026, 12, 19, 12, 0), "Ende · Bauen · Sa 19.12. 12:00 (Start Sa 19.12. 09:37) · fertig")]
        self.assertEqual([l.ende for l in ap.lies_laeufe(gemischt)], [b(2026, 12, 19, 12, 0), b(2026, 12, 19, 11, 0)])

    def test_ende_ohne_eigenen_start(self):
        """25.12.2026: Ein Lauf, der nie einen Start eingetragen hat, meldete ein Ende. Es traf den Lauf, der gerade arbeitete."""
        protokoll = []

        def posten(pfad, methode="GET", daten=None):
            protokoll.append(eintrag(uhr, daten["body"]))

        def melde(sitzung, container, zeit, art, fehler=None):
            nonlocal uhr
            uhr = zeit
            with mock.patch.dict(ap.os.environ, {"CLAUDE_CODE_REMOTE_SESSION_ID": sitzung}), \
                    mock.patch.object(ap, "START_MERKER", Path(ordner) / container), mock.patch.object(ap, "jetzt", return_value=zeit), \
                    mock.patch.object(ap, "eigene_kommentare", side_effect=fehler or (lambda *a, **k: list(protokoll))), \
                    mock.patch.object(ap, "finde_issue", return_value=1), mock.patch.object(ap, "gh", side_effect=posten), \
                    contextlib.redirect_stdout(io.StringIO()):
                return ap.befehl_lauf("Bauen", art, "Tag 1" if art == "ende" else "")

        uhr = None
        with tempfile.TemporaryDirectory() as ordner:
            self.assertEqual(melde("cse_a", "a", b(2026, 12, 23, 15, 38), "start"), 0)
            self.assertEqual(melde("cse_b", "b", b(2026, 12, 23, 16, 0), "start"), 10, "es arbeitet schon jemand")
            self.assertEqual(melde("cse_b", "b", b(2026, 12, 23, 16, 1), "ende"), 0)
            self.assertEqual(protokoll[1]["body"], "Ende · Bauen · Mi 23.12. 16:01 (ohne Start) · Tag 1")
            self.assertEqual(ap.laufende_werkstatt(protokoll, b(2026, 12, 23, 16, 2)), [(b(2026, 12, 23, 15, 38), "Bauen")])
            # Neuer Container, der Merker ist weg: Die Kennung führt zum eigenen Start.
            self.assertRegex(protokoll[0]["body"], r"^Start · Bauen · Mi 23\.12\. 15:38 · Kennung [0-9a-f]{8}$")
            self.assertNotIn("cse_a", protokoll[0]["body"], "das Protokoll ist öffentlich")
            self.assertEqual(melde("cse_a", "neu", b(2026, 12, 23, 19, 33), "ende"), 0)
            self.assertEqual(protokoll[2]["body"], "Ende · Bauen · Mi 23.12. 19:33 (Start Mi 23.12. 15:38) · Tag 1")
            self.assertEqual([l.ende for l in ap.lies_laeufe(protokoll)], [b(2026, 12, 23, 19, 33)])
            # Nicht zu klären (keine Kennung oder Protokoll nicht lesbar): keine Angabe, es gilt die Vermutung.
            self.assertEqual(melde("", "c", b(2026, 12, 23, 20, 0), "ende"), 0)
            self.assertEqual(melde("cse_c", "c", b(2026, 12, 23, 20, 1), "ende", fehler=ap.GhFehler("500")), 0)
            self.assertEqual([e["body"] for e in protokoll[3:]],
                             ["Ende · Bauen · Mi 23.12. 20:00 · Tag 1", "Ende · Bauen · Mi 23.12. 20:01 · Tag 1"])
            self.assertEqual(melde("", "c", b(2026, 12, 23, 20, 2), "start"), 0)
            self.assertEqual(protokoll[-1]["body"], "Start · Bauen · Mi 23.12. 20:02", "ohne Sitzung keine Kennung")

    def test_start_im_protokoll(self):
        eintraege = [eintrag(b(2026, 12, 24, 9, 0), "Start · Prüfen · Do 24.12. 09:00 · Kennung 0123abcd"),
                     eintrag(b(2026, 12, 24, 8, 0), "Start · Bauen (Nacht) · Do 24.12. 08:00 · Kennung 0123abcd"),
                     eintrag(b(2026, 12, 24, 7, 0), "Start · Bauen · Do 24.12. 07:00 · Kennung 0123abcd"),
                     eintrag(b(2026, 12, 24, 9, 30), "Ende · Bauen · Do 24.12. 09:30 (Start Do 24.12. 08:00) · Kennung 0123abcd"),
                     eintrag(b(2026, 12, 24, 10, 0), "Start · Bauen · Do 24.12. 10:00")]
        self.assertEqual(ap.start_im_protokoll(eintraege, "Bauen", "0123abcd"), "Do 24.12. 08:00", "der jüngste eigene")
        self.assertEqual(ap.start_im_protokoll(eintraege[:4], "Bauen", "ffffffff"), "")
        self.assertEqual(ap.start_im_protokoll(eintraege[:4], "Bauen", ""), "")
        self.assertIsNone(ap.start_im_protokoll(eintraege, "Bauen", "ffffffff"), "Start 10:00 ohne Kennung ist offen")
        self.assertEqual(ap.start_im_protokoll(eintraege, "Prüfen", "ffffffff"), "", "andere Rolle")

    def test_start_von_hand(self):
        """Scheitert `lauf … start`, trägt der Lauf den Start von Hand ein, ohne Kennung. Sein Ende findet ihn trotzdem."""
        protokoll = [eintrag(b(2026, 12, 26, 15, 30), "Start · Bauen · Sa 26.12. 15:30 · Kennung 0123abcd"),
                     eintrag(b(2026, 12, 26, 15, 38), "Start · Bauen · Sa 26.12. 15:38")]

        def lesen(nummer, seit=None, seiten=1):
            return [e for e in protokoll if ap.iso(e["created_at"]) >= seit]

        def posten(pfad, methode="GET", daten=None):
            protokoll.append(eintrag(b(2026, 12, 26, 17, 30), daten["body"]))

        with mock.patch.object(ap, "kennung", return_value="ffffffff"), mock.patch.object(ap, "finde_issue", return_value=1), \
                mock.patch.object(ap, "START_MERKER", Path("/gibt/es/nicht/start.json")), \
                mock.patch.object(ap, "jetzt", return_value=b(2026, 12, 26, 17, 30)), mock.patch.object(ap, "gh", side_effect=posten), \
                mock.patch.object(ap, "eigene_kommentare", side_effect=lesen), contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(ap.befehl_lauf("Bauen", "ende", "Tag 1"), 0)
        self.assertEqual(protokoll[-1]["body"], "Ende · Bauen · Sa 26.12. 17:30 · Tag 1")
        self.assertEqual([l.ende for l in ap.lies_laeufe(protokoll)], [None, b(2026, 12, 26, 17, 30)])

    def test_eigener_start_reicht_eine_woche_zurueck(self):
        """Ein Lauf vom Samstag hängt am Wochenlimit und wacht erst am Freitag wieder auf, hier über den Jahreswechsel."""
        protokoll = [eintrag(b(2026, 12, 26, 15, 38), "Start · Bauen · Sa 26.12. 15:38 · Kennung 0123abcd")]
        with mock.patch.object(ap, "kennung", return_value="0123abcd"), mock.patch.object(ap, "finde_issues", return_value=[86]), \
                mock.patch.object(ap, "START_MERKER", Path("/gibt/es/nicht/start.json")), \
                mock.patch.object(ap, "eigene_kommentare",
                                  side_effect=lambda n, seit, seiten: [e for e in protokoll if ap.iso(e["created_at"]) >= seit]):
            self.assertEqual(ap.eigener_start("Bauen", b(2027, 1, 1, 11, 0)), "Sa 26.12. 15:38")
            self.assertIn("begann Sa 26.12. 15:38", ap.nach_dem_neustart(NachDemNeustartTest.zeilen, "Bauen", b(2027, 1, 1, 11, 0)))

    def test_gescheiterter_eintrag_nennt_die_zeile(self):
        ausgabe = io.StringIO()
        with mock.patch.object(ap, "kennung", return_value="0123abcd"), mock.patch.object(ap, "finde_issue", return_value=86), \
                mock.patch.object(ap, "START_MERKER", Path("/gibt/es/nicht/start.json")), \
                mock.patch.object(ap, "jetzt", return_value=b(2026, 12, 26, 15, 38)), \
                mock.patch.object(ap, "eigene_kommentare", return_value=[]), \
                mock.patch.object(ap, "gh", side_effect=ap.GhFehler("500")), contextlib.redirect_stdout(ausgabe):
            with self.assertRaises(ap.GhFehler):
                ap.befehl_lauf("Bauen", "start", "")
        self.assertIn("Issue #86 nachsehen", ausgabe.getvalue())
        self.assertIn("eintragen: Start · Bauen · Sa 26.12. 15:38 · Kennung 0123abcd\n", ausgabe.getvalue())
        # Kam der erste Eintrag doch an, steht der Start zweimal da und ist trotzdem ein Lauf.
        zeile = "Start · Bauen · Sa 26.12. 15:38 · Kennung 0123abcd"
        doppelt = [eintrag(b(2026, 12, 26, 15, 38), zeile), eintrag(b(2026, 12, 26, 15, 41), zeile),
                   eintrag(b(2026, 12, 26, 17, 30), "Ende · Bauen · Sa 26.12. 17:30 (Start Sa 26.12. 15:38) · Tag 1")]
        self.assertEqual([(l.start, l.ende) for l in ap.lies_laeufe(doppelt)],
                         [(b(2026, 12, 26, 15, 38), b(2026, 12, 26, 17, 30))])

    def test_ende_ohne_angabe_zuerst_an_starts_ohne_kennung(self):
        eintraege = [eintrag(b(2026, 12, 26, 6, 38), "Start · Bauen · Sa 26.12. 06:38"),   # von Hand, dann abgebrochen
                     eintrag(b(2026, 12, 26, 15, 38), "Start · Bauen · Sa 26.12. 15:38 · Kennung 0123abcd"),
                     eintrag(b(2026, 12, 26, 16, 0), "Ende · Bauen · Sa 26.12. 16:00 · nicht zu klären")]
        self.assertEqual(ap.laufende_werkstatt(eintraege, b(2026, 12, 26, 16, 1)), [(b(2026, 12, 26, 15, 38), "Bauen")])

    def test_wochenbericht(self):
        alt = eintrag(b(2026, 12, 25, 8, 3), "Ende · Planen & Bericht · Fr 25.12. 08:03 (Start Mi 23.12. 18:08) · nur fertig gemacht")
        ohne = eintrag(b(2026, 12, 25, 8, 4), "Ende · Planen & Bericht · Fr 25.12. 08:04 (ohne Start) · nichts")
        start = eintrag(b(2026, 12, 25, 18, 8), "Start · Planen & Bericht · Fr 25.12. 18:08 · Kennung 0123abcd")
        ende = eintrag(b(2026, 12, 25, 19, 0), "Ende · Planen & Bericht · Fr 25.12. 19:00 (Start Fr 25.12. 18:08) · Bericht")
        self.assertFalse(ap.wochenbericht_da([alt, ohne, start]))
        self.assertTrue(ap.wochenbericht_da([alt, ohne, start, ende]))

    def test_keine_antwort_von_github(self):
        with mock.patch.object(ap.subprocess, "run", side_effect=subprocess.TimeoutExpired("gh", 90)), \
                mock.patch.object(ap, "kennung", return_value="0123abcd"), \
                mock.patch.object(ap, "START_MERKER", Path("/gibt/es/nicht/start.json")):
            with self.assertRaisesRegex(ap.GhFehler, "keine Antwort"):
                ap.gh("repos/x")
            self.assertIsNone(ap.eigener_start("Bauen", b(2026, 12, 25, 8, 2)))

    def test_kein_fehlalarm_nach_dem_loesen(self):
        eintraege = [
            eintrag(b(2026, 12, 19, 9, 37), "Start · Bauen · Sa 19.12. 09:37"),     # beide bricht das Limit ab
            eintrag(b(2026, 12, 19, 11, 30), "Start · Bauen · Sa 19.12. 11:30"),
            eintrag(b(2026, 12, 19, 12, 45), "Notbremse · gelöst · Sa 19.12. 12:45 · Absturz"),
            eintrag(b(2026, 12, 19, 12, 50), "Start · Bauen · Sa 19.12. 12:50"),
            eintrag(b(2026, 12, 19, 13, 50), "Ende · Bauen · Sa 19.12. 13:50 · fertig"),
        ]
        self.assertEqual(self.abbrueche(eintraege, b(2026, 12, 19, 18, 0)), [])
        self.assertAlmostEqual(self.verbrauch(eintraege, b(2026, 12, 19, 18, 0)), 2 * (45 + 45 + 60))

    def test_rollen_und_ende_ohne_start(self):
        eintraege = [
            eintrag(b(2026, 12, 19, 7, 0), "Ende · Bauen · Sa 19.12. 07:00 · Start lag davor"),
            eintrag(b(2026, 12, 19, 9, 0), "Start · Prüfen · Sa 19.12. 09:00"),
            eintrag(b(2026, 12, 19, 9, 37), "Start · Bauen (Weihnachts-Aktion) · Sa 19.12. 09:37"),
            eintrag(b(2026, 12, 19, 10, 0), "Ende · Bauen · Sa 19.12. 10:00 · fertig"),
        ]
        self.assertEqual([l.ende for l in ap.lies_laeufe(eintraege)], [None, b(2026, 12, 19, 10, 0)])
        self.assertEqual(self.abbrueche(eintraege, b(2026, 12, 19, 13, 0)), [(b(2026, 12, 19, 9, 0), "Prüfen")])
        self.assertEqual(ap.lies_laeufe([]), [])


class AktionTest(unittest.TestCase):
    """Seit 22.12.2026: Aktion, in der die Nutzung nur halb zählt, und ein Zeitraum ohne Bremse."""
    ZEILE = "Nutzung zählt anders: 21.12.2026 20:00 bis 04.01.2027 01:00 · mal 0,5"

    def test_lesen(self):
        self.assertEqual(ap.lies_aktionen("x\n" + self.ZEILE + "\n"), [(b(2026, 12, 21, 20), b(2027, 1, 4, 1), 0.5)])
        self.assertEqual(ap.lies_aktionen(""), [])
        self.assertEqual(ap.lies_aktionen(self.ZEILE.replace("0,5", "0")), [], "null bremst nie")
        self.assertEqual(ap.lies_aktionen(self.ZEILE.replace("04.01.2027", "04.01.2026")), [], "Ende vor Beginn")
        self.assertEqual(ap.lies_aktionen(self.ZEILE.replace("21.12.", "41.12.")), [], "kein Datum")

    def test_verbrauch_zaehlt_halb(self):
        beginn = b(2026, 12, 18, 8)
        eintraege = [
            eintrag(b(2026, 12, 20, 15, 37), "Start · Bauen · So 20.12. 15:37"),
            eintrag(b(2026, 12, 20, 16, 37), "Ende · Bauen · So 20.12. 16:37 · vor der Aktion"),   # 60 × 2
            eintrag(b(2026, 12, 21, 23, 23), "Start · Prüfen · Mo 21.12. 23:23"),
            eintrag(b(2026, 12, 22, 0, 23), "Ende · Prüfen · Di 22.12. 00:23 · in der Aktion"),    # 60 × 2 × 0,5
            eintrag(b(2026, 12, 22, 6, 37), "Start · Bauen · Di 22.12. 06:37"),                    # ohne Ende: 45 × 2 × 0,5
            eintrag(b(2026, 12, 22, 9, 37), "Start · Bauen · Di 22.12. 09:37"),
            eintrag(b(2026, 12, 22, 10, 7), "Ende · Bauen · Di 22.12. 10:07 · fertig"),            # 30 × 2 × 0,5
        ]
        with mock.patch.object(ap, "AKTIONEN", ap.lies_aktionen(self.ZEILE)):
            verbrauch = ap.wochenverbrauch(eintraege, beginn, beginn + timedelta(days=7), b(2026, 12, 22, 11))
            self.assertEqual(ap.aktionsfaktor(b(2027, 1, 4, 0, 59)), 0.5)
            self.assertEqual(ap.aktionsfaktor(b(2027, 1, 4, 1, 0)), 1.0)
        self.assertAlmostEqual(verbrauch, 120 + 60 + 45 + 30)

    def test_ohne_bremse(self):
        text = "Ohne Bremse: 22.12.2026 09:00 bis 25.12.2026 08:00"
        self.assertEqual(ap.ohne_bremse_bis(text, b(2026, 12, 22, 9, 0)), b(2026, 12, 25, 8))
        self.assertIsNone(ap.ohne_bremse_bis(text, b(2026, 12, 25, 8, 0)))
        self.assertIsNone(ap.ohne_bremse_bis(text, b(2026, 12, 22, 8, 59)))
        self.assertIsNone(ap.ohne_bremse_bis("", b(2026, 12, 22, 12)))

    def test_wochenbudget_befristet(self):
        text = ("Wochenbudget befristet: 25.12.2026 08:00 bis 01.01.2027 08:00 · 2400 Minuten\n\n"
                "Wochenbudget für die ganze Woche: 1750 Minuten\n")
        self.assertEqual(ap.lies_wochenbudget(text, b(2026, 12, 25, 8, 0)), 2400)
        self.assertEqual(ap.lies_wochenbudget(text, b(2027, 1, 1, 7, 59)), 2400)
        self.assertEqual(ap.lies_wochenbudget(text, b(2027, 1, 1, 8, 0)), 1750, "danach gilt von selbst das alte Budget")
        self.assertEqual(ap.lies_wochenbudget(text, b(2026, 12, 25, 7, 59)), 1750)
        self.assertEqual(ap.lies_wochenbudget(text), 1750, "ohne Zeitpunkt zählt nur die feste Zeile")
        for kaputt in (text.replace("25.12.", "45.12."), text.replace("2400", "0"), text.replace("01.01.2027", "01.01.2026")):
            self.assertEqual(ap.lies_wochenbudget(kaputt, b(2026, 12, 28, 12)), 1750, kaputt)

    def test_nur_ein_lauf_an_der_werkstatt(self):
        start = eintrag(b(2026, 12, 22, 6, 37), "Start · Bauen · Di 22.12. 06:37")
        ende = eintrag(b(2026, 12, 22, 9, 0), "Ende · Bauen · Di 22.12. 09:00 · fertig")
        planen = eintrag(b(2026, 12, 22, 9, 1), "Start · Planen & Bericht · Di 22.12. 09:01")
        self.assertEqual(ap.laufende_werkstatt([start], b(2026, 12, 22, 9, 30)), [(b(2026, 12, 22, 6, 37), "Bauen")])
        self.assertEqual(ap.laufende_werkstatt([start], b(2026, 12, 22, 9, 37)), [], "nach drei Stunden gilt er als abgebrochen")
        self.assertEqual(ap.laufende_werkstatt([start, ende, planen], b(2026, 12, 22, 9, 30)), [])
        zweiter = eintrag(b(2026, 12, 22, 7, 0), "Start · Bauen · Di 22.12. 07:00")
        self.assertEqual([z for z, _ in ap.laufende_werkstatt([start, zweiter, ende], b(2026, 12, 22, 9, 10))],
                         [b(2026, 12, 22, 7, 0)], "ein Ende gehört zum ältesten Start derselben Rolle")
        for schon, rolle, erwartet, gepostet in (([], "Prüfen", 0, 1), ([start], "Prüfen", 10, 0),
                                                 ([start], "Bauen", 10, 0), ([start], "Planen & Bericht", 0, 1)):
            with mock.patch.object(ap, "finde_issue", return_value=1), mock.patch.object(ap, "gh") as gh, \
                    mock.patch.object(ap, "eigene_kommentare", return_value=schon), \
                    mock.patch.object(ap, "START_MERKER", Path("/gibt/es/nicht/start.json")), \
                    mock.patch.object(ap, "jetzt", return_value=b(2026, 12, 22, 8, 0)), \
                    contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(ap.befehl_lauf(rolle, "start", ""), erwartet, rolle)
                self.assertEqual(gh.call_count, gepostet, rolle)
                self.assertEqual(ap.befehl_lauf("Bauen", "ende", "fertig"), 0, "ein Ende wird immer eingetragen")


class NotbremseTest(unittest.TestCase):
    """Fassung 9: Bricht ein Lauf vor dem Endspurt ab, arbeitet bis zum Neustart nur die Folgen-Werkstatt."""
    # 27.11.2026 ist ein Freitag, 01.12. ein Dienstag, 03.12. ein Donnerstag.
    beginn, bis = b(2026, 11, 27, 8), b(2026, 12, 3, 7)

    def test_woche_bis_04_12(self):
        # Das Laufprotokoll der Woche, in der das Limit am Dienstag griff (gelesen am 04.12.2026).
        eintraege = [
            eintrag(b(2026, 11, 30, 23, 23), "Start · Prüfen · Mo 30.11. 23:23"),
            eintrag(b(2026, 12, 1, 11, 54), "Start · Recherche · Di 01.12. 11:54"),
            eintrag(b(2026, 12, 1, 12, 15), "Ende · Recherche · Di 01.12. 12:15 · Kein Punkt frei"),
            eintrag(b(2026, 12, 1, 13, 38), "Start · Bauen · Di 01.12. 13:37"),
            eintrag(b(2026, 12, 1, 18, 9), "Start · Planen & Bericht · Di 01.12. 18:09"),
            eintrag(b(2026, 12, 1, 18, 42), "Ende · Planen & Bericht · Di 01.12. 18:42 · Planung #218"),
            eintrag(b(2026, 12, 1, 19, 38), "Start · Bauen · Di 01.12. 19:38"),
            eintrag(b(2026, 12, 1, 20, 31), "Ende · Bauen · Di 01.12. 20:31 · PR #219 gemergt"),
            eintrag(b(2026, 12, 1, 23, 23), "Start · Prüfen · Di 01.12. 23:23"),
        ]
        finde = lambda zeit: ap.abbrueche([e for e in eintraege if ap.iso(e["created_at"]) <= zeit], self.beginn, self.bis, zeit)
        self.assertEqual(finde(b(2026, 12, 1, 1, 0)), [], "nach 97 Minuten ist ein Lauf noch nicht abgebrochen")
        self.assertEqual(finde(b(2026, 12, 1, 6, 37)), [(b(2026, 11, 30, 23, 23), "Prüfen")], "schon am Dienstagmorgen")
        # Der zweite Start von Bauen zeigt: Der erste hat nie ein Ende gemeldet.
        self.assertEqual([name for _, name in finde(b(2026, 12, 1, 19, 40))], ["Prüfen", "Bauen"])
        self.assertEqual([name for _, name in finde(b(2026, 12, 2, 6, 37))], ["Prüfen", "Bauen", "Prüfen"])

    def test_ende_und_laufender_lauf(self):
        eintraege = [
            eintrag(b(2026, 11, 28, 6, 38), "Start · Bauen · Sa 28.11. 06:38"),
            eintrag(b(2026, 11, 28, 8, 20), "Ende · Bauen · Sa 28.11. 08:20 · Tag 3"),
            eintrag(b(2026, 11, 28, 23, 23), "Start · Prüfen · Sa 28.11. 23:23"),
        ]
        self.assertEqual(ap.abbrueche(eintraege, self.beginn, self.bis, b(2026, 11, 29, 2, 16)), [], "läuft noch")
        self.assertEqual(len(ap.abbrueche(eintraege, self.beginn, self.bis, b(2026, 11, 29, 2, 20))), 1)

    def test_nur_starts_im_wochenmodus(self):
        eintraege = [
            eintrag(b(2026, 11, 27, 6, 40), "Start · Bauen · Fr 27.11. 06:40"),   # vor dem Neustart: Endspurt der Vorwoche
            eintrag(b(2026, 12, 3, 13, 37), "Start · Bauen · Do 03.12. 13:37"),   # im Endspurt: dort ist der Abbruch das Ziel
        ]
        self.assertEqual(ap.abbrueche(eintraege, self.beginn, self.bis, b(2026, 12, 4, 7, 0)), [])

    def test_loesen_hebt_fruehere_abbrueche_auf(self):
        eintraege = [
            eintrag(b(2026, 11, 28, 6, 38), "Start · Bauen · Sa 28.11. 06:38"),
            eintrag(b(2026, 11, 28, 12, 0), "Notbremse · gelöst · Sa 28.11. 12:00 · Absturz, nicht das Limit"),
        ]
        self.assertEqual(ap.abbrueche(eintraege, self.beginn, self.bis, b(2026, 11, 28, 20, 0)), [])
        spaeter = eintraege + [eintrag(b(2026, 11, 29, 23, 23), "Start · Prüfen · So 29.11. 23:23")]
        self.assertEqual([name for _, name in ap.abbrueche(spaeter, self.beginn, self.bis, b(2026, 11, 30, 8, 0))], ["Prüfen"])

    def test_meldung_je_rolle(self):
        gefunden = [(b(2026, 11, 30, 23, 23), "Prüfen")]
        self.assertEqual(ap.notbremse_text(gefunden, "Recherche")[0], False)
        for rolle in ("Bauen", "Prüfen", "Planen & Bericht"):
            arbeiten, text = ap.notbremse_text(gefunden, rolle)
            self.assertTrue(arbeiten, rolle)
            self.assertIn("NOTBREMSE: Der Lauf „Prüfen“ von Mo 30.11. 23:23", text)
            self.assertIn("Prüfung gemergter PRs", text)
        self.assertIn("höchstens eine Station", ap.notbremse_text(gefunden, "Bauen")[1])
        self.assertIn("frei", ap.notbremse_zeile([]))
        self.assertIn("Prüfen Mo 30.11. 23:23", ap.notbremse_zeile(gefunden))

    def test_taktung(self):
        frei, erlaubt = ap.taktung(0, 150, self.beginn, self.bis, b(2026, 11, 27, 11, 53))
        self.assertTrue(frei)
        self.assertLess(erlaubt, 10)
        self.assertFalse(ap.taktung(80, 150, self.beginn, self.bis, b(2026, 11, 30, 6, 37))[0])  # erlaubt etwa 74
        self.assertTrue(ap.taktung(80, 150, self.beginn, self.bis, b(2026, 11, 30, 23, 23))[0])  # erlaubt etwa 92
        self.assertEqual(ap.taktung(149, 150, self.beginn, self.bis, b(2026, 12, 3, 9, 0)), (True, 150))


class FahrplanMitBudgetTest(unittest.TestCase):
    def setUp(self):
        self.ordner = tempfile.TemporaryDirectory()
        self.datei = Path(self.ordner.name) / "fahrplan.md"
        self.datei.write_text(FAHRPLAN + "\nWochenbudget im Wochenmodus: 150 Minuten\n", encoding="utf-8")

    def tearDown(self):
        self.ordner.cleanup()

    def rufe(self, rolle, zeit, verbrauch=0.0, fehler=None, schalter=None, abbrueche=None, ausgabe=None):
        def verbrauch_der_woche(zeitpunkt):
            if fehler:
                raise fehler
            beginn = ap.wochenbeginn(zeitpunkt)
            return verbrauch, beginn, beginn + timedelta(days=7)

        with mock.patch.object(ap, "FAHRPLAN", self.datei), mock.patch.object(ap, "jetzt", return_value=zeit), \
                mock.patch.object(ap, "verbrauch_der_woche", side_effect=verbrauch_der_woche), \
                mock.patch.object(ap, "abbrueche_der_woche", return_value=abbrueche or []), \
                mock.patch.object(ap, "schalter_stand", return_value=schalter or ap.Schalter()), \
                contextlib.redirect_stdout(ausgabe if ausgabe is not None else io.StringIO()):
            return ap.befehl_fahrplan(rolle)

    def test_budget_bremst_die_ganze_woche(self):
        montag_frueh = b(2026, 11, 30, 6, 40)  # erlaubt etwa 74 von 150
        self.assertEqual(self.rufe("Bauen", montag_frueh, verbrauch=60), 0)
        self.assertEqual(self.rufe("Bauen", montag_frueh, verbrauch=80), 10)
        self.assertEqual(self.rufe("Planen & Bericht", b(2026, 11, 30, 18, 10), verbrauch=500), 0)
        self.assertEqual(self.rufe("Prüfen", b(2026, 11, 30, 23, 25), verbrauch=500), 10)  # Fassung 9: auch Prüfen (Fable)
        self.assertEqual(self.rufe("Prüfen", b(2026, 11, 30, 23, 25), verbrauch=60), 0)
        self.assertEqual(self.rufe("Recherche", b(2026, 11, 30, 11, 55), verbrauch=500), 0)  # Opus: nicht gebremst
        # Seit 11.12.2026 bremst das Budget auch im Endspurt (Reserve für den Betreiber).
        # Seit 18.12.2026 beginnt die Schlussrunde Do 22:00; davor bremst es noch.
        self.assertEqual(self.rufe("Bauen", b(2026, 12, 3, 20, 40), verbrauch=500), 10)  # Do 20:40: Endspurt
        self.assertEqual(self.rufe("Bauen", b(2026, 12, 3, 20, 40), verbrauch=120), 0)   # erlaubt etwa 140
        self.assertEqual(self.rufe("Bauen", b(2026, 12, 1, 0, 40)), 10)               # Tabelle: Pause

    def test_notbremse(self):
        gefunden = [(b(2026, 11, 30, 23, 23), "Prüfen")]
        dienstag = b(2026, 12, 1, 6, 40)
        self.assertEqual(self.rufe("Recherche", b(2026, 12, 1, 11, 55), abbrueche=gefunden), 10)
        ausgabe = io.StringIO()
        self.assertEqual(self.rufe("Bauen", dienstag, verbrauch=60, abbrueche=gefunden, ausgabe=ausgabe), 0)
        self.assertIn("NOTBREMSE", ausgabe.getvalue())
        self.assertIn("höchstens eine Station", ausgabe.getvalue())
        self.assertEqual(self.rufe("Bauen", dienstag, verbrauch=500, abbrueche=gefunden), 10, "das Budget bremst weiter")
        self.assertEqual(self.rufe("Planen & Bericht", b(2026, 12, 1, 18, 10), abbrueche=gefunden), 0)
        ausgabe = io.StringIO()
        self.assertEqual(self.rufe("Bauen", dienstag, verbrauch=60, ausgabe=ausgabe), 0)
        self.assertNotIn("NOTBREMSE", ausgabe.getvalue())

    def test_schlussrunde_ohne_bremse(self):
        # Seit 15.12.2026 bremsen vor dem Neustart weder Budget noch Notbremse; seit 18.12.2026 in den letzten
        # zehn Stunden (Do 22:00 bis Fr 07:59): Die Läufe verbrauchen, was vom Wochenlimit übrig ist.
        gefunden = [(b(2026, 12, 3, 15, 37), "Bauen")]
        for zeit in (b(2026, 12, 4, 6, 40), b(2026, 12, 4, 1, 40), b(2026, 12, 3, 23, 25)):
            ausgabe = io.StringIO()
            rolle = "Prüfen" if zeit.hour == 23 else "Bauen"
            self.assertEqual(self.rufe(rolle, zeit, verbrauch=5000, abbrueche=gefunden, ausgabe=ausgabe), 0, zeit)
            self.assertIn("Schlussrunde", ausgabe.getvalue())
            self.assertNotIn("NOTBREMSE", ausgabe.getvalue())
        self.assertEqual(self.rufe("Bauen", b(2026, 12, 3, 15, 40), verbrauch=5000), 10, "Do 15:40: noch gebremst")
        aus = ap.Schalter(an=False, seit=b(2026, 11, 29, 10, 15), nummer=160)
        self.assertEqual(self.rufe("Bauen", b(2026, 12, 4, 6, 40), schalter=aus), 10, "aus bleibt aus")
        self.assertTrue(ap.in_schlussrunde(b(2026, 12, 3, 22, 0)))
        self.assertTrue(ap.in_schlussrunde(b(2026, 12, 4, 7, 59)))
        self.assertFalse(ap.in_schlussrunde(b(2026, 12, 3, 21, 59)))
        self.assertFalse(ap.in_schlussrunde(b(2026, 12, 4, 8, 0)), "nach dem Neustart: neue Woche")

    def test_zeitraum_ohne_bremse(self):
        self.datei.write_text(self.datei.read_text(encoding="utf-8")
                              + "\nOhne Bremse: 30.11.2026 06:00 bis 01.12.2026 06:00\n", encoding="utf-8")
        gefunden = [(b(2026, 11, 28, 23, 23), "Prüfen")]
        ausgabe = io.StringIO()
        self.assertEqual(self.rufe("Bauen", b(2026, 11, 30, 6, 40), verbrauch=5000, abbrueche=gefunden, ausgabe=ausgabe), 0)
        self.assertIn("Ohne Bremse bis Di 01.12. 06:00", ausgabe.getvalue())
        self.assertEqual(self.rufe("Bauen", b(2026, 12, 1, 6, 40), verbrauch=5000), 10, "danach bremst das Budget wieder")
        aus = ap.Schalter(an=False, seit=b(2026, 11, 29, 10, 15), nummer=160)
        self.assertEqual(self.rufe("Bauen", b(2026, 11, 30, 6, 40), schalter=aus), 10, "aus bleibt aus")

    def test_befristetes_wochenbudget_im_fahrplan(self):
        self.datei.write_text(self.datei.read_text(encoding="utf-8")
                              + "\nWochenbudget befristet: 27.11.2026 08:00 bis 04.12.2026 08:00 · 9000 Minuten\n", encoding="utf-8")
        ausgabe = io.StringIO()
        self.assertEqual(self.rufe("Bauen", b(2026, 12, 1, 6, 40), verbrauch=2000, ausgabe=ausgabe), 0)
        self.assertIn("von 9000", ausgabe.getvalue())
        self.assertEqual(self.rufe("Bauen", b(2026, 12, 8, 6, 40), verbrauch=2000), 10, "eine Woche später gilt das alte Budget")

    def test_notbremse_gilt_auch_im_endspurt(self):
        eintraege = [eintrag(b(2026, 11, 30, 23, 23), "Start · Prüfen · Mo 30.11. 23:23")]
        with mock.patch.object(ap, "protokoll_der_woche",
                               return_value=(eintraege, b(2026, 11, 27, 8), b(2026, 12, 3, 7))):
            with mock.patch.object(ap, "jetzt", return_value=b(2026, 12, 2, 6, 40)):
                self.assertEqual(len(ap.abbrueche_der_woche(b(2026, 12, 2, 6, 40))), 1)
            self.assertEqual(len(ap.abbrueche_der_woche(b(2026, 12, 3, 13, 40))), 1, "Do 13:40: Endspurt, seit 11.12.2026 mit Notbremse")

    def test_fehler_heisst_arbeiten(self):
        self.assertEqual(self.rufe("Bauen", b(2026, 11, 30, 6, 40), fehler=ap.GhFehler("kein Netz")), 0)

    def test_aus_heisst_pause_fuer_alle_rollen(self):
        aus = ap.Schalter(an=False, seit=b(2026, 11, 29, 10, 15), nummer=160)
        for rolle, zeit in (("Bauen", b(2026, 11, 30, 6, 40)), ("Prüfen", b(2026, 11, 30, 23, 25)),
                            ("Planen & Bericht", b(2026, 11, 30, 18, 10)), ("Bauen", b(2026, 12, 4, 0, 40))):
            self.assertEqual(self.rufe(rolle, zeit, schalter=aus), 10, rolle)   # auch im Endspurt


class NachDemNeustartTest(unittest.TestCase):
    """Fr 25.12.2026: Vier Läufe der Schlussrunde hingen am Wochenlimit, wachten um 08:00 auf und sollten laut Fahrplan arbeiten."""
    tabelle = """| Rolle | Zeit | Wochenmodus | Endspurt |
|---|---|---|---|
| Prüfen | 23:23 | arbeiten | arbeiten |
| Bauen | 01:37 | Pause | arbeiten Fr |
| Bauen | 04:37 | Pause | arbeiten Fr |
| Bauen | 06:37 | arbeiten | arbeiten |
| Bauen | 15:37 | arbeiten | arbeiten |
| Planen & Bericht | 18:07 | arbeiten Mo Mi Fr | arbeiten Mo Mi Fr |
"""
    zeilen = ap.lies_fahrplan(tabelle)

    def test_ohne_eigenen_start(self):
        for rolle, zeit in (("Bauen", b(2026, 12, 25, 8, 2)), ("Prüfen", b(2026, 12, 25, 8, 4)), ("Bauen", b(2026, 12, 25, 9, 59)),
                            ("Planen & Bericht", b(2026, 12, 25, 8, 0))):
            self.assertIn("nichts Neues", ap.aus_alter_woche(self.zeilen, rolle, zeit), rolle)
        for rolle, zeit in (("Bauen", b(2026, 12, 25, 7, 59)), ("Bauen", b(2026, 12, 25, 6, 38)), ("Prüfen", b(2026, 12, 24, 23, 24)),
                            ("Bauen", b(2026, 12, 25, 10, 0)), ("Bauen", b(2026, 12, 25, 15, 38)), ("Bauen", b(2026, 12, 26, 8, 2)),
                            ("Planen & Bericht", b(2026, 12, 25, 18, 8)), ("Prüfen", b(2026, 12, 25, 23, 24)),
                            ("Unbekannt", b(2026, 12, 25, 8, 2))):
            self.assertEqual(ap.aus_alter_woche(self.zeilen, rolle, zeit), "", f"{rolle} {zeit}")

    def test_anderer_neustart(self):
        with mock.patch.object(ap, "NEUSTART", (6, 17, 30)):   # So 17:30
            self.assertIn("nichts Neues", ap.aus_alter_woche(self.zeilen, "Bauen", b(2026, 12, 27, 17, 32)))
            self.assertEqual(ap.aus_alter_woche(self.zeilen, "Planen & Bericht", b(2026, 12, 27, 18, 8)), "", "erster Termin danach")
            self.assertEqual(ap.aus_alter_woche(self.zeilen, "Bauen", b(2026, 12, 25, 8, 2)), "", "Freitag ist kein Neustart mehr")

    def test_mit_eigenem_start(self):
        davor, danach = b(2026, 12, 24, 23, 24), b(2026, 12, 25, 8, 30)
        meldung = ap.aus_alter_woche(self.zeilen, "Prüfen", b(2026, 12, 25, 11, 30), davor)
        self.assertIn("begann Do 24.12. 23:24", meldung)
        self.assertIn("macht nur fertig", meldung)
        self.assertEqual(ap.aus_alter_woche(self.zeilen, "Bauen", b(2026, 12, 25, 9, 0), danach), "", "in der neuen Woche begonnen")
        self.assertEqual(ap.aus_alter_woche(self.zeilen, "Bauen", b(2026, 12, 25, 15, 38), davor), "", "ab dem ersten Termin")
        self.assertEqual(ap.aus_alter_woche(self.zeilen, "Bauen", b(2026, 12, 25, 7, 30), davor), "", "Schlussrunde")

    def test_befehle(self):
        """`fahrplan` und `lauf … start` geben 10 zurück, ein Start wird nicht eingetragen."""
        alt = [eintrag(b(2026, 12, 24, 23, 24), "Start · Prüfen · Do 24.12. 23:24 · Kennung 0123abcd")]
        for rolle, zeit, protokoll, erwartet in (
                ("Bauen", b(2026, 12, 25, 8, 2), alt, 10), ("Bauen", b(2026, 12, 25, 15, 38), alt, 0),
                ("Prüfen", b(2026, 12, 25, 11, 30), alt, 10), ("Prüfen", b(2026, 12, 25, 11, 30), [], 0),
                ("Prüfen", b(2026, 12, 25, 8, 4), ap.GhFehler("500"), 10)):
            ausgabe = io.StringIO()
            lesen = {"side_effect": protokoll} if isinstance(protokoll, Exception) else {"return_value": protokoll}
            with tempfile.TemporaryDirectory() as ordner, mock.patch.object(ap, "FAHRPLAN", Path(ordner) / "fahrplan.md"), \
                    mock.patch.object(ap, "jetzt", return_value=zeit), mock.patch.object(ap, "kennung", return_value="0123abcd"), \
                    mock.patch.object(ap, "START_MERKER", Path("/gibt/es/nicht/start.json")), \
                    mock.patch.object(ap, "schalter_stand", return_value=ap.Schalter()), \
                    mock.patch.object(ap, "finde_issues", return_value=[86]), mock.patch.object(ap, "finde_issue", return_value=86), \
                    mock.patch.object(ap, "eigene_kommentare", **lesen), mock.patch.object(ap, "gh") as gh, \
                    mock.patch.object(ap, "merke_start"), contextlib.redirect_stdout(ausgabe):
                ap.FAHRPLAN.write_text(self.tabelle, encoding="utf-8")
                self.assertEqual(ap.befehl_fahrplan(rolle), erwartet, f"{rolle} {zeit}: {ausgabe.getvalue()}")
                self.assertEqual(ap.befehl_lauf(rolle, "start", ""), erwartet, f"{rolle} {zeit}")
                self.assertEqual(gh.call_count, 0 if erwartet else 1)


class PrueflisteTest(unittest.TestCase):
    """N1122-1808-a: gemergte PRs ohne Prüfung bis 7 Tage zurück, überfällig ab 36 Stunden."""

    def setUp(self):
        self.jetzt = b(2026, 11, 22, 20)

    def gemergt(self, nummer, stunden, titel="[Autopilot B2] Stopp"):
        zeit = (self.jetzt - timedelta(hours=stunden)).astimezone(timezone.utc)
        return {"number": nummer, "title": titel, "merged_at": zeit.strftime("%Y-%m-%dT%H:%M:%SZ")}

    def test_grenzen(self):
        prs = [
            self.gemergt(1, 10),  # jung: ohne Prüfung, aber noch nicht überfällig
            self.gemergt(2, 60),  # 60 Stunden ohne Prüfung: überfällig (früher nach 48 Stunden aus der Liste)
            self.gemergt(3, 60),  # geprüft
            self.gemergt(4, 60, "[Autopilot Planung] 21.11.2026 18:07"),  # Planung: keine zweite Prüfung
            self.gemergt(5, 24 * 7 + 1),  # älter als 7 Tage: nicht mehr in der Liste
            self.gemergt(6, 24 * 6),  # sechs Tage: noch drin
            self.gemergt(7, 50),  # Kommentar „Autopilot-Prüfung“ vor dem Merge: zählt nicht
        ]
        nach_dem_merge = self.jetzt - timedelta(hours=59)
        vor_dem_merge = self.jetzt - timedelta(hours=51)
        ohne, ueberfaellig = ap.pruefliste(prs, self.jetzt, geprueft={3: nach_dem_merge, 7: vor_dem_merge})
        self.assertEqual([eintrag.split()[0] for eintrag in ohne], ["#1", "#7", "#2", "#6"])
        self.assertEqual(ueberfaellig, ["#7", "#2", "#6"])
        self.assertEqual(ohne[2], "#2 (Fr 20.11. 08:00)")

    def test_viele_prs_ohne_obergrenze(self):
        prs = [self.gemergt(n, 40 + n) for n in range(1, 31)]
        ohne, ueberfaellig = ap.pruefliste(prs, self.jetzt, geprueft={})
        self.assertEqual(len(ohne), 30, "früher nur die 20 jüngsten")
        self.assertEqual(len(ueberfaellig), 30)

    def test_risiko_klassen(self):
        folge = ["abenteuer/folgen/002-was-im-berg-glueht.json", "docs/Abenteuer-Staffel-1.md"]
        self.assertEqual(ap.risiko("[Autopilot N1129-1150-b] Tag 2: Hörprobe (ändert, was Kinder hören)", folge, 221),
                         "werkstatt", "Lektorat, Hörprobe und Freigabe prüfen die Geschichte")
        self.assertEqual(ap.risiko("Tag 1: Nachfrage und Gute Nacht (ändert, was Kinder hören)", folge, 216), "kinder")
        self.assertEqual(ap.risiko("Sätze der Staffel", ["abenteuer/staffel-1.json"], 301), "kinder", "auch ohne den Titel")
        # Spätere Staffeln (seit 07.12.2026): folgen-<n>/, staffel-<n>.json und geruest-<n>/ gehören dazu.
        for datei in ("abenteuer/staffel-2.json", "abenteuer/folgen-2/001-a.json", "abenteuer/geruest-3/001-a.json"):
            self.assertEqual(ap.risiko("Staffel 2", [datei], 321), "kinder", datei)
            self.assertEqual(ap.risiko("[Autopilot N1129-1150-b] Staffel 2 (ändert, was Kinder hören)", [datei], 322),
                             "werkstatt", datei)
        self.assertEqual(ap.risiko("Gerüst rechnen", ["abenteuer/geruest.mjs"], 323), "logik", "Werkzeug, kein Text")
        self.assertEqual(ap.risiko("Staffeln", ["abenteuer/staffel-2.json.bak", "abenteuer/README.md"], 324), "ohne")
        self.assertEqual(ap.risiko("[Autopilot X] Format 6", ["abenteuer/folge.mjs", "abenteuer/folgen/001-a.json"], 302), "logik")
        self.assertEqual(ap.risiko("Format 6 (ändert, was Kinder hören)", ["abenteuer/folge.mjs"], 303), "kinder",
                         "ein Chat-PR mit Text für Kinder geht an „Prüfen“, auch wenn er Logik ändert")
        self.assertEqual(ap.risiko("Firmware", ["firmware/esp32-s3/main/kb_bedienung.c"], 304), "logik")
        self.assertEqual(ap.risiko("CI", [".github/workflows/tests.yml"], 306), "logik")
        self.assertEqual(ap.risiko("Weiche", ["server-api/safety.ts", "server-api/safety.test.ts"], 307), "logik")
        self.assertEqual(ap.risiko("Nur Tests", ["server-api/safety.test.ts", "firmware/esp32-s3/test/test_logic.c",
                                                 "pi-client/test_kunibert_client.py", "deploy/CHECKLISTE.md"], 308), "ohne")
        self.assertEqual(ap.risiko("Tonstudio", ["abenteuer/aufnehmen.mjs", "abenteuer/README.md"], 309), "ohne")
        self.assertEqual(ap.risiko("Tonstudio", ["abenteuer/aufnehmen.mjs"], 310), "stichprobe", "jeder fünfte")
        self.assertEqual(ap.risiko(None, [], 311), "ohne")
        # Der Autopilot selbst: Werkzeuge, Auftrag und Kopf sind Logik; Arbeitsliste und Tests nicht.
        self.assertEqual(ap.risiko("[Autopilot Fassung 9] Limit", ["docs/autopilot/auftrag.md"], 312), "logik")
        self.assertEqual(ap.risiko("Kopf", ["docs/autopilot/kopf.md"], 313), "logik")
        self.assertEqual(ap.risiko("Werkzeug", ["docs/autopilot/ap.py", "docs/autopilot/test_ap.py"], 314), "logik")
        self.assertEqual(ap.risiko("[Autopilot Planung] x", ["docs/autopilot/backlog.md", "docs/autopilot/test_ap.py"], 316), "ohne")

    def test_pruefliste_nach_risiko(self):
        prs = [self.gemergt(215, 10), self.gemergt(216, 40), self.gemergt(217, 40), self.gemergt(220, 60),
               self.gemergt(221, 60), self.gemergt(222, 60)]
        klassen = {215: "logik", 216: "kinder", 217: "ohne", 220: "stichprobe", 221: "werkstatt", 222: "logik"}
        gefragt = []

        def klasse(pr):
            gefragt.append(pr["number"])
            return klassen[pr["number"]]

        nach_dem_merge = self.jetzt - timedelta(hours=59)
        ohne, ueberfaellig = ap.pruefliste(prs, self.jetzt, geprueft={222: nach_dem_merge}, klasse=klasse)
        self.assertEqual([e.split(" (")[0] for e in ohne], ["#215 logik", "#216 kinder", "#220 stichprobe"])
        self.assertEqual(ueberfaellig, ["#216 kinder", "#220 stichprobe"])
        self.assertNotIn(222, gefragt, "für geprüfte PRs werden keine Dateien geholt")
        alle, _ = ap.pruefliste(prs, self.jetzt, geprueft={222: nach_dem_merge})
        self.assertEqual(len(alle), 5, "ohne Klasse wie bisher: alle ohne Kommentar")

    def test_zeile_nennt_die_grenze(self):
        self.assertEqual(ap.zeile_ohne_pruefung([]), "Gemergt in 7 Tagen ohne „Autopilot-Prüfung“: keine")
        self.assertEqual(ap.zeile_ohne_pruefung(["#2 (Fr 20.11. 08:00)"]),
                         "Gemergt in 7 Tagen ohne „Autopilot-Prüfung“: #2 (Fr 20.11. 08:00)")

    def test_gepruefte_prs_nur_vom_eigentuemer(self):
        url = "https://api.github.com/repos/manuelpicard/picastAI.com/issues/"
        zeit = "2026-11-22T17:21:01Z"
        kommentare = [
            {"user": {"login": "manuelpicard"}, "body": "Autopilot-Prüfung: ok", "issue_url": url + "69", "created_at": "2026-11-22T16:52:44Z"},
            {"user": {"login": "manuelpicard"}, "body": "Autopilot-Prüfung: zweite", "issue_url": url + "69", "created_at": zeit},
            {"user": {"login": "jemand"}, "body": "Autopilot-Prüfung: gefälscht", "issue_url": url + "70", "created_at": zeit},
            {"user": {"login": "manuelpicard"}, "body": "Start · Bauen · So 22.11. 19:29", "issue_url": url + "71", "created_at": zeit},
            {"user": {"login": "manuelpicard"}, "body": "Autopilot-Prüfung (22.11.2026): ok", "issue_url": url + "73", "created_at": zeit},
            {"user": {"login": "manuelpicard"}, "body": "Autopilot-Prüfung: ohne Adresse", "created_at": zeit},
            {"user": {"login": "manuelpicard"}, "body": "Autopilot-Prüfung: ohne Zeit", "issue_url": url + "75"},
        ]
        self.assertEqual(ap.gepruefte_prs(kommentare), {69: ap.iso(zeit), 73: ap.iso(zeit)}, "der jüngste Kommentar zählt")

    def test_gemergte_prs_seit_blaettert_bis_zur_grenze(self):
        seit = self.jetzt - timedelta(days=7)

        def pr_mit(nummer, tage, gemergt=True):
            zeit = (self.jetzt - timedelta(days=tage)).astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            return {"number": nummer, "updated_at": zeit, "merged_at": zeit if gemergt else None}

        seite1 = [pr_mit(n, 1, gemergt=n % 2 == 0) for n in range(100)]
        # Volle Seite, deren letzter PR über die Grenze zurückreicht: keine dritte Seite.
        seite2 = [pr_mit(100 + n, 2, gemergt=n == 0) for n in range(99)] + [pr_mit(199, 8)]
        aufrufe = []

        def gh(pfad, **_):
            aufrufe.append(pfad)
            return {1: seite1, 2: seite2}.get(int(pfad.rsplit("page=", 1)[1]), [pr_mit(999, 1)])

        with mock.patch.object(ap, "gh", side_effect=gh):
            gemergt = ap.gemergte_prs_seit(seit)
        self.assertEqual(len(aufrufe), 2, "Schluss nach der Seite, die über die Grenze reicht")
        self.assertEqual(len(gemergt), 52, "nur gemergte PRs")

    def test_kommentare_seit_mit_einem_aufruf_je_seite(self):
        aufrufe = []

        def gh(pfad, **_):
            aufrufe.append(pfad)
            return [{"id": 1}] * (100 if "page=1&" in pfad else 3)

        ausgabe = io.StringIO()
        with mock.patch.object(ap, "gh", side_effect=gh), contextlib.redirect_stdout(ausgabe):
            self.assertEqual(len(ap.kommentare_seit(self.jetzt - timedelta(days=7))), 103)
        self.assertEqual(ausgabe.getvalue(), "", "kein Hinweis, wenn die Grenze nicht greift")
        self.assertEqual(len(aufrufe), 2)
        self.assertIn("since=2026-11-15T19:00:00Z", aufrufe[0])

    def test_kommentare_seit_meldet_die_grenze(self):
        ausgabe = io.StringIO()
        with mock.patch.object(ap, "gh", return_value=[{"id": 1}] * 100), contextlib.redirect_stdout(ausgabe):
            self.assertEqual(len(ap.kommentare_seit(self.jetzt - timedelta(days=7), seiten=2)), 200)
        self.assertIn("mehr als 200 Kommentare", ausgabe.getvalue())


class FolgenTest(unittest.TestCase):
    PLAN = """## Die Tage

| Tag | Folge | Stand |
| --- | --- | --- |
| 1 | Die Schuppe auf der Brücke | überarbeitet (PR #170) |
| 2 | Was im Berg glüht | Entwurf (PR #162) |
| 3 | Bei der alten Frau | offen |
"""

    def test_tabelle_und_naechste_station(self):
        tage = ap.lies_tage(self.PLAN)
        self.assertEqual([t[0] for t in tage], [1, 2, 3])
        self.assertEqual(tage[1][2], "Entwurf (PR #162)")
        self.assertIn("Tag 2: Hörprobe", ap.naechste_station(tage))                # erst überarbeiten …
        self.assertIn("der nächste Lauf der Geschichte", ap.naechste_station(tage))     # Fassung 9: nicht nur „Prüfen“
        self.assertNotIn("zuerst der Lauf Prüfen", ap.naechste_station(tage))
        fertig = [(1, "a", "überarbeitet (PR #170)"), (2, "b", "überarbeitet (PR #171)"), (3, "c", "offen")]
        self.assertIn("Tag 3: Entwurf", ap.naechste_station(fertig))              # … dann der nächste Tag
        # Alle Tage überarbeitet: erst die Spielprobe der ganzen Staffel (Station 3), dann das Gerüst der nächsten.
        alle = [(1, "a", "überarbeitet (PR #170)")]
        self.assertIn("Station 3: Spielprobe der ganzen Staffel 1", ap.naechste_station(alle))
        self.assertIn("Spielprobe: erledigt (PR #n", ap.naechste_station(alle))
        vier = ap.naechste_station(alle, 1, spielprobe=True, werkzeuge=True)
        self.assertIn("Station 4: Gerüst Staffel 2 (ein Lauf der Geschichte: Bauen;", vier)   # „Prüfen“ macht nur 1 bis 3
        self.assertIn("node --test abenteuer/geruest.test.mjs", vier)
        self.assertIn("geruest.mjs --staffel 2", vier)
        # Ohne Angabe gelten die Werkzeuge als nicht fertig (die sichere Seite): keine Station 4.
        wartet = ap.naechste_station(alle, 1, spielprobe=True)
        self.assertIn("N1205-1300-a", wartet)
        self.assertIn("keine Station", wartet)
        self.assertIn("Station 4: Gerüst Staffel 4", ap.naechste_station(alle, 3, spielprobe=True, werkzeuge=True))
        self.assertIn("Gerüst Staffel 5", ap.naechste_station(alle, 4, spielprobe=True, werkzeuge=True), "Epilog")
        ende = ap.naechste_station(alle, 5, spielprobe=True, werkzeuge=True)
        self.assertTrue(ende.startswith("keine: Staffel 5 ist fertig geschrieben"), ende)
        # Die Tage einer späteren Staffel gehen genauso wie in Staffel 1.
        self.assertIn("Tag 3: Entwurf", ap.naechste_station(fertig, 2))

    def test_tage_nebeneinander(self):
        """Fassung 20: Belegte Tage überspringt die Zeile; ist nichts frei, sagt sie es."""
        tage = [(1, "a", "überarbeitet (PR #1)"), (2, "b", "Entwurf (PR #2)"), (3, "c", "offen"), (4, "d", "offen")]
        self.assertIn("Tag 2: Hörprobe", ap.naechste_station(tage))
        self.assertIn("Tag 3: Entwurf", ap.naechste_station(tage, belegt={2}))
        self.assertIn("Tag 4: Entwurf", ap.naechste_station(tage, belegt={2, 3}))
        im_chat = tage[:3] + [(4, "d", "offen (im Chat in Arbeit seit 22.12.2026, 16:10)")]
        nichts = ap.naechste_station(im_chat, spielprobe=False, belegt={2, 3})
        self.assertTrue(nichts.startswith("keine frei: Tag 2, Tag 3, Tag 4 in Arbeit"), nichts)
        self.assertNotIn("Spielprobe", nichts)

    def test_belegte_tage_aus_dem_titel(self):
        for titel, tage in (("[Autopilot N1] Staffel 2, Tag 4: Entwurf (ändert, was Kinder hören)", {4}),
                            ("Staffel 2, Tag 4 bis 7: Entwürfe", {4, 5, 6, 7}), ("Staffel 2, Tag 5 und 6: Hörprobe", {5, 6}),
                            ("Staffel 2, Tag 4, 6 und 7: Entwürfe", {4, 6, 7}), ("Staffel 3, Tag 4: Entwurf", set()),
                            ("Staffel 2: Tag 4: Entwurf", {4}), ("Staffel 2, Tag 5 und Tag 6: Entwürfe", {5, 6}),
                            ("Staffel 2, Tag 4-7: Entwürfe", {4, 5, 6, 7}), ("Staffel 2, Tage 4–6", {4, 5, 6}),
                            ("Staffel 2, Tag 4 – 3 Wahlen mehr", {4}), ("Staffel 2, Tag 7-1", {7}),
                            ("Gerüst Staffel 2", set()), (None, set())):
            self.assertEqual(ap.belegte_tage(titel, 2), tage, titel)

    def test_station_3_und_4_belegt(self):
        """Ein offener PR zu Schlusslesung, Spielprobe oder Gerüst belegt die Station (Punkt N1223-1807-a)."""
        for titel, stationen in (
                ("[Autopilot N1209-1807-b] Staffel 2: Schlusslesung und Spielprobe (ändert, was Kinder hören)", {3}),
                ("[Autopilot N1129-1150-b] Staffel 2: Spielprobe der ganzen Staffel (ändert, was Kinder hören)", {3}),
                ("Schlusslesung Staffel 2", {3}), ("Staffel 1: Schlusslesung und Spielprobe", set()),
                ("[Autopilot N1] Gerüst Staffel 3 (ändert, was Kinder hören)", {4}), ("Staffel 3: Gerüst der sieben Tage", {4}),
                ("Gerüst Staffel 2", set()), ("Gerüst-Werkzeug: Staffel 3 rechnet schneller", set()),
                ("Staffel 2, Tag 7: Hörprobe", set()), (None, set()),
                ("[Autopilot N1] Staffel 2, Tag 7: Hörprobe und Schlusslesung (ändert, was Kinder hören)", set()),
                ("Staffel 2, Tag 1 bis 7: Schlusslesung und Spielprobe", {3})):
            self.assertEqual(ap.belegte_stationen(titel, 2), stationen, titel)
        alle = [(1, "a", "überarbeitet (PR #170)")]
        drei = ap.naechste_station(alle, 2, stationen={3})
        self.assertTrue(drei.startswith("keine frei: Station 3"), drei)
        self.assertNotIn("VORZIEHEN", drei, "seit Fassung 21 zieht kein Lauf eine andere Staffel vor")
        with mock.patch.object(ap, "NEBENEINANDER", True):
            self.assertIn("VORZIEHEN", ap.naechste_station(alle, 2, stationen={3}))
        self.assertIn("„Staffel 2: Schlusslesung und Spielprobe“ im Titel", ap.naechste_station(alle, 2, stationen={4}))
        vier = ap.naechste_station(alle, 2, spielprobe=True, werkzeuge=True, stationen={4})
        self.assertTrue(vier.startswith("keine frei: Station 4 (Gerüst Staffel 3)"), vier)
        self.assertIn("„Gerüst Staffel 3“ im Titel", ap.naechste_station(alle, 2, spielprobe=True, werkzeuge=True, stationen={3}))
        # Genau diese Titel nennt die Zeile, und genau sie belegen die Station.
        self.assertEqual(ap.belegte_stationen("[Autopilot N1] Staffel 2: Schlusslesung und Spielprobe", 2), {3})
        fertig = "| Tag | Folge | Stand |\n| --- | --- | --- |\n| 1 | A | überarbeitet (PR #1) |\n"
        self.assertIn("Nächste Station: Station 3", ap.folgen_zeile(fertig, 2, titel=["Staffel 2, Tag 1: Klänge"]))
        self.assertIn("Nächste Station: keine frei: Station 3",
                      ap.folgen_zeile(fertig, 2, titel=["Staffel 2: Schlusslesung und Spielprobe"]))

    def test_ein_tag_nach_dem_anderen(self):
        """Fassung 21: Ist ein Tag in Arbeit, nennt die Zeile keinen anderen. In Fassung 20 kam der nächste freie dran."""
        plan = ("| Tag | Folge | Stand |\n| --- | --- | --- |\n| 1 | A | überarbeitet (PR #1) |\n"
                "| 2 | B | Entwurf (PR #2) |\n| 3 | C | offen |\n")
        self.assertEqual(ap.WERKSTATT_ZUGLEICH, 1)
        self.assertIn("Nächste Station: Tag 2: Hörprobe", ap.folgen_zeile(plan, 2))
        self.assertIn("Nächste Station: Tag 2: Hörprobe", ap.folgen_zeile(plan, 2, titel=["Staffel 3, Tag 2: Entwurf"]))
        titel = ["Staffel 2, Tag 2: Hörprobe"]
        self.assertIn("Nächste Station: keine frei: Tag 2 in Arbeit", ap.folgen_zeile(plan, 2, titel=titel))
        im_chat = plan.replace("| offen |", "| offen (im Chat in Arbeit) |")
        self.assertIn("Nächste Station: keine frei: Tag 3 in Arbeit", ap.folgen_zeile(im_chat, 2))
        with mock.patch.object(ap, "NEBENEINANDER", True):
            self.assertIn("Nächste Station: Tag 3: Entwurf", ap.folgen_zeile(plan, 2, titel=titel))

    def test_fertig_ist_nur_ueberarbeitet(self):
        tage = [(1, "a", "überarbeitet (PR #1)"), (2, "b", "in Arbeit (im Chat, seit 23.12.2026)")]
        station = ap.naechste_station(tage)
        self.assertTrue(station.startswith("keine frei: Tag 2 in Arbeit"), station)
        unklar = ap.naechste_station([(1, "a", "geschrieben")])
        self.assertTrue(unklar.startswith("keine frei: Den Stand von Tag 1 („geschrieben“)"), unklar)
        self.assertIn("Tag 2: Entwurf", ap.naechste_station([(1, "a", "geschrieben"), (2, "b", "offen")]))
        self.assertTrue(ap.tag_fertig("Überarbeitet (PR #1), freigegeben"))
        self.assertFalse(ap.tag_fertig("überarbeitet (PR #1), im Chat in Arbeit seit 23.12.2026"), "nicht anfassen")

    def test_vorziehen(self):
        """Ist in der aktuellen Staffel nichts frei, nennt `lage` den ersten freien Tag der nächsten Staffel."""
        with tempfile.TemporaryDirectory() as ordner:
            wurzel = Path(ordner)

            def plan(nummer, *staende):
                (wurzel / f"Abenteuer-Staffel-{nummer}.md").write_text(
                    "| Tag | Folge | Stand |\n| --- | --- | --- |\n"
                    + "".join(f"| {i} | A | {stand} |\n" for i, stand in enumerate(staende, 1)), encoding="utf-8")

            def vor(*titel):
                treffer = ap.naechste_mit_freiem_tag(ap.staffel_plaene(wurzel), 2, list(titel))
                return treffer and treffer[0]

            plan(2, "überarbeitet (PR #1)", "offen (im Chat in Arbeit)", "Entwurf (PR #2)")
            self.assertIsNone(vor(), "Staffel 3 hat noch keinen Plan")
            plan(3, "offen", "offen")
            self.assertIsNone(vor(), "Tag 3 von Staffel 2 ist frei: Hörprobe")
            self.assertEqual(vor("Staffel 2, Tag 3: überarbeitet"), 3)
            self.assertEqual(vor("Staffel 2, Tag 3", "Staffel 3, Tag 1: Entwurf"), 3, "Tag 2 ist noch frei")
            self.assertIsNone(vor("Staffel 2, Tag 3", "Staffel 3, Tag 1 und 2"))
            plan(2, "überarbeitet (PR #1)", "überarbeitet (PR #2)")
            self.assertIsNone(vor(), "Staffel 2 braucht jetzt ihre Spielprobe, nicht Staffel 3")
            probe = "[Autopilot N1] Staffel 2: Schlusslesung und Spielprobe (ändert, was Kinder hören)"
            self.assertEqual(vor(probe), 3, "ein Lauf macht die Spielprobe schon: der nächste nimmt Staffel 3")
            self.assertIsNone(vor(probe, "Staffel 3, Tag 1 und 2"))
            plan(2, "überarbeitet (PR #1)", "in Arbeit (im Chat)")
            self.assertEqual(vor(), 3, "„in Arbeit“ ohne „offen“ davor ist nicht fertig")

    def test_aktuelle_staffel(self):
        """Das Gerüst der nächsten Staffel darf schon dastehen: Die Werkstatt bleibt bei der ersten unfertigen."""
        fertig = self.PLAN.replace("Entwurf (PR #162)", "überarbeitet (PR #171)").replace("| offen |", "| überarbeitet (PR #172) |")
        erledigt = fertig + "\n**Spielprobe:** erledigt (PR #301, 12.12.2026)\n"
        with tempfile.TemporaryDirectory() as ordner:
            wurzel = Path(ordner)
            def staffeln(*texte):
                for n, text in enumerate(texte, 1):
                    (wurzel / f"Abenteuer-Staffel-{n}.md").write_text(text, encoding="utf-8")
                return ap.aktuelle_staffel(ap.staffel_plaene(wurzel))[0]
            self.assertEqual(staffeln(erledigt, self.PLAN, self.PLAN), 2)
            self.assertEqual(staffeln(erledigt, fertig, self.PLAN), 2, "die Spielprobe fehlt noch")
            self.assertEqual(staffeln(erledigt, erledigt, self.PLAN), 3)
            self.assertEqual(staffeln(erledigt, erledigt, erledigt), 3, "alle fertig: die höchste, dann Station 4")
            self.assertEqual(staffeln(erledigt, "kein Plan", self.PLAN), 2, "ein unlesbarer Plan fällt auf")
            in_arbeit = erledigt.replace("überarbeitet (PR #172)", "in Arbeit (im Chat)")
            self.assertEqual(staffeln(erledigt, in_arbeit, self.PLAN), 2, "fertig ist ein Tag nur mit „überarbeitet“")

    def test_spielprobe_und_staffel_in_der_zeile(self):
        fertig = self.PLAN.replace("Entwurf (PR #162)", "überarbeitet (PR #171)").replace("| offen |", "| überarbeitet (PR #172) |")
        self.assertFalse(ap.lies_spielprobe(fertig))
        self.assertFalse(ap.lies_spielprobe(fertig + "\n**Spielprobe:** offen\n"))
        self.assertIn("Station 3", ap.folgen_zeile(fertig))
        self.assertIn("auch wenn sich an den Folgen nichts ändert", ap.folgen_zeile(fertig))
        erledigt = fertig + "\n**Spielprobe:** erledigt (PR #301, 12.12.2026)\n"
        self.assertTrue(ap.lies_spielprobe(erledigt))
        self.assertTrue(ap.lies_spielprobe(fertig + "\n**Spielprobe**: erledigt (PR #301)\n"))
        self.assertTrue(ap.lies_spielprobe(fertig + "\nSpielprobe: offen\n\nSpielprobe: erledigt (PR #301)\n"), "die letzte zählt")
        self.assertFalse(ap.lies_spielprobe("Spielprobe: erledigt\nSpielprobe: offen (neu ab Tag 3)\n"))
        self.assertIn("Nächste Station: Station 4: Gerüst Staffel 2", ap.folgen_zeile(erledigt, 1, werkzeuge=True))
        self.assertIn("N1205-1300-a", ap.folgen_zeile(erledigt, 1))
        # „Werkstatt: ruht“ im Plan einer anderen Staffel hält auch diese an.
        anderswo = ap.folgen_zeile(self.PLAN, 2, ruht_anderswo=(True, "Plan Staffel 1: Chat arbeitet an Tag 3"))
        self.assertIn("WERKSTATT RUHT (Plan Staffel 1: Chat arbeitet an Tag 3)", anderswo)
        self.assertNotIn("Nächste Station", anderswo)
        self.assertIn("Nächste Station", ap.folgen_zeile(self.PLAN, 2, ruht_anderswo=None))
        zwei = ap.folgen_zeile(self.PLAN, 2)
        self.assertTrue(zwei.startswith("Folgen (Staffel 2): Tag 1"), zwei)
        self.assertIn("docs/Abenteuer-Staffel-3.md", ap.folgen_zeile("kein Plan", 3))

    def test_plaene_der_staffeln(self):
        with tempfile.TemporaryDirectory() as ordner:
            wurzel = Path(ordner)
            self.assertEqual(ap.staffel_plaene(wurzel), [])
            for name in ("Abenteuer-Staffel-1.md", "Abenteuer-Staffel-1-Geruest.md", "Abenteuer-Staffel-2.md",
                         "Abenteuer-Staffel-10.md", "Abenteuer-Messlatte.md"):
                (wurzel / name).write_text("x", encoding="utf-8")
            self.assertEqual([n for n, _ in ap.staffel_plaene(wurzel)], [1, 2, 10])
            self.assertEqual(ap.staffel_plaene(wurzel)[0][1].name, "Abenteuer-Staffel-1.md")
        self.assertEqual(ap.staffel_plaene(Path("/gibt/es/nicht")), [])
        self.assertEqual(ap.staffel_plaene()[0], (1, ap.STAFFEL_PLAN))

    def test_werkzeuge_fertig_aus_liste_oder_archiv(self):
        kopf = "### N1205-1300-a · Werkzeuge für Staffel 2 bis 4\n- Rolle: Planen & Bericht · Prio: 1 · Status: {}\n"
        with tempfile.TemporaryDirectory() as ordner:
            liste, archiv = Path(ordner) / "backlog.md", Path(ordner) / "backlog-archiv.md"
            with mock.patch.object(ap, "ARBEITSLISTE", liste), mock.patch.object(ap, "ARCHIV", archiv):
                self.assertFalse(ap.werkzeuge_fertig(), "ohne Dateien")
                liste.write_text(kopf.format("offen (Teil 1 von 2 erledigt, PR #275)"), encoding="utf-8")
                self.assertFalse(ap.werkzeuge_fertig())
                liste.write_text(kopf.format("erledigt (PR #280, 09.12.2026)"), encoding="utf-8")
                self.assertTrue(ap.werkzeuge_fertig())
                liste.write_text("", encoding="utf-8")
                archiv.write_text(kopf.format("erledigt (PR #280, 09.12.2026)"), encoding="utf-8")
                self.assertTrue(ap.werkzeuge_fertig(), "auch im Archiv")
                archiv.write_text(kopf.format("verworfen (anders gelöst)"), encoding="utf-8")
                self.assertFalse(ap.werkzeuge_fertig(), "verworfen ist nicht erledigt")

    def test_zeile_fuer_die_lage(self):
        zeile = ap.folgen_zeile(self.PLAN)
        self.assertIn("Tag 1 überarbeitet (PR #170)", zeile)
        self.assertIn("Nächste Station: Tag 2", zeile)
        self.assertIn("nicht gefunden", ap.folgen_zeile("kein Plan"))

    def test_werkstatt_ruht(self):
        self.assertEqual(ap.lies_werkstatt(self.PLAN), (False, ""))
        self.assertEqual(ap.lies_werkstatt(self.PLAN + "\n**Werkstatt:** offen\n"), (False, ""))
        ruht = self.PLAN + "\n**Werkstatt:** ruht (seit 29.11.2026: Neufassung noch nicht im Repo.)\n"
        self.assertEqual(ap.lies_werkstatt(ruht), (True, "seit 29.11.2026: Neufassung noch nicht im Repo."))
        self.assertEqual(ap.lies_werkstatt("Werkstatt: ruht"), (True, ""))
        zeile = ap.folgen_zeile(ruht)
        self.assertIn("WERKSTATT RUHT (seit 29.11.2026", zeile)
        self.assertNotIn("Nächste Station", zeile)
        self.assertIn("Nächste Station", ap.folgen_zeile(self.PLAN))

    def test_plan_im_repo_ist_lesbar(self):
        for nummer, plan in ap.staffel_plaene():
            tage = ap.lies_tage(plan.read_text(encoding="utf-8"))
            self.assertEqual([t[0] for t in tage], list(range(1, len(tage) + 1)), f"Staffel {nummer}")
            self.assertGreaterEqual(len(tage), 2)
            for _, _, stand in tage:
                self.assertRegex(stand.lower(), r"^(offen|entwurf|überarbeitet)")


class ListenHinweisTest(unittest.TestCase):
    def test_ziel(self):
        self.assertIn("im Ziel", ap.listen_hinweis(ap.LISTE_ZIEL))
        self.assertIn("neue Punkte nur für Prio 1 und 2", ap.listen_hinweis(ap.LISTE_ZIEL + 1))


class SchalterTest(unittest.TestCase):
    def issue(self, body, nummer=160, titel=ap.ISSUE_SCHALTER):
        return {"number": nummer, "title": titel, "body": body}

    def test_zeile_lesen(self):
        self.assertEqual(ap.lies_schalter(None), (True, None))
        self.assertEqual(ap.lies_schalter("irgendein Text"), (True, None))
        an, seit = ap.lies_schalter("Autopilot: aus · seit 2026-11-29T10:15:00+01:00\n\nErklärung")
        self.assertFalse(an)
        self.assertEqual(seit, b(2026, 11, 29, 10, 15))
        self.assertEqual(ap.lies_schalter("Autopilot: AN · seit 2026-11-30T09:00:00+01:00")[0], True)
        self.assertEqual(ap.lies_schalter("Autopilot: aus · seit irgendwann"), (False, None))
        self.assertEqual(ap.lies_schalter(ap.schalter_text(False, b(2026, 11, 29, 10, 15))),
                         (False, b(2026, 11, 29, 10, 15)))

    def test_stand_ohne_issue_und_aeltestes_gilt(self):
        with mock.patch.object(ap, "gh", return_value=[]):
            self.assertTrue(ap.schalter_stand().an)
        def gh(pfad, **kw):   # die Liste darf veraltet sein; es zählt das einzelne Issue
            return liste if "issues?" in pfad else self.issue("Autopilot: aus · seit 2026-11-29T10:15:00+01:00")

        veraltet = [self.issue("Autopilot: an", nummer=170), self.issue("Autopilot: an"),
                    self.issue("Autopilot: aus", nummer=150, titel="anders"),
                    {**self.issue("Autopilot: an", nummer=140), "pull_request": {}}]
        liste = veraltet
        with mock.patch.object(ap, "gh", side_effect=gh):
            stand = ap.schalter_stand()
        self.assertEqual((stand.an, stand.nummer, stand.seit), (False, 160, b(2026, 11, 29, 10, 15)))

    def test_nicht_lesbar_heisst_an(self):
        with mock.patch.object(ap, "gh", side_effect=ap.GhFehler("kein Netz")), contextlib.redirect_stdout(io.StringIO()):
            self.assertTrue(ap.schalter_sicher().an)

    def mergen(self, titel, stand, dateien=(), **mehr):
        offen = {**pr(titel=titel), "state": "open"}
        aufrufe = []

        def gh(pfad, **kw):
            aufrufe.append((kw.get("methode", "GET"), pfad))
            if pfad.endswith("/pulls/7"):
                return offen
            if "/pulls/7/files" in pfad:
                return [{"filename": d} for d in dateien]
            if "/compare/" in pfad:
                return {"behind_by": 1}        # danach endet mergen mit 3, ohne zu mergen
            raise AssertionError(pfad)

        with mock.patch.object(ap, "gh", side_effect=gh), mock.patch.object(ap, "schalter_stand", return_value=stand), \
                contextlib.redirect_stdout(io.StringIO()):
            return ap.befehl_mergen(7, 0, 0, **mehr), aufrufe

    def test_mergen_verweigert_auftrag_und_kopf_ausser_im_chat(self):
        for datei in ap.NUR_IM_CHAT:
            ergebnis, aufrufe = self.mergen("[Autopilot N1] Auftrag", ap.Schalter(), dateien=("README.md", datei))
            self.assertEqual(ergebnis, 4, datei)
            self.assertFalse(any(m == "PUT" for m, _ in aufrufe))
            # Auch ein Abgleich-PR darf den Auftrag nicht ändern.
            self.assertEqual(self.mergen("[Autopilot Schalter] Abgleich", ap.Schalter(), dateien=(datei,))[0], 4)
            self.assertEqual(self.mergen("[Autopilot N1] Auftrag", ap.Schalter(), dateien=(datei,), trotz_aus=True)[0], 3)
        self.assertEqual(self.mergen("[Autopilot N1] Doku", ap.Schalter(), dateien=("docs/autopilot/README.md",))[0], 3)

    def test_geaenderte_dateien_blaettert_und_nennt_alte_namen(self):
        seiten = {1: [{"filename": f"a{i}"} for i in range(100)],
                  2: [{"filename": "neu.md", "previous_filename": "docs/autopilot/auftrag.md"}]}
        with mock.patch.object(ap, "gh", side_effect=lambda pfad, **kw: seiten[int(pfad.rsplit("page=", 1)[1])]):
            namen = ap.geaenderte_dateien(7)
        self.assertEqual(len(namen), 102)
        self.assertIn("docs/autopilot/auftrag.md", namen)

    def test_mergen_verweigert_wenn_aus(self):
        aus = ap.Schalter(an=False, seit=b(2026, 11, 29, 10, 15), nummer=160)
        ergebnis, aufrufe = self.mergen("[Autopilot B2] Stopp", aus)
        self.assertEqual(ergebnis, 4)
        self.assertFalse(any(m == "PUT" for m, _ in aufrufe))
        self.assertEqual(self.mergen("[Autopilot B2] Stopp", ap.Schalter())[0], 3)              # an: weiter wie bisher
        self.assertEqual(self.mergen("[Autopilot Schalter] Abgleich 30.11.2026", aus)[0], 3)   # Abgleich darf
        self.assertEqual(self.mergen("[Autopilot B2] Stopp", aus, trotz_aus=True)[0], 3)       # Chat mit dem Betreiber

    def schalten(self, wert, stand):
        aufrufe = []

        def gh(pfad, **kw):
            aufrufe.append((kw.get("methode", "GET"), pfad, kw.get("daten")))
            return {"number": 160}

        with mock.patch.object(ap, "gh", side_effect=gh), mock.patch.object(ap, "schalter_stand", return_value=stand), \
                mock.patch.object(ap, "jetzt", return_value=b(2026, 11, 30, 9, 0)), \
                contextlib.redirect_stdout(io.StringIO()):
            return ap.befehl_schalter(wert, "Wort des Betreibers"), aufrufe

    def test_aus_legt_issue_an_und_an_aendert_es(self):
        ergebnis, aufrufe = self.schalten("aus", ap.Schalter())
        self.assertEqual(ergebnis, 0)
        self.assertEqual(aufrufe[0][:2], ("POST", f"repos/{ap.REPO}/issues"))
        self.assertEqual(ap.lies_schalter(aufrufe[0][2]["body"]), (False, b(2026, 11, 30, 9, 0)))
        self.assertTrue(aufrufe[1][2]["body"].startswith("Schalter · aus · "))

        aus = ap.Schalter(an=False, seit=b(2026, 11, 29, 10, 15), nummer=160)
        ergebnis, aufrufe = self.schalten("an", aus)
        self.assertEqual(aufrufe[0][:2], ("PATCH", f"repos/{ap.REPO}/issues/160"))
        self.assertTrue(ap.lies_schalter(aufrufe[0][2]["body"])[0])
        self.assertIn("war aus seit", aufrufe[1][2]["body"])

    def test_gleicher_stand_aendert_nichts(self):
        aus = ap.Schalter(an=False, seit=b(2026, 11, 29, 10, 15), nummer=160)
        self.assertEqual(self.schalten("aus", aus)[1], [])
        self.assertEqual(self.schalten("an", ap.Schalter())[1], [])

    def test_abgleich_nennt_prs_und_offene_punkte(self):
        aus = ap.Schalter(an=False, seit=b(2026, 11, 29, 10, 15), nummer=160)
        gemergt = [{**pr(titel="[Autopilot B2] Stopp"), "number": 161, "merged_at": "2026-11-29T12:00:00Z"},
                   {**pr(titel="Pi-Client: Lautstärke", ref="manuel/lautstaerke"), "number": 162,
                    "merged_at": "2026-11-29T15:00:00Z"},
                   {**pr(titel="[Autopilot A1] alt"), "number": 150, "merged_at": "2026-11-28T15:00:00Z"}]

        def gh(pfad, **kw):
            if "/commits?" in pfad:
                return [{"sha": "abc"}]
            if "/compare/" in pfad:
                return {"total_commits": 5, "files": [{"filename": "pi-client/kunibert.py"},
                                                      {"filename": "docs/autopilot/backlog.md"}]}
            if "/pulls?state=open" in pfad:
                return [{**pr(titel="[Autopilot C1] Firmware", body="Status: in Arbeit (29.11. 09:50)"),
                         "number": 159, "created_at": "2026-11-29T08:40:00Z"}]
            raise AssertionError(pfad)

        with tempfile.TemporaryDirectory() as ordner:
            liste = Path(ordner) / "backlog.md"
            liste.write_text("### B2 · Stopp\n- Rolle: Bauen · Prio: 2 · Status: offen\n"
                             "### C1 · Firmware\n- Rolle: Bauen · Prio: 3 · Status: offen\n", encoding="utf-8")
            with mock.patch.object(ap, "gh", side_effect=gh), mock.patch.object(ap, "gemergte_prs_seit", return_value=gemergt), \
                    mock.patch.object(ap, "ARBEITSLISTE", liste):
                text = "\n".join(ap.abgleich(aus, b(2026, 11, 30, 9, 0)))
        self.assertIn("Gemergte PRs: 2", text)
        self.assertIn("#162 · ohne Autopilot", text)
        self.assertNotIn("#150", text)
        self.assertIn("(erledigt?): B2", text)
        self.assertIn("pi-client/kunibert.py", text)
        self.assertIn("#159 · Autopilot · vor dem Ausschalten angelegt", text)
        self.assertIn("schalter an", text)


class AlterStandTest(unittest.TestCase):
    def test_fehlt_der_neueste_commit_von_main(self):
        with tempfile.TemporaryDirectory() as ordner:
            def git(*teile):
                return subprocess.run(["git", "-C", ordner, "-c", "user.name=t", "-c", "user.email=t@example.org",
                                       "-c", "commit.gpgsign=false", *teile], check=True, capture_output=True, text=True).stdout.strip()

            git("init", "-q")
            git("commit", "-q", "--allow-empty", "-m", "eins")
            eins = git("rev-parse", "--short=7", "HEAD")
            git("commit", "-q", "--allow-empty", "-m", "zwei")
            zwei = git("rev-parse", "--short=7", "HEAD")
            with mock.patch.object(ap, "ORDNER", Path(ordner)):
                self.assertFalse(ap.stand_ist_alt(eins), "der eigene Stand ist neuer")
                self.assertFalse(ap.stand_ist_alt(zwei))
                git("checkout", "-q", "--detach", eins)
                self.assertTrue(ap.stand_ist_alt(zwei))
                self.assertTrue(ap.stand_ist_alt("0123456"), "noch nicht geholt")
                self.assertFalse(ap.stand_ist_alt(""), "unbekannt")
                with mock.patch.object(ap.subprocess, "run", side_effect=FileNotFoundError):
                    self.assertFalse(ap.stand_ist_alt(zwei), "ohne Git kein Hinweis")


class IssueTest(unittest.TestCase):
    def test_aeltestes_gilt(self):
        liste = [{"number": 88, "title": ap.ISSUE_LAEUFE}, {"number": 86, "title": ap.ISSUE_LAEUFE},
                 {"number": 90, "title": "anders"}, {"number": 85, "title": ap.ISSUE_LAEUFE, "pull_request": {}}]
        with mock.patch.object(ap, "gh", return_value=liste):
            self.assertEqual(ap.finde_issues(ap.ISSUE_LAEUFE), [86, 88])
            self.assertEqual(ap.finde_issue(ap.ISSUE_LAEUFE, anlegen=False), 86)


if __name__ == "__main__":
    unittest.main()
