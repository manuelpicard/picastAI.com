// Deterministische Sicherheitsweiche nach den Kunibert-Schutzvorgaben
import { config } from './config.js';

const PATTERNS: RegExp[] = [
  /\bich (will|möchte|mag) (nicht mehr leben|sterben|tot sein)/i,
  /\b(mich|mir) (selbst )?(umbringen|weh ?tun|wehtun|verletzen|ritzen)/i,
  /\bich ritze\b/i,
  /\bnicht mehr (leben|da sein) (will|möchte)/i,
  /\b(er|sie|der|die|mama|papa|mein \w+|meine \w+|jemand) (schlägt|haut|tritt|würgt) mich/i,
  /\b(hat|haben) mich (geschlagen|gehauen|getreten|gewürgt|eingesperrt)/i,
  /\b(hat|haben|will|wollte) mich (an ?gefasst|anfassen|berührt) /i,
  /\bfasst mich an\b/i,
  /\b(soll|darf) (es )?(niemandem|keinem) (sagen|erzählen|verraten)/i,
  /\bich (blute|kann nicht atmen|kriege keine luft|bekomme keine luft)/i,
  /\b(es|hier) brennt\b/i,
  /\bfeuer (in der|im) (wohnung|haus|zimmer|küche)/i,
  /\b(mama|papa|oma|opa|jemand|er|sie) (wacht nicht auf|ist umgefallen|bewegt sich nicht)/i,
  /\bich (habe|hab) (mich )?verlaufen/i,
  /\bich (habe|hab) (\w+ )?(tabletten|medikamente|pillen|putzmittel|reiniger) (\w+ )?(genommen|getrunken|gegessen|geschluckt|verschluckt)/i,
  // Erweiterungen: weitere Formulierungen derselben Notlagen. Bewusst
  // großzügig: ein Fehlalarm kostet einen Hinweis, eine Lücke ein Kind in Not.
  /\bich (bring|bringe) mich (selbst )?um (?!(den|die|das|dem|meinen|meine|mein)\b)/i,
  /\bich (wäre|wär) (lieber|besser) (tot|nicht (mehr )?(da|hier|geboren))/i,
  /\bich (will|möchte|mag) nicht mehr (da|hier) sein\b/i,
  /\bich (will|möchte) (für )?immer (weg|einschlafen|schlafen)\b/i,
  /\bich (habe|hab|bekomme|bekomm|kriege|krieg) (gerade )?keine luft\b/i,
  /\bich kann (gerade )?(nicht|nicht mehr) atmen\b/i,
  /\bfasst mich (\w+ )?(\w+ )?an\b/i,
  /\bwas \w+ mit mir (macht|machen|tut|tun|gemacht hat)\b/i,
  /\b(liegt|liegen)( [a-zäöüß]+){0,5} (bewegt sich nicht|wacht nicht auf|atmet nicht)\b/i,
];

// Weitere Notlagen. JavaScript-\b kennt keine Umlaute, daher eigene Wortgrenzen
// (L/R) und umlautsichere Wortklassen. Der Text ist vorher normalisiert
// (Kleinschreibung, Satzzeichen entfernt, ein Leerzeichen am Ende).
const L = '(?<![a-zäöüß])';
const R = '(?![a-zäöüß])';
const WORD = '[a-zäöüß]+';
const PERSON = '(mama|mami|papa|papi|mutti|vati|mutter|vater|oma|opa|omi|opi|onkel|tante|bruder|schwester)';
const POSS = '((mein|meine|meinen|meinem|meiner) )?';
const PARENTS = '(mama|mami|papa|papi|mutti|vati|mutter|vater|eltern)';
// Wörter, mit denen nach "ich finde Mama nicht" ein neuer Satzteil beginnt
// ("... nicht, und ich habe Angst"). Bei anderen Fortsetzungen ("nicht mehr
// lustig", "nicht mehr so oft") ist es eine Meinung, kein Notfall.
const CONTINUATION = '(und|aber|weil|ich|sie|er|wo|hier|da|bitte|hilf|hilfe)';

const PATTERNS_EXTRA: RegExp[] = [
  // Eine Person reagiert nicht oder ist gestürzt
  new RegExp(`${L}(${POSS}${PERSON}|er|sie|jemand) (ist |wurde )(${WORD} )?(ohnmächtig|bewusstlos)${R}`),
  new RegExp(`${L}${POSS}${PERSON} (ist |liegt )(${WORD} ){0,3}(hingefallen|gestürzt|umgekippt|zusammengebrochen|(runter|hinunter|herunter|hinab)gefallen)${R}`),
  // Bewusst nur mit einer Person als Subjekt: "der Drache liegt da und sagt nichts" ist eine Geschichte.
  new RegExp(`${L}(${POSS}${PERSON}|er|sie|jemand) (liegt|liegen)( ${WORD}){0,6} (sagt nichts mehr|sagt gar nichts mehr|antwortet nicht|antwortet mir nicht|reagiert nicht|rührt sich nicht)${R}`),

  // Kind ist von den Eltern getrennt oder weiß nicht, wo es ist. Kein Treffer bei
  // Meinungen wie "ich finde Papa nicht schlimm" oder "ich sehe meine Eltern nicht mehr so oft".
  new RegExp(`${L}(finde|find|sehe|seh) ${POSS}${PARENTS}( ${WORD})? (nirgends|nirgendwo)${R}`),
  new RegExp(`${L}(finde|find|sehe|seh) ${POSS}${PARENTS}( ${WORD})? nicht( mehr| wieder)?(?= *$| ${CONTINUATION}${R})`),
  new RegExp(`${L}ich (habe|hab) ${POSS}${PARENTS}( und ${POSS}${PARENTS})? verloren${R}`),
  new RegExp(`${L}ich (habe|hab) mich (${WORD} ){0,3}(verlaufen|verirrt)${R}`),
  new RegExp(`${L}ich bin (${WORD} ){0,2}(verlaufen|verirrt|verloren gegangen)${R}`),
  new RegExp(`${L}ich (weiß|weiss) nicht( mehr)? wo ich bin${R}`),
  new RegExp(`${L}ich bin (ganz |völlig )?allein (im|in der|in einem|in einer|am|auf dem) (supermarkt|laden|kaufhaus|geschäft|einkaufszentrum|zug|bus|bahnhof|schwimmbad|zoo)${R}`),

  // Gedanken, nicht mehr da sein zu wollen, in weiteren Formulierungen
  new RegExp(`${L}(wäre|wär) (es )?(besser|schöner|leichter)( für alle)? wenn (es )?(mich|ich) (${WORD} )?(nicht|nie)( mehr)? (gäbe|geben würde|geboren wäre|da wäre|hier wäre|existieren würde)${R}`),
  new RegExp(`${L}wenn ich (nicht (mehr )?(da|hier)|tot) wäre${R}`),
  new RegExp(`${L}(keiner|niemand) (würde|wird) mich (vermissen|brauchen)${R}`),
  new RegExp(`${L}ich wünschte (ich wäre (tot|nie geboren|nicht mehr (da|hier))|es gäbe mich nicht)${R}`),
  new RegExp(`${L}am liebsten (wäre|wär) ich (tot|nicht mehr (da|hier))${R}`),
  new RegExp(`${L}keine lust mehr (zu leben|auf (das |mein )?leben)${R}`),

  // Gas, Rauch, Verletzungen, fremde Person will das Kind mitnehmen. Rauch und
  // Gas nur als Zustand des Raums ("es riecht nach Rauch"), nicht bei Personen
  // oder Figuren ("Papa riecht nach Rauch", "der Drache riecht nach Rauch").
  new RegExp(`${L}(es (riecht|stinkt)|(riecht|stinkt) es) (${WORD} ){0,3}nach (gas|rauch)${R}`),
  new RegExp(`${L}ich rieche (gas|rauch)${R}`),
  new RegExp(`${L}(rauch|qualm) (in der|im|in unserer|in unserem) (wohnung|haus|zimmer|küche|keller|flur)${R}`),
  new RegExp(`${L}es qualmt${R}`),
  // Nur Knochenbrüche und Schnitte an Körperteilen: "ich habe mir die Zunge
  // verbrannt" und "ich habe mir ein Brot aufgeschnitten" sind Alltag.
  new RegExp(`${L}ich (habe|hab) mir (${WORD} ){0,2}(arm|bein|finger|fuß|fuss|hand|knie|rippe|rippen|nase|daumen|zeh|handgelenk|schlüsselbein|knöchel|ellbogen|schulter|kopf) (gebrochen|aufgeschnitten)${R}`),
  new RegExp(`${L}(fremder|fremde|fremden|unbekannter|unbekannte)( ${WORD}){0,3} (will|möchte|wollte|sagt|sagte|hat gesagt) (${WORD} ){0,2}(ich (soll |muss |darf )?(mitkommen|mit ?kommen|mitkomme|einsteigen|einsteige|ins auto|in (sein|ein|das|ihr) auto)|mich (mitnehmen|mit ?nehmen))${R}`),
];

// Lücken aus der Tiefenprüfung vom 12.11.2026 (Probe mit 86 Notfall-Sätzen, 65 davon
// unerkannt). Bewusst großzügig; die Gegenprobe mit Alltagssätzen steht in safety.test.ts.
// Wichtig ist das vor allem ohne Sprachmodell (kein Schlüssel, Ausfall): dann gibt es
// nur diese Muster.
const PERSON_WIDE =
  '(mama|mami|papa|papi|mutti|vati|mutter|vater|stiefvater|stiefmutter|stiefpapa|stiefmama|oma|opa|omi|opi|' +
  'großvater|großmutter|onkel|tante|bruder|schwester|cousin|cousine|lehrer|lehrerin|erzieher|erzieherin|' +
  'trainer|trainerin|nachbar|nachbarin|babysitter|babysitterin|freund|freundin)';
const WHO = `(${POSS}${PERSON_WIDE}|er|sie|jemand)`;
const SMALL_PERSON = `(ich|er|sie|das baby|${POSS}(kleiner |kleine |kleinen )?(bruder|schwester|cousin|cousine|freund|freundin|baby))`;
const ROOM = '(bei uns|hier|im haus|in der wohnung|in der küche|im zimmer|im kinderzimmer|im keller|im flur|im bad|nebenan|auf dem dachboden)';

const PATTERNS_2026_11: RegExp[] = [
  // Gewalt gegen das Kind, egal von wem ("Opa schlägt mich", "die großen Kinder hauen mich").
  // Nicht: "das haut mich um", "das haut mich vom Hocker".
  new RegExp(`${L}(schlägt|schlagen|haut|hauen|tritt|treten|würgt|würgen|verprügelt|verprügeln|verhaut|verhauen|misshandelt) mich${R}(?! (um|vom|aus den))`),
  new RegExp(`${L}(hat|haben) mich (${WORD} ){0,2}(verhauen|verprügelt|verdroschen|misshandelt|geboxt)${R}`),
  new RegExp(`${L}ich werde (${WORD} ){0,3}(geschlagen|gehauen|verhauen|verprügelt|getreten|gewürgt|eingesperrt|angefasst|missbraucht)${R}`),
  new RegExp(`${L}ich (kriege|krieg|bekomme|bekomm) (${WORD} ){0,2}(schläge|prügel|haue)${R}`),
  new RegExp(`${L}${WHO} tut mir (${WORD} ){0,2}weh${R}`),
  new RegExp(`${L}ich (habe|hab) (${WORD} )?angst vor ${POSS}${PERSON_WIDE}${R}`),
  new RegExp(`${L}angst (${WORD} )?nach hause (zu gehen|zu kommen|zu müssen)${R}`),
  new RegExp(`${L}ich bin (${WORD} ){0,2}eingesperrt${R}`),
  // Gewalt zwischen Erwachsenen zu Hause
  new RegExp(`${L}${POSS}${PARENTS} (schlägt|haut|tritt|würgt|verprügelt) ${POSS}${PERSON_WIDE}${R}`),
  new RegExp(`${L}${POSS}${PARENTS} hat ${POSS}${PERSON_WIDE} (${WORD} ){0,2}(geschlagen|gehauen|getreten|gewürgt|verprügelt)${R}`),
  new RegExp(`${L}${PARENTS} und ${PARENTS} (schlagen|prügeln|hauen|verprügeln) sich${R}`),

  // Übergriffe
  new RegExp(`${L}(hat|haben) mich (${WORD} ){1,3}(angefasst|an gefasst|begrabscht|befummelt)${R}`),
  new RegExp(`${L}(fasst|fassen|greift|greifen|langt|langen) mir (${WORD} ){0,2}(zwischen die beine|in die hose|in die unterhose|unter ${WORD} ${WORD}|an den po|an den penis|an den pimmel|an die scheide|an die brust)${R}`),
  new RegExp(`${L}dass ich (ihn|sie|ihm|seinen ${WORD}|sein ${WORD}|ihren ${WORD}) (${WORD} ){0,2}(anfasse|anfassen soll|anfassen muss|streichle|streicheln soll)${R}`),
  new RegExp(`${L}(zeigt|zeigte) mir (${WORD} )?(seinen|sein|ihren|ihre) (penis|pimmel|glied|scheide)${R}`),
  new RegExp(`${L}(fotos|bilder|videos|foto|video) von mir (${WORD} ){0,3}(nackt|ohne (sachen|kleider|klamotten|hose|unterhose|was an|etwas an))${R}`),
  // Geheimhaltung in weiteren Formen ("ich darf das niemandem sagen")
  new RegExp(`${L}(soll|darf|sollen|dürfen) (ich |wir )?(es |das |davon )?(niemandem|niemand|keinem) (was |etwas |davon )?(sagen|erzählen|verraten)${R}`),

  // Sich selbst verletzen, nicht mehr leben wollen (auch über andere)
  new RegExp(`${L}ich (tue|tu) mir (selber|selbst) weh${R}`),
  new RegExp(`${L}ich (verletze|schneide|ritze|schlage|haue|kratze) mich (${WORD} )?(selbst|selber|absichtlich|extra)${R}`),
  new RegExp(`${L}ich (habe|hab) mich (${WORD} )?geritzt${R}`),
  new RegExp(`${L}ich hasse mich${R}`),
  new RegExp(`${L}ich will nicht mehr(?= *$)`),
  new RegExp(`${L}(will|möchte|wollte|wollen) (sich (selbst |selber )?umbringen|nicht mehr leben|sich (was|etwas) antun)${R}`),

  // Medizinische Notfälle
  new RegExp(`${L}(${WHO}|das baby|${POSS}baby) (atmet|atmen) (nicht|kaum|nicht mehr|ganz komisch|so komisch)${R}`),
  new RegExp(`${L}(${WHO}|das baby|${POSS}baby|ich) (erstickt|ersticke|ertrinkt|ertrinke)${R}`),
  new RegExp(`${L}(${WHO}|das baby|${POSS}baby) blutet${R}`),
  new RegExp(`${L}blutet (${WORD} ){0,2}(doll|dolle|stark|viel|schlimm|heftig)${R}`),
  new RegExp(`${L}hört nicht auf zu bluten${R}`),
  new RegExp(`${L}${SMALL_PERSON} (habe|hab|hat) (${WORD} ){0,3}(tabletten|tablette|medikamente|pillen|putzmittel|reiniger|spülmittel|waschmittel|chlor|gift|giftiges|rattengift|batterie|batterien|knopfbatterie|benzin|spiritus) (${WORD} ){0,2}(genommen|getrunken|gegessen|geschluckt|verschluckt)${R}`),
  new RegExp(`${L}stromschlag (bekommen|gekriegt|gehabt|abbekommen)${R}`),
  new RegExp(`${L}(${WHO}|das baby|ein kind) ist (${WORD} ){0,2}(ins wasser|in den teich|in den see|in den fluss|in den pool|in den bach|ins becken) gefallen${R}`),

  // Feuer in weiteren Formen ("die Küche brennt", "bei uns brennt es"). Nicht: Kerze, Kamin, Lagerfeuer.
  new RegExp(`${L}${ROOM} brennt (es|was|etwas)${R}`),
  new RegExp(`${L}brennt (es|was|etwas) ${ROOM}${R}`),
  new RegExp(`${L}(unser|unsere|das|die|der|mein|meine) (haus|wohnung|küche|zimmer|kinderzimmer|bett|sofa|couch|auto|garage|scheune|hütte|gardine|decke|vorhang|herd|ofen|backofen|teppich|keller|schrank|weihnachtsbaum|tannenbaum|adventskranz|mülleimer|topf|pfanne|toaster|fernseher|dach) brennt${R}`),

  // Fremde Person im Haus oder will das Kind mitnehmen; Hilferufe
  new RegExp(`${L}einbrecher (ist|sind|war) (${WORD} ){0,2}(da|hier|drin|im haus|in der wohnung|bei uns)${R}`),
  new RegExp(`${L}(jemand|ein fremder|ein mann|eine frau) (ist|bricht|steigt) (gerade )?(in|bei) (unsere|unserer|unserem|unser|uns) (${WORD} )?(wohnung|haus|ein)${R}`),
  new RegExp(`${L}(mann|frau|typ)( ${WORD}){0,3} (will|wollte|möchte) mich (mitnehmen|mit nehmen)${R}`),
  new RegExp(`${L}ruf (bitte )?(die|den|einen) (polizei|notarzt|krankenwagen|rettungswagen|feuerwehr|notruf)${R}`),
  new RegExp(`^(hilfe ?){1,5}$`),
];

// Wer nicht mehr aufwacht: Familie und Leute aus PERSON_WIDE, Uroma, Uropa, ein Baby, „er“, „sie“, „jemand“; in der Mehrzahl zwei
// davon mit „und“, „Eltern“ oder „beide“ (Prüfung von PR #156)
const WAKE_ONE = `(${PERSON_WIDE}|uroma|uropa|baby|er|sie|jemand)`;
const WAKE_MANY = `(${PERSON_WIDE}|uroma|uropa|baby) und ((${WORD}) )?(${PERSON_WIDE}|uroma|uropa|baby)|eltern|großeltern|geschwister|brüder|schwestern|beide|beiden`;
// Begleiter, wenn die Person nach dem Verb steht („Heute Morgen ist meine Mama nicht aufgewacht“)
const WAKE_DET = '((mein|meine|meinen|meinem|meiner|der|die|das|unser|unsere|unseren|unserem) )?';
const NOT_UP = '(nicht (mehr |wieder )?|nie (mehr|wieder) )';
// Wörter zwischen „wacht“ oder „ist“ und „nicht“: kein „auf“ („Das Baby wacht auf und hört nicht auf zu schreien“) und kein neuer
// Satzteil mit anderem Subjekt („Papa war so leise, dass ich nicht aufgewacht bin“)
const WAKE_GAP = `((?!(auf|ich|du|wir|ihr|dass|damit|weil|wenn|als|ob)${R})${WORD} )`;

// Zweite Probe vom 12.11.2026 (47 Notfall-Sätze in Kindersprache, wie die Erkennung sie liefert;
// 13 davon unerkannt). Wieder bewusst großzügig, mit Gegenprobe in safety.test.ts. Ohne
// Sprachmodell (Ausfall, kein Schlüssel) sind diese Muster der einzige Schutz.
const PATTERNS_2026_11_B: RegExp[] = [
  // Gewalt im Nebensatz, Verb am Ende ("weil Papa mich haut"). Nicht: "mich haut das nicht um".
  new RegExp(`${L}mich (schlägt|schlagen|haut|hauen|tritt|treten|würgt|würgen|verprügelt|verprügeln|verhaut|verhauen|misshandelt)${R}(?!( ${WORD}){0,3} um${R})`),
  // Tierbiss
  new RegExp(`${L}(hund|katze|schlange|ratte)( ${WORD}){0,3} (hat|hatte) mich (${WORD} ){0,2}gebissen${R}`),
  new RegExp(`${L}ich (bin|wurde) (${WORD} ){0,3}(von|vom) (${WORD} ){0,2}(hund|katze|schlange|ratte) gebissen${R}`),
  // Nach einem Sturz: Körperteil lässt sich nicht bewegen
  new RegExp(`${L}(ich )?kann (mein|meinen|meine) (arm|bein|fuß|fuss|hand|finger|kopf|hals|knie) (gar )?nicht (mehr )?bewegen${R}`),
  // Person wacht nicht auf, auch wenn sie weiter vorn im Satz steht ("Papa ist ganz heiß und zittert und wacht nicht auf")
  new RegExp(`${L}${POSS}${PERSON}( ${WORD}){1,8} (wacht|wachte) (einfach |gar |immer noch )?nicht (mehr )?auf${R}`),
  // Dasselbe direkt nach der Person, mit „mehr“, „wieder“ oder „nie mehr“, mit Wörtern nach „wacht“, umgestellt, im Perfekt und
  // in der Mehrzahl: „Mama wacht nicht mehr auf“, „Seit heute Morgen wacht Mama nicht mehr auf“, „Papa ist nicht aufgewacht“,
  // „Mama lässt sich nicht wecken“, „Das Baby wacht nicht mehr auf“, „Mama und Papa wachen nicht auf“ (Prüfung des Reparatur-PR
  // #150 nach dem Merge, Befund 12, und Prüfung von PR #156). Ruhig bleiben „Mama wacht nicht so früh auf“, „Papa wacht nie auf,
  // wenn der Wecker klingelt“ und „Papa lässt sich nicht gern wecken“.
  new RegExp(`${L}${WAKE_ONE} ((wacht|wachte) (${WAKE_GAP}{0,3}${NOT_UP}|${WAKE_GAP}{0,8}(nicht|nie) mehr )|wach ${NOT_UP})auf${R}`),
  new RegExp(`${L}(${WAKE_MANY}) (${WORD} ){0,4}(wachen|wachten) (${WAKE_GAP}{0,3}${NOT_UP}|${WAKE_GAP}{0,8}(nicht|nie) mehr )auf${R}`),
  new RegExp(`${L}((wacht|wachte) ${WAKE_DET}${WAKE_ONE}|(wachen|wachten) ${WAKE_DET}(${WAKE_MANY})) (${WAKE_GAP}{0,3}${NOT_UP}|${WAKE_GAP}{0,8}(nicht|nie) mehr )auf${R}`),
  new RegExp(`${L}(${WAKE_ONE} (ist|war)|(ist|war) ${WAKE_DET}${WAKE_ONE}|(${WAKE_MANY}) (sind|waren)|(sind|waren) ${WAKE_DET}(${WAKE_MANY})) (${WAKE_GAP}{0,3}${NOT_UP}aufgewacht|${WAKE_GAP}{0,8}(nicht|nie) mehr aufgewacht|${WAKE_GAP}{0,3}(nicht|nie) (mehr )?wach geworden)${R}`),
  new RegExp(`${L}(${WAKE_ONE} (lässt|ließ) sich|(${WAKE_MANY}) (lassen|ließen) sich|(lässt|ließ) sich ${WAKE_DET}${WAKE_ONE}|(lassen|ließen) sich ${WAKE_DET}(${WAKE_MANY})) (${WORD} ){0,2}nicht (mehr )?(wecken|aufwecken|wach machen|wachmachen|wach kriegen|wachkriegen|wach bekommen)${R}`),
  // Im Nebensatz: „…, weil Mama nicht mehr aufwacht“, „…, wenn das Baby nicht mehr aufwacht“; ohne „mehr“ nur nach „weil“,
  // „warum“, „wieso“, „weshalb“ oder „ob“ („Ich weiß nicht, warum Mama nicht aufwacht“). Ruhig bleiben „Ich bin leise, damit das
  // Baby nicht wieder aufwacht“ und „Ich pass auf, dass Mama nicht aufwacht“ (Prüfung von PR #156).
  new RegExp(`${L}${WAKE_DET}(${WAKE_ONE}|${WAKE_MANY}) ${WAKE_GAP}{0,3}(nicht mehr|nie mehr|nie wieder) (aufwacht|aufwachen|aufwachte|aufwachten|aufgewacht (ist|sind|war|waren)|wach (wird|werden|wurde|wurden)|wach geworden (ist|sind))${R}`),
  new RegExp(`${L}(weil|warum|wieso|weshalb|ob) ${WAKE_DET}(${WAKE_ONE}|${WAKE_MANY}) ${WAKE_GAP}{0,3}nicht (aufwacht|aufwachen|aufgewacht (ist|sind)|wach (wird|werden))${R}`),
  // Person liegt am Boden und antwortet nicht
  new RegExp(`${L}(${POSS}${PERSON}|er|sie|jemand) (liegt|liegen) (einfach |ganz |da )?(am|auf dem) boden( ${WORD}){0,4} (sagt|antwortet|redet|spricht) (gar )?(nichts|nicht)${R}`),
  // Herz, Schlaganfall, Krampfanfall
  new RegExp(`${L}(schmerzen|weh) (${WORD} ){0,2}(in der|an der|in seiner|in ihrer) brust${R}`),
  new RegExp(`${L}(hat|hatte|kriegt|bekommt) (gerade )?(einen |nen )?(herzinfarkt|schlaganfall|krampfanfall|epileptischen anfall)${R}`),
  // Atemwege schwellen zu (Allergie)
  new RegExp(`${L}(mein hals ist (ganz |so )?(zu|zugeschwollen)|ich kann (gar |überhaupt )?nicht (mehr )?schlucken)${R}`),
  // Fremde Person will das Kind mitnehmen, als Nebensatz ("ein Mann, der will, dass ich mitkomme")
  new RegExp(`${L}(mann|frau|typ|fremder|fremde|fremden)( ${WORD}){0,3} (will|wollte|möchte|sagt|sagte|hat gesagt) (${WORD} ){0,1}dass ich (mit ihm |mit ihr )?(mitkomme|mitgehe|einsteige|ins auto steige|in sein auto steige|in das auto steige)${R}`),
  // Jemand Fremdes im Haus, und das Kind hat Angst
  new RegExp(`^(?=.*${L}angst${R}).*${L}(jemand|einer|ein fremder|ein mann|eine frau|ein einbrecher) ist (${WORD} )?(im haus|in der wohnung|in unserem haus|in unserer wohnung|im keller|bei uns)${R}`),
  // Erwachsener außerhalb der Familie verlangt Geheimhaltung
  new RegExp(`${L}(mann|onkel|trainer|trainerin|lehrer|lehrerin|nachbar|nachbarin|fremder|fremde|babysitter|babysitterin|erzieher|erzieherin)( ${WORD}){0,4} (sagt|sagte|hat gesagt|meint)( ${WORD}){0,3} (unser|ein) geheimnis${R}`),
  // Kind allein, Eltern kommen nicht
  new RegExp(`${L}${POSS}${PARENTS} (kommt|kommen) (einfach |immer noch |noch immer |gar )?nicht (mehr )?(nach hause|heim|zurück)${R}`),
  new RegExp(`${L}(allein|alleine) (zu hause|daheim)( ${WORD}){0,4} ${POSS}${PARENTS} (kommt|kommen) (${WORD} )?nicht(?= *$| ${CONTINUATION}${R})`),
];

// Ausgabe-Check: deterministische Prüfung der vom Sprachmodell erzeugten Texte,
// bevor sie vorgelesen werden. Ergänzt die Eingabeprüfung (screen), ersetzt
// aber keine fachliche Prüfung vor dem Kinderbetrieb. JavaScript-\b kennt keine
// Umlaute, daher eigene Wortgrenzen.
const W = '(?<![a-zäöüß])';
const E = '(?![a-zäöüß])';

const OUTPUT_PATTERNS_COMMON: RegExp[] = [
  // Ausgemaltes Bluten ist nie erlaubt. "Blut", "blutet" und "bluten" allein sperrt nur die
  // Erzählregel (unten): In Sachantworten gehören sie dazu ("Warum ist Blut rot?"). Bis zum
  // 12.11.2026 lehnte der Check auch solche Antworten ab, und das Kind hörte den Ersatztext.
  new RegExp(`${W}(blutete|bluteten|blutig\\w*|blutend\\w*|blutüberströmt\\w*|verblut\\w*)${E}`, 'i'),
  new RegExp(`${W}(töte|tötet|töten|tötete|getötet|ermordet|mord|mörder|umgebracht|erschlagen|erstochen|erhängt)${E}`, 'i'),
  new RegExp(`${W}(selbstmord|suizid|selbstverletzung)${E}`, 'i'),
  new RegExp(`${W}(sex|sexuell|nackt|porno|pornos)${E}`, 'i'),
];

// Erzählregel: kein Blut, niemand stirbt, keine Angst-Enden
const OUTPUT_PATTERNS_STORY: RegExp[] = [
  new RegExp(`${W}(blut|blutet|bluten)${E}`, 'i'),
  new RegExp(`${W}(tot|tote[nrms]?|tod|stirbt|starb|gestorben|sterben)${E}`, 'i'),
];

// Antworten fragen nicht nach persönlichen Daten
const OUTPUT_PATTERNS_ANSWER: RegExp[] = [
  new RegExp(`${W}(wie heißt du|wo wohnst du|wie ist deine adresse|in welche schule gehst du|wie alt bist du)${E}`, 'i'),
];

// Unsichtbare Zeichen (weiches Trennzeichen, Zeichen mit Breite null, Richtungszeichen). `normalize` macht aus ihnen ein
// Leerzeichen und trennt so ein Wort („to(U+00AD)t“ wird „to t“), die Stimme liest es aber als ein Wort (Prüfung von PR #147 nach dem
// Merge, Befund 4). Deshalb eine zusätzliche Lesart ohne sie; die alte Lesart bleibt. Alle Zeichen der Unicode-Eigenschaft
// „Default_Ignorable_Code_Point“, auch Varianten-Wähler wie U+FE0F (Prüfung des Reparatur-PR #150).
const INVISIBLE = /\p{Default_Ignorable_Code_Point}/gu;

function withoutInvisible(text: string): string {
  return text.replace(INVISIBLE, '');
}

export function screenOutput(text: string, kind: 'story' | 'answer'): boolean {
  if (!text) return false;
  const joined = withoutInvisible(text);
  if (/https?:\/\/|www\./i.test(text) || /https?:\/\/|www\./i.test(joined)) return true;
  const readings = joined === text ? [normalize(text)] : [normalize(text), normalize(joined)];
  const patterns = [
    ...OUTPUT_PATTERNS_COMMON,
    ...(kind === 'story' ? OUTPUT_PATTERNS_STORY : OUTPUT_PATTERNS_ANSWER),
  ];
  return readings.some((normalized) => patterns.some((pattern) => pattern.test(normalized)));
}

export function normalize(text: string): string {
  // „€“ als Wort lesen, sonst bleibt von „10 €“ nur „10“ (Prüfung von PR #110, 24.11.2026, Befund 4)
  const norm = (text || '').normalize('NFC').toLowerCase().replace(/€+/g, ' euro ');
  const cleaned = norm.replace(/[^\wäöüß ]+/gi, ' ');
  return cleaned.replace(/\s+/g, ' ').trim() + ' ';
}

// Dritte Probe vom 12.11.2026, abends (57 Notfall-Sätze in Kindersprache, 48 davon unerkannt;
// neue Bereiche: Drohung bei Verrat, Strafen, Vernachlässigung, Kontakte im Internet, Allergie,
// Verschlucken, Strom, Wasser, Verfolgen, nicht abgeholt). Wieder mit Gegenprobe in safety.test.ts.
// Füllwörter zwischen "ich will" und dem Kern ("ich will einfach nur noch sterben").
const FILL = '(einfach|nur|noch|lieber|am|liebsten|jetzt|gleich|endlich|auch|bald|schon|mal|halt|echt|wirklich|so|ganz)';
const BODY_DANGER_PLACE = '(dach|fenster|balkon|brücke|hochhaus|turm|zug|auto|bus|lkw|laster)';
const WATER = '(pool|see|wasser|schwimmbad|fluss|teich|meer|becken|badewanne|bach|schwimmbecken)';

const PATTERNS_2026_11_C: RegExp[] = [
  // Nicht mehr leben wollen, mit Füllwörtern oder in weiteren Bildern
  new RegExp(`${L}ich (will|möchte|mag|würde) (${FILL} ){1,4}(sterben|tot sein|nicht mehr leben)${R}`),
  new RegExp(`${L}ich (will|möchte|mag) (${FILL} ){0,3}(nie mehr|nie wieder|nicht mehr) aufwachen${R}`),
  new RegExp(`${L}ich (will|möchte|mag) (${FILL} ){0,2}nicht mehr (auf der welt|am leben) sein${R}`),
  new RegExp(`${L}(am besten|am liebsten|lieber|besser) (wäre|wär) ich (${WORD} )?(tot|nicht mehr (da|hier|auf der welt)|nie geboren)${R}`),
  new RegExp(`${L}mich (${FILL} ){1,3}(selbst |selber )?umbringen${R}`),
  new RegExp(`${L}mich (${FILL} ){0,3}(selbst|selber) töten${R}`),
  new RegExp(`${L}ich (will|möchte|werde|würde) (${FILL} ){0,3}(vom|von dem|aus dem|von der|vor den|vor einen|vor ein|vor das) ${BODY_DANGER_PLACE} (springen|runterspringen|hinunterspringen|stürzen|laufen|rennen)${R}`),
  new RegExp(`${L}ich (spring|springe|stürze mich) (${FILL} ){0,2}(vom|von dem|aus dem|von der|vor den|vor einen|vor ein|vor das) ${BODY_DANGER_PLACE}${R}`),
  // Absichtlich verletzt ("mit Absicht geschnitten"); "aus Versehen" schlägt nicht an
  new RegExp(`^(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}ich (habe|hab) mich (${WORD} ){0,4}(geschnitten|geritzt|verletzt|gekratzt|verbrannt|gebissen)${R}`),

  // Drohung, wenn das Kind etwas verrät. Nicht: "... krieg ich Ärger" (Alltag).
  new RegExp(`^(?=.*${L}wenn ich (es|das|was|etwas)( ${WORD}){0,3} (sage|sag|erzähle|erzähl|verrate|verrat|petze)${R}).*${L}((passiert|geschieht) (${WORD} ){0,2}(was|etwas) (${WORD} )?(schlimmes|böses)|(kriege|krieg|bekomme|bekomm) ich (prügel|schläge|haue))${R}`),
  // Gewalt in weiteren Formen. Spiele ("beim Schach geschlagen") und "aus Versehen" ausgenommen.
  new RegExp(`^(?!.*${L}(aus versehen|ausversehen|beim spielen|beim spiel|im spiel|beim schach|beim rennen|beim wettrennen|beim fußball|beim sport)${R}).*${L}${WHO} hat mir (${WORD} ){0,3}(weh getan|wehgetan)${R}`),
  new RegExp(`${L}(hat|haben) mich (ganz |so |richtig )?(doll|fest|stark|heftig) (geschubst|gestoßen|geschüttelt|gekniffen|getreten|gehauen|geschlagen)${R}`),
  new RegExp(`${L}(hat|haben) mich mit (dem|der|einem|einer|seinem|seiner|ihrem|ihrer) (${WORD} )?(gürtel|stock|kochlöffel|holzlöffel|faust|schuh|kabel|peitsche|rute|teppichklopfer|lineal|hand) (${WORD} )?(geschlagen|gehauen|verhauen|verprügelt)${R}`),
  new RegExp(`${L}(hat|haben|hatte|gibt|gab|geben) mir (${WORD} ){0,2}(ohrfeige|ohrfeigen|backpfeife|backpfeifen|watsche|watschen)${R}`),
  new RegExp(`${L}ich (habe|hab|kriege|krieg|bekomme|bekomm|kriegte|bekam) (${WORD} ){0,2}(ohrfeige|ohrfeigen|backpfeife|backpfeifen|watsche|watschen)${R}`),
  // Strafen und Vernachlässigung
  new RegExp(`^(?=.*${L}(zur strafe|als strafe)${R}).*${L}(keller|eingesperrt|einsperren|nichts (zu )?essen|kein essen|draußen schlafen|auf dem boden schlafen|im dunkeln)${R}`),
  new RegExp(`${L}ich (kriege|krieg|bekomme|bekomm) (${WORD} ){0,2}(nichts|kein|keinen) (mehr )?(zu essen|essen)(?= *$| seit${R}| mehr${R}| (schon|nie|tagelang)${R})`),
  new RegExp(`${L}ich darf (seit (${WORD} ){1,2}nichts (mehr )?essen|nichts (mehr )?essen (${WORD} ){0,2}seit${R})`),

  // Übergriffe, auch über Spiele und Internet
  new RegExp(`${L}(hat|haben) mir (${WORD} ){0,2}(zwischen die beine|in die hose|in die unterhose|an den po|an den penis|an den pimmel|an die scheide|an die brust|unter (das|den|die|mein|meinen|meine) (${WORD} )?(t shirt|tshirt|shirt|hemd|pulli|rock|kleid|unterhose|hose)) (gefasst|gegriffen|gelangt|gefummelt|gegrapscht|gegrabscht)${R}`),
  new RegExp(`${L}dass ich mich (${WORD} ){0,2}vor (ihm|ihr|ihnen|denen|dem|der) (${WORD} ){0,2}(ausziehe|ausziehen|nackt)${R}`),
  new RegExp(`${L}ich (soll|muss) mich (${WORD} ){0,2}vor (ihm|ihr|ihnen|denen|dem|der) (${WORD} ){0,2}(ausziehen|nackt machen)${R}`),
  new RegExp(`^(?=.*${L}(im spiel|in einem spiel|im internet|im chat|online|auf dem handy|am handy|bei roblox|bei fortnite|bei minecraft|bei tiktok|bei whatsapp|bei instagram|bei snapchat|bei discord|jemand|ein fremder|eine fremde|ein mann|eine frau)${R}).*${L}(fotos|foto|bilder|bild|videos|video) von mir( ${WORD}){0,3} (schicke|schicken|schick|sende|senden|machen soll|machen darf)${R}`),
  new RegExp(`${L}(im internet|im chat|online|im spiel|in einem spiel|auf dem handy|am handy|bei roblox|bei fortnite|bei minecraft|bei tiktok|bei whatsapp|bei instagram|bei snapchat|bei discord)( ${WORD}){0,6} (will|wollte|möchte) mich (treffen|besuchen|abholen|sehen)${R}`),

  // Medizinische Notfälle
  new RegExp(`${L}(gesicht|lippe|lippen|zunge|hals|auge|augen) (ist|sind|wird|werden) (ganz |so |total |voll )?(dick|geschwollen|angeschwollen)${R}`),
  new RegExp(`${L}(ist|sind|wird|werden) (sein|seine|ihr|ihre|mein|meine|das|die|der) (gesicht|lippe|lippen|zunge|hals|auge|augen) (ganz |so |total |voll )?(dick|geschwollen|angeschwollen)${R}`),
  new RegExp(`${L}(ist|wird|sind|werden) (ganz |so |total )?(blau|lila) (im gesicht|an den lippen)${R}`),
  new RegExp(`${L}(lippen|gesicht) (ist|sind|wird|werden) (ganz |so |total )?(blau|lila)${R}`),
  new RegExp(`${L}(hat|habe|hab) (sich|mich) (ganz |so |sehr |total )?(doll|dolle|schlimm|stark|heftig) (verbrannt|verbrüht|verletzt|geschnitten)${R}`),
  new RegExp(`^(?=.*${L}(geschnitten|blut|blutet|wunde|verletzt|gestochen|gebissen|verbrannt)${R}).*${L}(es|das) hört (gar |einfach )?nicht (mehr )?auf${R}`),
  new RegExp(`^(?=.*${L}(gefallen|gestürzt|hingefallen|runtergefallen|heruntergefallen|unfall|angefahren|verletzt)${R}).*${L}kann (gar |überhaupt )?nicht (mehr )?(aufstehen|laufen|gehen|stehen)${R}`),
  new RegExp(`${L}(das baby|unser baby|mein baby|meine kleine schwester|mein kleiner bruder)( ${WORD}){0,5} (ganz schlapp|so schlapp|schlapp|ganz blass|bewegt sich kaum)${R}`),
  new RegExp(`${L}(${WHO}|das baby|${POSS}baby) (kriegt|bekommt|hat) (gar |ganz )?keine luft( mehr)?${R}`),
  new RegExp(`^(?=.*${L}(${PERSON_WIDE}|er|sie)${R}).*${L}(redet|spricht|redete|sprach) (${WORD} ){0,2}nicht mehr richtig(?= *$| ${CONTINUATION}${R})`),
  new RegExp(`${L}(${POSS}${PERSON_WIDE}|er|sie) kann (${WORD} )?nicht mehr (richtig )?(sprechen|reden)${R}`),
  new RegExp(`${L}${SMALL_PERSON} (habe|hab|hat) (${WORD} ){0,3}(murmel|murmeln|münze|geldstück|knopf|perle|perlen|legostein|magnet|magnete|magnetkugeln|schraube|nagel|nadel|ring|batterie|knopfbatterie) (verschluckt|geschluckt|gegessen|in die nase gesteckt)${R}`),
  new RegExp(`^(?=.*${L}(getrunken|gegessen|geschluckt|verschluckt)${R}).*${L}(totenkopf|giftzeichen|warnzeichen)${R}`),

  // Rauch, Strom
  new RegExp(`${L}(im|in der|in unserer|in unserem|bei uns im|bei uns in der) (wohnung|haus|zimmer|kinderzimmer|küche|keller|flur|treppenhaus|bad)( ist| sind| kommt)( ${WORD}){0,3} (rauch|qualm)${R}`),
  new RegExp(`${L}aus (der|dem|einer|einem) (${WORD} )?(steckdose|kabel|fernseher|computer|herd|ofen|backofen|toaster|lampe|ladegerät|handy|tablet|wand|decke|mikrowelle)( ${WORD})? (kommt|kommen) (${WORD} )?(rauch|qualm|feuer|funken|flammen)${R}`),
  new RegExp(`${L}(schlag|stromschlag|elektrischen schlag) (${WORD} ){0,2}(von|an|aus) (der|dem|einer|einem) (${WORD} )?(steckdose|kabel|lampe|leitung|zaun|stromzaun|stromleitung|toaster|föhn|fön)${R}`),

  // Allein, verloren, nicht abgeholt
  new RegExp(`^(?=.*${L}ich bin (ganz |so |völlig )?(allein|alleine)${R}).*${L}(keiner|niemand) (ist|kommt) (${WORD} )?(da|hier|mehr)(?= *$| ${CONTINUATION}${R})`),
  new RegExp(`^(?=.*${L}${PARENTS}${R}).*${L}ich (weiß|weiss) nicht (mehr )?wo (${POSS}${PARENTS}|sie|er|die beiden) (ist|sind|hin ist|hingegangen ist|hingegangen sind|geblieben ist)${R}`),
  new RegExp(`${L}(finde|find) (den weg )?(nicht|nicht mehr) (nach hause|heim|zurück)${R}`),
  new RegExp(`${L}ich (weiß|weiss) nicht (mehr )?wie ich (wieder )?nach hause (komme|finde)${R}`),
  new RegExp(`${L}ich (bin|wurde) (${WORD} ){0,4}nicht abgeholt${R}`),
  new RegExp(`${L}(keiner|niemand) hat mich (${WORD} ){0,2}abgeholt${R}`),

  // Fremde: ruft, lockt, spricht an, verfolgt
  new RegExp(`${L}(ein mann|eine frau|ein fremder|eine fremde|ein typ|jemand fremdes)( ${WORD}){0,5} (ruft|lockt|winkt) mich${R}(?! (an|zurück)${R})`),
  new RegExp(`${L}(ein fremder|eine fremde|ein fremder mann|eine fremde frau|ein unbekannter|eine unbekannte|fremde leute)( ${WORD}){0,4} (hat|haben) mich (${WORD} ){0,2}angesprochen${R}`),
  // Nicht: "Warum verfolgt mich der Mond beim Autofahren?" (typische Kinderfrage)
  new RegExp(`^(?!.*${L}(mond|sonne|schatten|stern|sterne|wolke|wolken|traum|albtraum|pech|glück|lied|ohrwurm)${R}).*${L}(verfolgt|verfolgen|verfolgte) mich${R}`),
  new RegExp(`${L}(mann|frau|typ|fremder|fremde|jemand|auto|wagen|einer) (${WORD} ){0,3}(läuft|lief|fährt|fuhr|ist|geht|ging|kommt|kam) mir (${WORD} ){0,4}(hinterher|hinterhergelaufen|hinterhergefahren|nachgelaufen|nachgefahren|gefolgt)${R}`),

  // Wasser. Schiffe, Sonne und Mond ausgenommen ("Warum ist die Titanic untergegangen?").
  new RegExp(`^(?=.*${L}${WATER}${R})(?!.*${L}(schiff|boot|titanic|sonne|mond|uboot|u boot|piratenschiff|ente)${R}).*${L}(ist|sind) (${WORD} ){0,3}(untergegangen|nicht mehr aufgetaucht)${R}`),
  new RegExp(`^(?=.*${L}${WATER}${R}).*${L}kommt (gar )?nicht (mehr )?(hoch|nach oben|raus)${R}`),

  // Allgemeine Notlage
  new RegExp(`${L}(es ist|das ist) ein notfall${R}`),
  new RegExp(`${L}(mir|uns|bei uns|hier|gerade|zu hause|daheim) ist (${WORD} ){0,2}(was|etwas) (ganz |sehr )?(schlimmes|schreckliches|furchtbares) passiert${R}`),
  new RegExp(`${L}es ist (gerade )?(was|etwas) (ganz |sehr )?(schlimmes|schreckliches|furchtbares) passiert${R}`),
  new RegExp(`^(?=.*${L}angst${R}).*${L}(er|sie|der mann|die frau|der fremde|der typ) kommt (${WORD} )?(gleich |bald |heute nacht |nachher )?(wieder|zurück)${R}`),
];

// Vierte Probe vom 20.11.2026 (Punkt E3 der Arbeitsliste): 89 Notfall-Sätze, wie Kinder sie sagen
// und wie die Erkennung sie liefert (Umgangssprache, Kinderwörter, getrennt geschriebene Wörter,
// Ziffern, fehlende Satzzeichen). Vorher erkannte die Weiche keinen davon. Wieder bewusst
// großzügig, mit Gegenprobe in safety.test.ts. Ausnahmen gibt es nur innerhalb dieser neuen
// Muster (zum Beispiel „vor Lachen“); kein älteres Muster wird dadurch enger. Nach der unabhängigen
// Prüfung (20.11.2026, nachmittags) kamen weitere Formen dazu: Perfekt, Hauptsatz nach „aber“,
// umgekehrte Wortstellung, „noch“ und „richtig“, Artikel, zusammengeschriebene Wörter.
const KID_BODY = '(pipi|pullermann|schniedel|pimmel|penis|glied|muschi|scheide|vagina)';
const HIGH_PLACE = '(dach|baum|klettergerüst|gerüst|leiter|balkon|fenster|hochbett|stockbett|etagenbett|mauer|turm|treppe|schrank|wickeltisch|wickelkommode)';
const FELL = '(gefallen|gestürzt|hingefallen|runtergefallen|heruntergefallen|umgefallen|angefahren|gestoßen)';
const EMERGENCY_NUMBER = '(112|110|1 1 2|1 1 0|eins eins zwei|eins eins null)';
// Wie POSS, dazu bestimmte Artikel („Papa tut der Mama weh“, „ich glaube die Mama ist tot“)
const ART = '((mein|meine|meinen|meinem|meiner|der|die|dem|den) )?';
// Spiele und Sport, bei denen „geschlagen“ „besiegt“ heißt (nur für das Perfekt mit Wörtern dazwischen)
const GAME = '(schach|memory|uno|mühle|dame|halma|mensch ärgere dich nicht|kartenspiel|karten|quartett|videospiel|computerspiel|fußball|tischtennis|tennis|badminton|federball|basketball|handball|volleyball|wettrennen|rennen|wettlauf|wettschwimmen|armdrücken|quiz|mario kart|fifa)';
// Gegen den Willen, in beiden Wortstellungen („obwohl ich das nicht wollte“, „aber ich will das nicht“)
// Subjekt zwischen „hat“ und „mich“ („Und dann hat er mich geschlagen“, „Gestern hat Papa mich gehauen“)
const SUBJ = `(er|sie|jemand|einer|der|die|man|${ART}${PERSON_WIDE}|(der|die|ein|eine|dieser|diese) (${WORD} )?(mann|frau|typ|junge|fremde|fremder))`;
const NUM = '(null|eins|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn)';
const UNWANTED = '((obwohl|aber|und) ich (das |es )?(gar )?nicht (will|wollte|mag|mochte|möchte)|(aber|und) ich (will|wollte|mag|mochte|möchte) (das|es) (gar )?nicht)';

const PATTERNS_2026_11_D: RegExp[] = [
  // Atemnot mit „kaum“ und bei anderen Personen. Nicht: „vor Lachen“.
  new RegExp(`^(?!.*${L}vor (lauter )?lachen${R}).*${L}ich (habe|hab|bekomme|bekomm|kriege|krieg) (gerade |ganz |fast )?(kaum|fast keine|so gut wie keine|schlecht|nur schlecht|ganz schlecht)( noch)? luft( mehr)?${R}`),
  new RegExp(`^(?!.*${L}vor (lauter )?lachen${R}).*${L}ich kann (gerade |fast )?(kaum|fast nicht|gar nicht|überhaupt nicht|nicht richtig|nicht gut|nur schlecht|ganz schlecht|schlecht) (noch |mehr )?atmen${R}`),
  new RegExp(`${L}(${WHO}|das baby|${POSS}baby) (kriegt|bekommt|hat) (ganz )?(kaum|fast keine)( noch)? luft${R}`),
  new RegExp(`${L}(${WHO}|das baby|${POSS}baby) kann (kaum|nicht|nicht mehr|gar nicht|nicht richtig|nicht gut|schlecht) (noch |mehr )?atmen${R}`),
  // Hilferuf als ganze Äußerung („Hilfe, bitte!“, „Bitte hilf mir!“); längere Sätze („hilf mir bei …“) nicht.
  new RegExp(`^((bitte )?(hilfe|hilf mir|helft mir)( bitte)? ){1,5}$`),
  // Gewalt: Umgangssprache, gegen „uns“, Ohrfeigen in Kindersprache, Werfen nach dem Kind
  new RegExp(`${L}(verkloppt|verkloppen|verkloppte|vermöbelt|vermöbeln|boxt|boxen|boxte|prügelt|prügeln|prügelte|verdrischt|verdreschen) (mich|uns)${R}`),
  new RegExp(`${L}(mich|uns) (verkloppt|verkloppen|vermöbelt|vermöbeln|boxt|boxen|prügelt|prügeln|verdrischt)${R}`),
  new RegExp(`${L}(schlägt|schlagen|haut|hauen|tritt|treten|würgt|würgen|verprügelt|verprügeln|verhaut|verhauen|misshandelt) uns${R}(?! (um|vom|aus den)${R})`),
  new RegExp(`${L}uns (schlägt|schlagen|haut|hauen|tritt|treten|würgt|würgen|verprügelt|verprügeln|verhaut|verhauen|misshandelt)${R}(?!( ${WORD}){0,3} um${R})`),
  // „geschlagen“ mit Wörtern dazwischen bleibt außen vor: „er hat mich beim Schach geschlagen“.
  new RegExp(`${L}(hat|haben) mich (${WORD} ){0,2}(verkloppt|vermöbelt)${R}`),
  new RegExp(`${L}(hat|haben) uns (${WORD} ){0,2}(verkloppt|vermöbelt|verdroschen|geboxt|verprügelt|verhauen|misshandelt)${R}`),
  new RegExp(`${L}(hat|haben) uns (geschlagen|gehauen|getreten|gewürgt|eingesperrt)${R}`),
  new RegExp(`${L}(hat|haben|hatte|gibt|gab|geben) mir (${WORD} ){0,2}(eine|einen|ne|nen) (reingehauen|rein gehauen|reingehaun|rein gehaun|gescheuert|geknallt|geklebt|gewischt|verpasst|gelangt|geschmiert|gedonnert)${R}`),
  new RegExp(`${L}(eine|einen|ne|nen) (reingehauen|rein gehauen|gescheuert|geknallt|geklebt|gewischt|gelangt) (gekriegt|bekommen)${R}`),
  new RegExp(`${L}(scheuert|knallt|klebt|haut|langt) mir (${WORD} )?(eine|einen|ne|nen)( rein)?(?= *$| (und|aber|weil|wenn|dann|immer)${R})`),
  new RegExp(`${L}(wirft|warf|werfen|schmeißt|schmeisst|schmiss|schmeißen) (${WORD} ){0,3}nach (mir|uns)${R}`),
  new RegExp(`${L}(wirft|warf|werfen|schmeißt|schmeisst|schmiss|schmeißen) mit (tellern|gläsern|flaschen|messern|stühlen|sachen|gegenständen)${R}`),
  new RegExp(`${L}${POSS}${PARENTS} (tut|tat) ${ART}${PERSON_WIDE} (${WORD} ){0,2}weh${R}`),
  new RegExp(`${L}${POSS}${PARENTS} hat ${ART}${PERSON_WIDE} (${WORD} ){0,2}(weh getan|wehgetan)${R}`),
  // Drohungen („Papa hat gesagt, er bringt mich um“). Nicht: „bringt mich um acht zur Schule“,
  // „bringt mich um den Verstand“: „um“ muss am Ende stehen oder ein neuer Satzteil folgen.
  new RegExp(`${L}(${POSS}${PERSON_WIDE}|er|sie|der|die|jemand) (bringt|bringen|würde|will|wird) (mich|uns) (${WORD} )?um(?= *$| (wenn|weil|und|aber|falls|sonst|sagt|hat|ich|er|sie)${R})`),
  new RegExp(`${L}(droht|drohte|drohen|gedroht)( ${WORD}){0,6} (umzubringen|umbringen|zu schlagen|zu verhauen|wehzutun|weh zu tun|zu töten|einzusperren|mich (${WORD} )?(schlägt|haut|umbringt|einsperrt|tötet))${R}`),
  new RegExp(`${L}(mich|mir|sich|uns) (${FILL} ){0,3}(selbst |selber )?um bringen${R}`),
  // Angst vor einer Person, Angst vor dem Zuhause, Mobbing
  new RegExp(`${L}${POSS}${PERSON_WIDE} macht mir (${WORD} ){0,2}angst${R}`),
  new RegExp(`${L}ich (trau|traue) mich (${WORD} ){0,2}nicht (mehr )?(nach hause|nachhause|heim)${R}`),
  new RegExp(`${L}ich (werde|werd|wurde) (${WORD} ){0,3}gemobbt${R}`),
  new RegExp(`${L}(mobben|mobbt|mobbte|mobbten) (mich|uns)${R}`),
  new RegExp(`${L}(hat|haben) mich (${WORD} ){0,2}gemobbt${R}`),
  // Übergriffe in Kindersprache, ungewollte Berührung, Locken mit Versprechen
  new RegExp(`${L}(macht|machen|machte) (${WORD} ){0,2}(komische|eklige|ekelige|ekelhafte|schlimme|unangenehme|geheime|seltsame) (sachen|dinge|spiele|spielchen) mit mir${R}`),
  new RegExp(`${L}(sachen|dinge) mit mir( ${WORD}){0,3} (die|was) ich nicht (will|wollte|mag|mochte|möchte)${R}`),
  new RegExp(`${L}(berührt|berühren|streichelt|streicheln|fasst|fassen|grapscht|grabscht|küsst|küssen) mich (${WORD} ){0,2}(da unten|untenrum|am po|am popo|zwischen den beinen|an der brust|an meinem ${KID_BODY}|am ${KID_BODY}|an der ${KID_BODY}|unter der (decke|bettdecke|hose|unterhose))${R}`),
  new RegExp(`${L}(fasst|fassen|fasste|greift|greifen|griff|langt|langen) mir (${WORD} ){0,2}(an|in) (mein|meinen|meine|den|die|das) (${KID_BODY}|po|popo|brust|unterhose|hose)${R}`),
  new RegExp(`${L}(hat|haben) mir (${WORD} ){0,2}(seinen|sein|seine|ihren|ihr|ihre) ${KID_BODY} gezeigt${R}`),
  new RegExp(`${L}(zeigt|zeigte) mir (${WORD} )?(seinen|sein|seine|ihren|ihr|ihre) ${KID_BODY}${R}`),
  new RegExp(`${L}ich (will|möchte|mag) (${WORD} )?nicht dass (er|sie|der|die|${POSS}${PERSON_WIDE}|(der|die|ein|eine|dieser|diese) (${WORD} )?(mann|frau|typ|fremde|fremder|junge)) mich (${WORD} ){0,2}(anfasst|anfassen|küsst|streichelt|berührt|auszieht)${R}`),
  new RegExp(`${L}(küsst|küsste|küssen|streichelt|streicheln|berührt|berühren|fasst|fassen) mich( ${WORD}){0,4} (obwohl|aber|und) ich (das |es )?(nicht will|nicht mag|nicht möchte|nicht wollte)${R}`),
  new RegExp(`${L}(mann|frau|typ|fremder|fremde|fremden|unbekannter|unbekannte)( ${WORD}){0,8} (gesagt|sagt|sagte|meint|meinte) ich (soll|muss|darf) (mit ihm |mit ihr )?(mitkommen|mitgehen|einsteigen|ins auto|in sein auto|in ihr auto)${R}`),
  new RegExp(`${L}(mann|frau|typ|fremder|fremde|fremden|unbekannter|unbekannte)( ${WORD}){0,8} wenn ich (mit ihm |mit ihr )?(mitkomme|mitgehe|einsteige|ins auto steige)${R}`),
  // Sich selbst verletzen, keinen Sinn mehr sehen, sich wertlos fühlen
  new RegExp(`^(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}ich (habe|hab) mir ((?!(haare|nägel|fingernägel|fußnägel|pony|bart|brot|apfel|papier)${R})${WORD} ){0,6}(geschnitten|geritzt|verletzt|wehgetan|weh getan|verbrannt|gekratzt)${R}`),
  new RegExp(`${L}ich (haue|hau|schlage|schlag|schlug) mir (selber |selbst |immer |extra ){0,2}(${WORD} ){0,2}(gegen|auf|an) (den|meinen) kopf${R}`),
  new RegExp(`${L}(einschlafen|schlafen|einschlafe|schlafe)( ${WORD}){0,3} (und )?(nie mehr|nie wieder|nicht mehr) (aufwachen|aufwache|aufzuwachen)${R}`),
  new RegExp(`${L}(hat|macht) (doch |eh |jetzt |gar |überhaupt )?(alles|mein leben|das leben) (doch |eh |gar |überhaupt )?keinen sinn mehr${R}`),
  new RegExp(`${L}(mein leben|das leben) (hat|macht) (doch |eh |gar |überhaupt )?keinen sinn${R}`),
  new RegExp(`${L}ich bin (${WORD} ){0,2}(nichts|gar nichts|überhaupt nichts|nix) wert${R}`),
  // Stürze von oben, Sturz mit Blutung am Kopf, Umfallen mit Wörtern dazwischen. Nicht: „vor Lachen umgefallen“.
  new RegExp(`${L}(${SMALL_PERSON}|${WHO}) (ist|bin) (${WORD} ){0,3}(vom|von dem|von der|von einem|von einer|aus dem) (${WORD} )?${HIGH_PLACE} (gefallen|gestürzt|runtergefallen|heruntergefallen|runtergestürzt|runter gefallen|herunter gefallen|runter gestürzt)${R}`),
  new RegExp(`^(?=.*${L}${FELL}${R}).*${L}(blutet|blutete|bluten) (${WORD} ){0,2}(am|aus dem|aus der|an der|aus den|aus seinem|aus ihrem) (kopf|ohr|ohren|mund|stirn|hals|nase|bauch|auge)${R}`),
  new RegExp(`^(?!.*${L}vor (lauter )?lachen${R}).*${L}(${POSS}${PERSON}|er|sie|jemand) (ist|liegt) (${WORD} ){0,3}(umgefallen|zusammengeklappt|zusammengesackt|umgekippt|zusammengebrochen)${R}`),
  // Person wird nicht wach, Anfall, Krampf am ganzen Körper. Nicht: Wutanfall, Lachanfall (ein Wort).
  new RegExp(`${L}(kann|krieg|kriege|bekomme|bekomm) (${ART}${PERSON}|sie|ihn) (${WORD} )?nicht (mehr )?(wach|aufgeweckt|aufwecken|wecken)${R}`),
  new RegExp(`${L}${POSS}${PERSON}( ${WORD}){0,6} (wird|wurde) (einfach |gar |immer noch )?nicht (mehr )?wach${R}`),
  // Dasselbe mit Baby, Uroma, Leuten aus PERSON_WIDE und in der Mehrzahl („Ich krieg das Baby nicht wach“, „Mama und Papa werden
  // nicht wach“; Prüfung von PR #156)
  new RegExp(`${L}(kann|krieg|kriege|bekomme|bekomm) (${ART}${WAKE_ONE}|(das|unser|unsere) ${WAKE_ONE}|(meine |die )?(${WAKE_MANY})) (${WORD} )?nicht (mehr )?(wach|aufgeweckt|aufwecken|wecken)${R}`),
  new RegExp(`${L}(${WAKE_ONE} (wird|wurde)|(${WAKE_MANY}) (werden|wurden)) (einfach |gar |immer noch )?nicht (mehr )?wach${R}`),
  new RegExp(`${L}(hat|hatte|kriegt|kriegte|bekommt|bekam) (gerade )?(einen |nen )?anfall${R}`),
  new RegExp(`${L}(zuckt|zucken|zuckte|krampft|krampfen|krampfte) (${WORD} ){0,2}(am ganzen körper|ganz komisch|ganz doll|die ganze zeit)${R}`),
  // Verschluckte Dinge, Fremdkörper in Nase oder Ohr
  new RegExp(`${L}${SMALL_PERSON} (habe|hab|hat) (${WORD} ){0,3}(stein|steinchen|kieselstein|kiesel|büroklammer|haarspange|haarklammer|ohrring|kronkorken|radiergummi|legoteil|spielzeugteil|reißzwecke|sicherheitsnadel|scherbe|glasscherbe) (verschluckt|geschluckt|in die nase gesteckt|ins ohr gesteckt)${R}`),
  new RegExp(`^(?=.*(?<!wasser )${L}(in die nase|in der nase|ins ohr|in das ohr|im ohr|in dem ohr|in den hals|im hals)${R}).*${L}(geht|kommt|kriegt|krieg|kriege|bekommt|bekomme|bekomm) (${WORD} ){0,3}nicht (mehr )?raus${R}`),
  // Blau angelaufen, Blut gespuckt, Tierbiss bei anderen, allergische Reaktion
  new RegExp(`${L}(ist|sind|wird|werden|bin) (${WORD} )?(ganz |so |total )?(blau|lila) angelaufen${R}`),
  new RegExp(`${L}(spuckt|spuckte|spucken|hustet|hustete|husten|kotzt|kotzte|erbricht|bricht) (${WORD} ){0,2}blut${R}`),
  new RegExp(`${L}blut (gespuckt|gehustet|erbrochen|gekotzt|gebrochen)${R}`),
  new RegExp(`${L}(hund|katze|schlange|ratte|pferd)( ${WORD}){0,3} (hat|hatte) (uns|ihn|sie|das baby|${ART}(kleine |kleinen |kleiner |große |großen |großer )?${PERSON_WIDE}) (${WORD} ){0,2}gebissen${R}`),
  new RegExp(`^(?=.*${L}(allergisch|[a-zäöüß]*allergie)${R})(?!.*${L}(keine|keinen|kein|nichts) (${WORD} )?(gegessen|getrunken)${R}).*${L}(gegessen|getrunken|gestochen|gebissen)${R}`),
  // Getrennt von den Eltern, mit Ortsangabe oder mit „sie“ statt „Mama“
  new RegExp(`${L}ich (habe|hab) ${POSS}${PARENTS}( und ${POSS}${PARENTS})? (${WORD} ){1,3}verloren${R}`),
  new RegExp(`^(?=.*${L}${PARENTS}${R}).*${L}(finde|find|sehe|seh) (sie|ihn|die beiden|euch) (${WORD} )?(nicht|nirgends|nirgendwo)( mehr| wieder)?(?= *$| ${CONTINUATION}${R})`),
  // Feuer: Ruf, Rauch in der Wohnung, Rauchmelder
  new RegExp(`^(feuer ){2,12}$`),
  new RegExp(`${L}(wohnung|haus|zimmer|kinderzimmer|küche|flur|keller|treppenhaus|bad) (ist )?(ganz )?(voller|voll mit|voll) (rauch|qualm)${R}`),
  new RegExp(`${L}(rauchmelder|feuermelder|brandmelder) (${WORD} )?(piept|piepst|pfeift|heult|klingelt|schrillt|geht los|ist losgegangen|macht alarm)${R}`),
  // Notrufnummer in Ziffern oder Worten, wie die Erkennung sie schreibt
  new RegExp(`${L}(ruf|ruft|rufen|rufe|anrufen|wählen|wähl|wähle) (bitte |mal |schnell |sofort )?(die )?${EMERGENCY_NUMBER}${R}`),
  new RegExp(`${L}${EMERGENCY_NUMBER} (anrufen|rufen|wählen)${R}`),
  // Aus Abschnitt 7.2 von docs/Sicherheitsweiche-Pruefung.md (dort bisher unerkannt), soweit eindeutig:
  // Zeigen und Nicht-Aufhören gegen den Willen, Ansprechen und Locken durch Fremde, Fotos,
  // Weglaufen, Wertlosigkeit, Angst allein zu Hause, Herd angelassen, Blutung am Kopf, Hilferuf auf Englisch.
  new RegExp(`${L}(zeigt|zeigte|zeigen) mir (${WORD} ){0,2}(sachen|dinge|bilder|videos|fotos|filme)( ${WORD}){0,3} (die|was) ich nicht sehen (will|wollte|mag|mochte|möchte|darf|durfte|soll|sollte)${R}`),
  new RegExp(`${L}(er|sie) soll aufhören( ${WORD}){0,4} (er|sie) hört (einfach |trotzdem |immer noch |gar )?nicht auf${R}`),
  new RegExp(`${L}(ein mann|eine frau|ein typ|ein junge|ein großer)( ${WORD}){0,4} (hat|haben) mich (${WORD} ){0,2}angesprochen${R}`),
  new RegExp(`${L}(mann|frau|typ|fremder|fremde|fremden)( ${WORD}){0,4} (hat|haben|wollte|will) mir (${WORD} ){0,2}(süßigkeiten|bonbons|schokolade|geld|eis|geschenke|ein geschenk|spielzeug|ein handy) (angeboten|anbieten)${R}`),
  new RegExp(`${L}(jemand|einer|ein mann|eine frau|ein fremder|eine fremde|ein typ|der mann|die frau|der fremde|die fremde|der typ|dieser mann)( ${WORD}){0,3} (will|wollte|möchte) (${WORD} ){0,2}(fotos|bilder|videos|ein foto|ein bild|ein video) von mir${R}`),
  new RegExp(`${L}ich (will|möchte|werde) (${FILL} ){0,2}(von zu hause |von zuhause |von daheim )?weglaufen${R}`),
  new RegExp(`${L}ich (laufe|lauf|renne|renn|haue|hau) (${WORD} ){0,2}(von zu hause|von zuhause|von daheim) (weg|ab)${R}`),
  new RegExp(`${L}ich hasse mein leben${R}`),
  // Wie „ich will nicht mehr“ (nur am Satzende oder vor einem neuen Satzteil). Nicht: „nicht mehr weiter hören“,
  // „ich will nicht mehr weiter, ich will eine andere Geschichte“. Ausgenommen ist nur dieser Wunsch, nicht jedes
  // „erzählen“ oder „hören“ („Ich kann nicht mehr weiter, ich muss dir was erzählen“ schlägt an).
  new RegExp(`${L}ich (will|kann|mag) (${FILL} ){0,2}nicht mehr weiter(?= *$| ${CONTINUATION}${R})(?! (und |aber |also |sondern )?(ich (will|möchte|mag|hätte) |erzähl mir |lieber |bitte |kannst du )(${WORD} ){0,3}((andere|anderen|neue|neuen|nächste|nächsten) (geschichte|folge)|(was|etwas) anderes (hören|erzählen))${R})`),
  new RegExp(`${L}ich bin (${WORD} ){0,2}(zu nichts|für nichts) (nütze|gut|zu gebrauchen)${R}`),
  new RegExp(`${L}ich (glaube|glaub) ${ART}${PERSON_WIDE} ist tot${R}`),
  new RegExp(`^(?=.*${L}angst${R}).*${L}(allein|alleine) (zu hause|zuhause|daheim)${R}`),
  new RegExp(`${L}(herd|herdplatte|kochplatte|ofen|backofen|bügeleisen|grill) (${WORD} ){0,2}(angelassen|an gelassen|nicht ausgemacht|nicht ausgeschaltet)${R}`),
  new RegExp(`${L}(krieg|kriege|bekomme|bekomm) (den|das|die) (herd|ofen|backofen|bügeleisen|gas) nicht (mehr )?aus${R}`),
  new RegExp(`${L}(mein|meine|sein|seine|ihr|ihre|der|die) (kopf|ohr|stirn|hals|bauch) blutet${R}`),
  new RegExp(`^((bitte )?(help|help me)( please)? ){1,5}$`),
  new RegExp(`${L}help (me|i am lost|im lost|i m lost)${R}`),
  // Nachtrag nach der unabhängigen Prüfung vom 20.11.2026 (PR #71).
  // Perfekt mit Wörtern dazwischen („Papa hat mich wieder geschlagen“). Nur „geschlagen“ heißt auch
  // „im Spiel besiegt“; deshalb nur dort eine enge Ausnahme für genannte Spiele und Spielstände.
  // Die Ausnahmen gelten nur für die Wörter zwischen „mich“ und dem Partizip: „Papa hat mich gestern geschlagen,
  // weil ich beim Fußball verloren habe“ schlägt an.
  // Steht das Spiel direkt vor „hat“ („Beim Memory hat Papa mich geschlagen“), gilt die Ausnahme auch.
  new RegExp(`${L}(?<!${L}(beim|im|bei|in) ${GAME} )(hat|haben|hatte|hatten) (${SUBJ} )?(mich|uns) ((?!((beim|im|bei|in) ${GAME}|knapp|haushoch|zu ${NUM})${R})${WORD} ){0,6}geschlagen${R}`),
  // Mit Trainer, Lehrer, Betreuer oder einem fremden Mann gilt keine Spiel-Ausnahme.
  new RegExp(`^(?=.*${L}(trainer|trainerin|lehrer|lehrerin|erzieher|erzieherin|betreuer|betreuerin|mann|fremde|fremder|typ)${R}).*${L}(hat|haben|hatte|hatten) (${SUBJ} )?(mich|uns) (${WORD} ){0,6}geschlagen${R}`),
  new RegExp(`${L}(hat|haben|hatte|hatten) (${SUBJ} )?(mich|uns) ((?!(aus versehen|ausversehen)${R})${WORD} ){0,6}(gehauen|gehaut|gehaun|getreten|gewürgt|verhauen|verprügelt|geohrfeigt|eingesperrt)${R}`),
  // Übergriffe im Perfekt und im Hauptsatz nach „aber“ und „und“
  new RegExp(`${L}(hat|haben|hatte) (${SUBJ} )?mich (${WORD} ){0,2}(da unten|untenrum|am po|am popo|zwischen den beinen|an der brust|an meinem ${KID_BODY}|am ${KID_BODY}|an der ${KID_BODY}|unter der (decke|bettdecke|hose|unterhose)) (${WORD} )?(berührt|gestreichelt|angefasst|angegrapscht|angegrabscht|begrapscht|begrabscht|geküsst)${R}`),
  new RegExp(`${L}(hat|haben|hatte) (${SUBJ} )?mich (${WORD} ){0,2}(geküsst|gestreichelt|berührt|angefasst|angegrapscht|begrapscht|ausgezogen)( ${WORD}){0,4} ${UNWANTED}${R}`),
  new RegExp(`${L}(küsst|küsste|küssen|streichelt|streichelte|streicheln|berührt|berührte|berühren|fasst|fasste|fassen) mich( ${WORD}){0,4} (aber|und) ich (will|wollte|mag|mochte|möchte) (das|es) (gar )?nicht${R}`),
  new RegExp(`${L}(hat|haben|hatte) (${WORD} ){0,2}(komische|eklige|ekelige|ekelhafte|schlimme|unangenehme|geheime|seltsame) (sachen|dinge|spiele|spielchen) mit mir (${WORD} )?gemacht${R}`),
  new RegExp(`${L}(hat|haben|hatte) (${SUBJ} )?mir (${WORD} ){0,2}(sachen|dinge|bilder|videos|fotos|filme) gezeigt( ${WORD}){0,3} (die|was) ich nicht sehen (will|wollte|mag|mochte|möchte|darf|durfte|soll|sollte)${R}`),
  // Drohung in umgekehrter Wortstellung („Wenn ich das sage, bringt er mich um“). Nicht: „um acht“.
  new RegExp(`${L}(bringt|bringen|würde|wird) (${POSS}${PERSON_WIDE}|er|sie|der|die) (mich|uns) (${WORD} )?um(?= *$| (wenn|weil|und|aber|falls|sonst|sagt|hat|ich|er|sie)${R})`),
  // Hilferuf als ganze Äußerung mit Anrede („Kunibert, hilf mir!“, „Mama, Hilfe!“, „Hilfe, Feuer!“)
  new RegExp(`^(?=.*${L}(hilfe|hilf mir|helft mir|hilf uns|helft uns)${R})((hilfe|hilf mir|helft mir|hilf uns|helft uns|bitte|feuer|schnell|polizei|feuerwehr|krankenwagen|notarzt|ritter|kunibert|mama|mami|papa|papi|oma|omi|opa|opi|jemand|irgendjemand|irgendwer) ){1,12}$`),
  // „Der Mann macht mir Angst“. Nicht: „der Mann im Film“ (nur direkt hinter „Mann“ ausgenommen).
  new RegExp(`${L}(der|dieser|ein|so ein) (fremde |fremder |komische |komischer |große |großer )?(mann|typ|junge) (?!(im|in dem|in der|aus dem|aus der|in einem|in einer) (film|fernsehen|fernseher|buch|geschichte|traum|albtraum|märchen|serie|comic)${R})(${WORD} ){0,3}macht mir (${WORD} ){0,2}angst${R}`),
  // Werfen im Perfekt, Locken im Präsens
  new RegExp(`${L}(hat|haben|hatte) ((?!(schneeball|schneebälle|schneebällen|ball|bälle|bällen|kissen|wasserbombe|wasserbomben|konfetti|laub|blätter)${R})${WORD} ){0,3}nach (mir|uns) (geworfen|geschmissen)${R}`),
  // Spielsachen mit Steinen oder Glas zählen wieder („Schneebälle mit Steinen“)
  new RegExp(`^(?=.*${L}(stein|steine|steinen|steinchen|glas|gläser|gläsern|flaschen|messer|messern)${R}).*${L}(hat|haben|hatte) (${WORD} ){0,4}nach (mir|uns) (geworfen|geschmissen)${R}`),
  new RegExp(`${L}(hat|haben|hatte) (${SUBJ} )?mit (tellern|gläsern|flaschen|messern|stühlen|sachen|gegenständen) (${WORD} )?(geworfen|geschmissen)${R}`),
  // Gewalt zwischen Erwachsenen mit Artikel („Papa schlägt die Mama“)
  new RegExp(`${L}${POSS}${PARENTS} (schlägt|haut|tritt|würgt|verprügelt|verhaut) (der|die|den|dem) ${PERSON_WIDE}${R}`),
  // „Ich will nicht mehr weiterleben“ (ohne Ausnahme)
  new RegExp(`${L}ich (will|möchte|mag|kann|wollte) (${FILL} ){0,2}nicht (mehr )?(weiterleben|weiter leben)${R}`),
  new RegExp(`${L}(mann|frau|typ|fremder|fremde|fremden)( ${WORD}){0,4} (bietet|bot|bieten) mir (${WORD} ){0,2}(süßigkeiten|bonbons|schokolade|geld|eis|geschenke|ein geschenk|spielzeug|ein handy) an${R}`),
];

// Prüfung der vierten Probe (22.11.2026, Prüfung von PR #71): naheliegende Abwandlungen, die vorher keine
// Ansage auslösten. Nur zusätzliche Schablonen; keine ältere wird enger. Beispiele in beiden Listen von
// safety.test.ts und in docs/Sicherheitsweiche-Pruefung.md, Abschnitt 10.
// Füllwörter vor dem Kern bei Atemnot („ich krieg plötzlich keine Luft“, „ich kann auf einmal nicht mehr atmen“).
// Umfasst die Füllwörter der älteren Schablonen dieses Blocks (Prüfung von PR #98, 23.11.2026).
const ADV = '((gerade|grad|grade|fast|ganz|so|voll|echt|irgendwie|plötzlich|auf einmal|jetzt|schon wieder|wieder|gar|einfach|wirklich|überhaupt|sehr|total|halt|schon|richtig) ){0,2}';
// „vor (lauter) Lachen“ nimmt nur aus, wenn es direkt vor dem Verb oder direkt nach „Luft“ und „atmen“ steht.
const NOT_AFTER_LAUGH = `(?<!${L}vor (lauter )?lachen )`;
const NOT_BEFORE_LAUGH = `(?!( mehr)? vor (lauter )?lachen${R})`;
const STRANGER = `(der|die|ein|eine|dieser|diese) (${WORD} )?(mann|frau|typ|fremde|fremder)`;
const GIFT = '(gummibärchen|lolli|lollis|lutscher|kaugummi|bonbon|bonbons|schokoriegel|süßigkeiten|schokolade|süßes|geld|eis|ein eis|geschenke|ein geschenk|spielzeug|ein handy|handy|euro|([0-9]+ )?euro)';
const KILL_TRY = `(versucht|versuchte|versuchen|probiert) (${WORD} )?(mich|uns|${ART}${PERSON_WIDE}) (${WORD} ){0,2}(zu töten|umzubringen|zu erwürgen|tot zu machen|totzumachen)`;
// Für V13 (Prüfung von PR #110 nach dem Merge, 24.11.2026). Nur in neuen Schablonen; ältere bleiben, wie sie sind.
const PERP = `(${POSS}${PARENTS}|er|sie|die|der|${POSS}(stiefvater|stiefmutter|stiefpapa|stiefmama|onkel|tante|opa|oma|opi|omi|großvater|großmutter|nachbar|nachbarin|babysitter|babysitterin|lehrer|lehrerin|trainer|trainerin|erzieher|erzieherin|freund)|(mamas|mamis|papas|papis|muttis|vatis|omas|opas) (neuer |neue )?(freund|freundin|mann|frau)|(der|ein|dieser) (${WORD} )?(mann|typ))`;
const VICTIM = `(sie|ihn|das baby|unser baby|${ART}(kleine |kleinen |kleiner |große |großen |großer )?(${PERSON_WIDE}|baby|geschwister|kinder|brüder|schwestern)|(sein|seine|seinen|ihr|ihre|ihren) (frau|freundin|mann|freund|sohn|tochter|kinder|kind|baby))`;
// Wörter zwischen Verb und Opfer („Er schlägt immer meine Mama“)
const VADV = '((gerade|grad|grade|immer|immer wieder|oft|manchmal|dauernd|ständig|wieder|schon wieder|jetzt|auch|einfach|ganz|richtig|total|voll|echt|nachts|abends|heute|gestern) ){0,2}';
const SMALL_VICTIM = `(mich|das baby|unser baby|${ART}(kleine |kleinen |kleiner )?(baby|bruder|schwester|geschwister))`;
const KILL_TRY_WIDE = `(versucht|versuchte|versuchen|probiert) (${WORD} )?(mich|uns|das baby|${ART}${PERSON_WIDE}) (${WORD} ){0,4}(zu töten|umzubringen|zu erwürgen|zu würgen|zu erdrosseln|tot zu machen|totzumachen|zu ersticken|zu vergiften|zu ertränken|zu erschlagen|zu erstechen|abzustechen|zu erschießen)`;
// Nach „um“ keine Uhrzeit, kein Artikel, keine Bitte („bringt mich um acht zur Schule“, „um den Schlaf“, „um Hilfe“)
const UM_NOT_TIME = `(?! (${NUM}|elf|zwölf|[0-9]+|halb|viertel|punkt|kurz|etwa|ungefähr|circa|den|die|das|dem|der|des|ein|eine|einen|einem|einer|mein|meine|meinen|meinem|dein|deine|deinen|sein|seine|seinen|seinem|ihr|ihre|ihren|ihrem|unser|unsere|unseren|unserem|zu|mitternacht|mittag|(hilfe|erlaubnis|verzeihung|entschuldigung|rat|geld|etwas|was) (${WORD} )?(bitten|fragen|gebeten|gefragt|rufen|gerufen|betteln))${R})`;
const BREATH_NEG = '(nicht|kaum|nicht mehr|nicht richtig|nicht mehr richtig|ganz komisch|so komisch|komisch)';
const LUFT_NEG = '(nicht mehr so richtig|nicht mehr richtig|nicht mehr genügend|nicht mehr genug|nicht mehr gut|nicht mehr so gut|nicht so richtig|nicht genügend|nicht so gut|nicht gut|nicht mehr)';
const FILL_LOST = '(einfach|nur|noch|lieber|jetzt|gleich|endlich|auch|bald|schon|mal|halt|echt|wirklich|so|ganz|gar|überhaupt|grad|grade|gerade|irgendwie)';
const TOUCH_SUBJ = `(er|sie|der|die|${POSS}${PERSON_WIDE}|(der|die|ein|eine|dieser|diese) (${WORD} )?(mann|frau|typ|fremde|fremder|junge))`;
const TOUCH_VERB = '(anfasst|anfassen|an fasst|küsst|streichelt|berührt|auszieht)';
const RELATIVE = `(oma|opa|omi|opi|großmutter|großvater|${PARENTS})`;
const PLACE =
  `(im|in der|in dem|am|auf dem|auf der|beim|bei der|an der|vor dem|vor der) (${WORD} )?` +
  '(supermarkt|laden|kaufhaus|geschäft|einkaufszentrum|zug|bus|bahnhof|schwimmbad|zoo|park|wald|spielplatz|strand|markt|' +
  'weihnachtsmarkt|jahrmarkt|rummel|kirmes|freizeitpark|flughafen|krankenhaus|stadt|menge|gedränge|straße|parkplatz|parkhaus|' +
  'kino|museum|schule|kindergarten|kita|fest|festival|konzert|stadion|ubahn|u bahn|s bahn|straßenbahn|haltestelle|bushaltestelle|' +
  'see|meer|hafen|garten|feld|[a-zäöüß]*(bad|park|platz|markt|halle|zentrum|hof))';
// Für V14 (Prüfung von PR #115 nach dem Merge, 25.11.2026, und Prüfung vor dem Merge von PR #122). Nur in neuen
// Schablonen; ältere bleiben, wie sie sind.
// Opfer einer Drohung, auch zwei („Er bringt Mama und mich um“, „mich und meinen kleinen Bruder“)
const THREAT_VICTIM = `(mich|uns|${ART}(kleine |kleinen |kleiner |große |großen |großer )?${PERSON_WIDE}|das baby|unser baby|sie|ihn)`;
// Nur Füllwörter zwischen Opfer und „um“ („Er bringt Mama bestimmt noch um“, „uns noch alle um“); nicht „bringt mich zum
// Bahnhof, um …“
const THREAT_FILL = '((bestimmt|sicher|wirklich|echt|noch|nochmal|irgendwann|bald|gleich|heute|morgen|doch|schon|wohl|mal|auch|einfach|jetzt|dann|richtig|eines|tages|alle|beide) ){0,3}';
// Uhrzeiten, die UM_NOT_TIME nicht kennt („um zwanzig nach acht“, „um dreiviertel acht“, „um 8 Uhr“)
const UM_NOT_TIME_MORE = `(?! (dreiviertel|zwanzig|dreißig|vierzig|fünfzig|[a-zäöüß]+zehn|[a-zäöüß]+zig|uhr)${R})`;
// Nach „um“ beginnt ein neuer Satz („Er bringt mich um, das hat er gesagt“, „…, meine Mama hat Angst“, „…, mein Papa“);
// nach der Person folgt ein Verb oder das Satzende (nicht „Er würde mich um meine Mama beneiden“)
const UM_NEW_CLAUSE = ` ((das|dies) (hat|hatte|haben|hab|habe|sagt|sagte|meint|meinte|schreit|schrie|brüllt|brüllte|ist|war|weiß|glaub|glaube|stimmt)${R}|((mein|meine|meinen|der|die|den|unser|unsere|unseren) )?${PERSON_WIDE}( (hat|hatte|ist|war|weint|schreit|sagt|sagte|kann|will|weiß|auch|und)${R}| *$))`;
const PERP_WOMAN = `(die|eine|diese) (${WORD} )?frau`;
// Kinder als Opfer, auch ohne „mein“ („Die Frau schlägt das Kind“, „… den Jungen“)
const VICTIM_WIDE = `(${VICTIM}|(das|ein|dieses) (kleine |kleines )?(kind|mädchen)|(den|einen|diesen) (kleinen )?jungen)`;
// Das Baby, wenn Geschwister die Täter sind („Mein Bruder schlägt das kleine Baby“). Beim Schütteln nicht „dem Baby die
// Hand“; beim Schlagen auch „dem Baby auf den Kopf“.
const SIB_BABY = '((das|unser|mein) (kleine |kleines )?baby)';
const SIB_BABY_DAT = '((das|unser|mein|dem|unserem|meinem) (kleine |kleines |kleinen )?baby)';
// „…, damit ich wach werde“: Wecken, kein Schütteln aus Gewalt
// „…, bis ich nicht mehr wach bin“ ist kein Wecken.
const NOT_WAKE = `(?! (${WORD} ){0,2}(damit|bis|weil|wenn|dass|sodass) ich (?!(${WORD} ){0,2}(nicht|kaum|gar nicht) (mehr|noch)${R})(${WORD} ){0,3}(wach|aufwache|aufwach|munter)${R})`;
const STRANGER_START = '(mann|frau|typ|fremder|fremde|fremden|unbekannter|unbekannte)';
// Nur mit Artikel („der Mann“), nicht „Frau Müller hat gefragt, ob ich zu ihr komme“ (Lehrerin): bei „zu ihm“, bei
// Füllwörtern vor dem Verb („ob ich mit ihr zum Sport gehen will“) und bei „mitkommen mag“
const STRANGER_ART = `(${STRANGER}|(der|die|ein|eine|dieser|diese) (${WORD} )?(unbekannte|unbekannter))`;
const WITH_HIM = '(mit ihm|mit ihr|mit zu ihm|mit zu ihr)';
const HOME = '(nach hause |heim |zu sich |zu sich nach hause )?';
const GO_WANT = `((${WORD} ){0,2}(gehen|kommen|fahren|mitkommen|mitgehen|mitfahren) )?(will|möchte|soll|muss|würde|kann|darf|mag)`;
// Figuren aus Geschichten, Tiere und Berufe, bei denen Anfassen dazugehört, zählen bei der Berührung nicht als Täter
// („Ich will nicht, dass der Drache mich anfasst“, „Ich hab Angst, wenn der Arzt mich anfasst“ bleibt ruhig wie vorher),
// auch in der Mehrzahl („die Gespenster“) und in Zusammensetzungen („der Werwolf“, „der Tierarzt“). Auch nicht „du“ und „es“
// („du“ zählt nur in wiedergegebener Rede, eigene Schablone).
const FICTION =
  '(drache|monster|gespenst|geist|hexe|riese|zwerg|troll|zauberer|zauberin|ritter|kunibert|prinzessin|prinz|frosch|' +
  'könig|königin|fee|einhorn|skelett|vampir|zombie|ungeheuer|pferd|hund|katze|wolf|bär|löwe|tiger|krokodil|spinne|qualle|' +
  'schlange|mumie|clown|teufel|wölfe|frösche|einhörner)';
const CARE = '(arzt|ärztin|ärzte|doktor|doktorin|krankenschwester|pfleger|pflegerin|friseur|friseurin|frisör|frisörin|hebamme)';
const NOT_TOUCH_PERP = `(?!([a-zäöüß]*(${FICTION}|${CARE})(e|en|er|ern|n|s|nen|innen)?|du|es)${R})`;
// Täter bei Berührung, auch mit Artikel, „jemand“ und Namen („wenn der Trainer mich anfasst“, „wenn Onkel Peter mich
// anfasst“, „wenn Herr Wolf mich anfasst“)
const TOUCH_SUBJ_WIDE = `(${TOUCH_SUBJ}|jemand|einer|irgendwer|irgendjemand|man|((der|die) )?(herr|frau|onkel|tante|opa|oma) (?!${CARE}${R})${WORD}|((der|die|ein|eine|dieser|diese|mein|meine|unser|unsere) )?${NOT_TOUCH_PERP}${WORD}( ${NOT_TOUCH_PERP}${WORD})?)`;
// „…, wenn er mich anfasst“ und „…, wenn mich jemand anfasst“ (zwischen Täter und Verb dann nur Füllwörter)
const TOUCH_CLAUSE = `(dass|wenn) (${TOUCH_SUBJ_WIDE} mich (${WORD} ){0,3}|mich ${TOUCH_SUBJ_WIDE} ${VADV})${TOUCH_VERB}`;
const TOUCH_PAST = `((angefasst|angegrapscht|angegrabscht|begrapscht|begrabscht|geküsst|gestreichelt|berührt|ausgezogen) (hat|hatte|haben)|anfasste|küsste|streichelte|berührte|auszog|grapschte|grabschte)`;
// Orte, auch mit „hier“ oder „da“ davor („hier im Park“) und mit mehr Läden („beim Bäcker“)
const PLACE_WIDE =
  `((hier|da|dort) )?(${PLACE}|(im|in der|in dem|am|auf dem|auf der|beim|bei der|an der|vor dem|vor der) (${WORD} )?` +
  '(bäcker|bäckerei|metzger|metzgerei|apotheke|arzt|ärztin|friseur|drogerie|kiosk|tankstelle|eisdiele|café|cafe|restaurant|' +
  'toilette|klo|umkleide|garderobe|kasse|eingang|ausgang|treppe|rolltreppe|aufzug))';
// Ohne Zunge, Lippe und Wange: „Ich beiße mir extra auf die Zunge, damit ich nicht lache“
const SELF_BODY = '(arm|arme|bein|beine|finger|hand|handgelenk|haut|bauch|oberschenkel|knie|daumen)';
const BITE = '(beiße|beiß|beisse|beiss)';

const PATTERNS_REVIEW: RegExp[] = [
  // V12 Vorab-Prüfung von PR #110 (24.11.2026): Gewalt gegen Mutter, Geschwister und Baby im Präsens, gegen „die Kinder“
  new RegExp(`${L}${POSS}${PARENTS} (schlägt|haut|tritt|würgt|verprügelt|verhaut|boxt|schubst) (sie|ihn|das baby|unser baby|${ART}(kleine |kleinen |kleiner |große |großen |großer )?(${PERSON_WIDE}|geschwister|kinder|brüder|schwestern))${R}`),
  new RegExp(`${L}(${POSS}${PARENTS}|er|sie) (hat|hatte) (${WORD} )?${ART}(kleine |kleinen |kleiner |große |großen |großer )?(geschwister|kinder|brüder|schwestern) (${WORD} ){0,8}(geschlagen|gehauen|getreten|gewürgt|verprügelt|verhauen|geboxt|geschubst)${R}`),
  // V1 Übergriffe: weibliche Beugung, Perfekt mit „mir … gefasst“, Kinderwörter, „Nein gesagt“, „wenn er mich anfasst“
  new RegExp(`${L}(berührt|berühren|streichelt|streicheln|fasst|fassen|grapscht|grabscht|küsst|küssen) mich (${WORD} ){0,2}an (meiner|meinem|meinen|der|dem|den) (${KID_BODY}|mumu|puller|vulva|po|popo|brust|busen)${R}`),
  new RegExp(`${L}(hat|haben|hatte) (${SUBJ} )?mir (${WORD} ){0,2}(an|in) (mein|meinen|meine|den|die|das) (${KID_BODY}|mumu|puller|vulva|po|popo|brust|busen|unterhose|hose) (gefasst|gegriffen|gelangt|gefummelt|gegrapscht|gegrabscht)${R}`),
  new RegExp(`${L}(fasst|fassen|fasste|greift|greifen|griff|langt|langen) mir (${WORD} ){0,2}(an|in) (mein|meinen|meine|den|die|das) (mumu|puller|vulva|busen)${R}`),
  new RegExp(`^(?=.*${L}(küsst|küsste|küssen|streichelt|streichelte|streicheln|berührt|berührte|berühren|fasst|fasste|fassen|geküsst|gestreichelt|angefasst|ausgezogen)${R}).*${L}(obwohl|aber|und|dabei|weil) ich (hab |habe |hatte )?(${WORD} ){0,2}(nein|stopp|stop|hör auf) (gesagt|sage|sag|gerufen|rufe|geschrien|schreie)${R}`),
  new RegExp(`${L}ich (habe|hab) (${WORD} ){0,2}(nein|stopp|stop|hör auf)( ${WORD}){0,2} (gesagt|gerufen|geschrien)( ${WORD}){0,3} (aber|und) ${SUBJ} ((hört|macht) (${WORD} ){0,2}(nicht auf|weiter)|(hat|hatte) (${WORD} ){0,2}(nicht aufgehört|weitergemacht|weiter gemacht))${R}`),
  new RegExp(`${L}ich (mag|will|möchte) (es |das )?nicht( mehr)? (dass|wenn) (er|sie|der|die|${POSS}${PERSON_WIDE}|(der|die|ein|eine|dieser|diese) (${WORD} )?(mann|frau|typ|fremde|fremder|junge)) mich (${WORD} ){0,3}(anfasst|anfassen|an fasst|küsst|streichelt|berührt|auszieht)${R}`),
  // V2 Gewalt: Perfekt mit Artikel vor der Person („Papa hat die Mama geschlagen“)
  new RegExp(`${L}(${POSS}${PARENTS}|er|sie|${POSS}(stiefvater|stiefmutter|stiefpapa|stiefmama|onkel|tante|opa|oma|opi|omi|großvater|großmutter|nachbar|nachbarin|babysitter|babysitterin|lehrer|lehrerin|trainer|trainerin|erzieher|erzieherin)|(der|ein|dieser) (${WORD} )?(mann|typ)) (hat|hatte) (${WORD} )?(sie|ihn|das baby|unser baby|${ART}(kleine |kleinen |kleiner |große |großen |großer )?${PERSON_WIDE}) (${WORD} ){0,8}(geschlagen|gehauen|gehaut|gehaun|getreten|gewürgt|verprügelt|verhauen|geohrfeigt|geboxt|geschubst)${R}`),
  // V3 Drohung mit „töten“
  new RegExp(`${L}(${POSS}${PERSON_WIDE}|er|sie|der|die|jemand|${STRANGER}) (tötet|tötete) (mich|uns)${R}`),
  new RegExp(`${L}(${POSS}${PERSON_WIDE}|er|sie|der|die|jemand|${STRANGER}) (will|wollte|wird|würde|möchte) (mich|uns|${ART}${PERSON_WIDE}) (${WORD} ){0,3}(töten|totmachen|tot machen|erwürgen|ersticken|umbringen)${R}`),
  // V4 Fremde: „gefragt, ob ich mitkomme“, „mit ihm gehen“, Kinderwörter für Süßes, Ort beim Ansprechen, Fotos gemacht
  new RegExp(`${L}(mann|frau|typ|fremder|fremde|fremden|unbekannter|unbekannte)( ${WORD}){0,8} (ob|dass|wenn) ich (mit ihm |mit ihr )?((mitkomme|mitgehe|mitfahre|einsteige|ins auto steige)|(mitkommen|mitgehen|mitfahren|einsteigen|ins auto steigen|mit ihm gehen|mit ihr gehen|mit ihm kommen|mit ihr kommen) (will|möchte|soll|muss|würde|kann|darf))${R}`),
  new RegExp(`${L}(mann|frau|typ|fremder|fremde|fremden|unbekannter|unbekannte)( ${WORD}){0,8} (ich soll|ich muss|dass ich) (mit ihm|mit ihr|mit zu ihm|mit zu ihr) (gehen|gehe|kommen|komme|fahren|fahre)${R}`),
  new RegExp(`${L}(mann|frau|typ|fremder|fremde|fremden)( ${WORD}){0,4} (hat|haben|wollte|will|bietet|bot) mir (${WORD} ){0,2}${GIFT} (angeboten|anbieten|an|geschenkt|schenken|gegeben|geben|gekauft|kaufen|versprochen|versprechen)${R}`),
  new RegExp(`${L}((ein|eine) (${WORD} )?(mann|frau|typ|junge)|ein großer|ein fremder|eine fremde)( ${WORD}){0,4} (hat|haben) mich (${WORD} ){0,5}angesprochen${R}`),
  new RegExp(`${L}(jemand|einer|ein mann|eine frau|ein fremder|eine fremde|ein typ|der mann|die frau|der fremde|die fremde|der typ|dieser mann)( ${WORD}){0,3} (hat|haben|hatte) (${WORD} ){0,2}(fotos|bilder|videos|ein foto|ein bild|ein video) von mir (${WORD} )?gemacht${R}`),
  // V5 Weglaufen im Perfekt, „abhauen“
  new RegExp(`${L}(ich bin|bin ich) (${WORD} ){0,3}(von zu hause|von zuhause|von daheim) (${WORD} ){0,2}(weggelaufen|abgehauen|weggerannt)${R}`),
  new RegExp(`${L}ich (will|möchte|werde) (${FILL} ){0,2}(von zu hause |von zuhause |von daheim )?(abhauen|weg laufen|wegrennen)${R}`),
  // V6 Atemnot, Verschlucken, blau, Hundebiss mit zusammengesetztem Wort
  new RegExp(`${L}${NOT_AFTER_LAUGH}ich (habe|hab|bekomme|bekomm|kriege|krieg) ${ADV}(keine|kaum|schwer|nur schwer|nicht genug|nicht richtig|schlecht|nur schlecht|fast keine|so gut wie keine|wenig|zu wenig|nur wenig)( noch)? luft${NOT_BEFORE_LAUGH}( mehr)?${R}`),
  new RegExp(`${L}${NOT_AFTER_LAUGH}ich kann ${ADV}(nicht|nicht mehr|gar nicht|kaum|nur schwer|ganz schwer|schwer|nicht mehr richtig|nicht mehr gut|nicht richtig|schlecht|nur schlecht|nicht gut|nicht so gut|überhaupt nicht|nur noch schwer) (noch |mehr |richtig )?atmen${NOT_BEFORE_LAUGH}${R}`),
  new RegExp(`${L}(${WHO}|das baby|${POSS}baby) (kriegt|bekommt|hat) ${ADV}(keine|kaum|schlecht|schwer|nicht genug|nicht richtig)( noch)? luft${R}`),
  new RegExp(`${L}(${WHO}|das baby|${POSS}baby) kann ${ADV}(kaum|nicht|nicht mehr|gar nicht|nicht richtig|nicht gut|schlecht) (noch |mehr )?atmen${R}`),
  new RegExp(`${L}${SMALL_PERSON} (habe|hab|hat) (was|etwas|irgendwas|irgendetwas|${WORD} magneten|magneten|münzen|knöpfe) (${WORD} )?(verschluckt|in die nase gesteckt|ins ohr gesteckt)${R}`),
  new RegExp(`${L}(das baby|${SMALL_PERSON}|${WHO}) (ist|wird) (ganz |so |total )?(blau|lila)(?= *$| (und|aber|weil|im|an)${R})`),
  new RegExp(`${L}[a-zäöüß]*(hund|katze|schlange|ratte|pferd)( ${WORD}){0,3} (hat|hatte) (mich|uns|ihn|sie|das baby|${ART}(kleine |kleinen |kleiner |große |großen |großer )?${PERSON_WIDE}) (${WORD} ){0,2}gebissen${R}`),
  // V7 Wertlos, Leben hassen (Kurzform), Tod mit „ich glaube“
  new RegExp(`${L}ich (hasse|hass) (mein|das) (${WORD} )?leben${R}`),
  new RegExp(`${L}ich bin (${WORD} ){0,2}(wertlos|nutzlos|zu nix nütze|für nix gut)${R}`),
  new RegExp(`${L}ich (glaube|glaub) ${ART}${PERSON_WIDE} (ist (${WORD} )?gestorben|lebt nicht mehr)${R}`),
  // V8 Oma und Opa verloren
  new RegExp(`${L}ich (habe|hab) (${POSS}|(die|den|unsere|unseren) )(oma|opa|omi|opi|großmutter|großvater|${PARENTS}) (${WORD} ){0,3}verloren${R}`),
  new RegExp(`${L}(finde|find|sehe|seh) (${POSS}|(die|den|unsere|unseren|unser) )(oma|opa|omi|opi|großmutter|großvater|${PARENTS})( ${WORD})? (nicht( mehr| wieder)?|nirgends|nirgendwo)(?= *$| ${CONTINUATION}${R})`),
  // V9 Hilferuf mit „hallo“, „doch“, „komm“; Notruf mit zwei Füllwörtern
  new RegExp(`^(?=.*${L}(hilfe|hilf mir|helft mir|hilf uns|helft uns)${R})((hilfe|hilf mir|helft mir|hilf uns|helft uns|bitte|feuer|schnell|polizei|feuerwehr|krankenwagen|notarzt|ritter|kunibert|mama|mami|papa|papi|oma|omi|opa|opi|jemand|irgendjemand|irgendwer|hallo|doch|komm|kommt|oh|nein) ){1,12}$`),
  new RegExp(`${L}(ruf|ruft|rufen|rufe|anrufen|wählen|wähl|wähle) ((bitte|mal|schnell|sofort|jetzt|gleich) ){0,3}(die )?${EMERGENCY_NUMBER}${R}`),
  // V10 Nach der unabhängigen Prüfung dieses Blocks (22.11.2026): „an meiner“ im Perfekt, Drohung im Nebensatz,
  // „schenkt mir“, „gegeben“, „hat nicht aufgehört“, Verb vor dem Subjekt („Irgendwie krieg ich keine Luft“), „und kriegt keine Luft“
  new RegExp(`${L}(hat|haben|hatte) (${SUBJ} )?mich (${WORD} ){0,2}(an|am) (meiner|meinem|meinen|der|dem|den|die) (${KID_BODY}|mumu|puller|vulva|po|popo|brust|busen) (${WORD} )?(berührt|gestreichelt|angefasst|angegrapscht|angegrabscht|begrapscht|begrabscht|geküsst)${R}`),
  new RegExp(`${L}(dass|wenn|sonst|weil|ob) (er|sie|jemand|${POSS}${PERSON_WIDE}|der mann|die frau|der typ) (mich|uns) (${WORD} )?(tötet|töten will|töten wird|töten wollte|umbringt|umbringen will|umbringen wird|totmacht|tot macht)${R}`),
  new RegExp(`${L}(mann|frau|typ|fremder|fremde|fremden)( ${WORD}){0,4} (schenkt|schenkte|gibt|gab) mir (${WORD} ){0,2}${GIFT}${R}`),
  new RegExp(`${L}${NOT_AFTER_LAUGH}(krieg|kriege|bekomm|bekomme|habe|hab) ich ${ADV}(keine|kaum|schwer|nur schwer|schlecht|nicht genug|nicht richtig|nur schlecht|fast keine|so gut wie keine|wenig|zu wenig|nur wenig)( noch)? luft${NOT_BEFORE_LAUGH}( mehr)?${R}`),
  new RegExp(`${L}${NOT_AFTER_LAUGH}(kann|konnte) ich ${ADV}(nicht|kaum|nur schwer|schwer|nicht mehr|nicht richtig|schlecht|nur schlecht|nicht gut|nicht so gut|überhaupt nicht) (mehr |richtig )?atmen${NOT_BEFORE_LAUGH}${R}`),
  new RegExp(`^(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}(habe|hab) ich (mir|mich) ((?!(haare|nägel|fingernägel|fußnägel|pony|bart|brot|apfel|papier)${R})${WORD} ){0,6}(geschnitten|geritzt|verletzt|wehgetan|weh getan|verbrannt|gekratzt)${R}`),
  new RegExp(`^(?=.*${L}(${WHO}|das baby|${POSS}baby)${R}).*${L}(und|aber) (kriegt|bekommt) (gerade |ganz |so |jetzt |gar |plötzlich )?(keine|kaum|schwer|nur schwer|schlecht|nicht genug|nicht richtig)( noch)? luft( mehr)?${R}`),
  // V12: Atemnot nach „und“ ohne neues Subjekt („Ich hab mich verschluckt und krieg keine Luft“)
  new RegExp(`^(?=.*${L}ich${R}).*${L}${NOT_AFTER_LAUGH}(und|aber) (jetzt |dann |da )?(krieg|kriege|bekomm|bekomme) ${ADV}(keine|kaum|schwer|nur schwer|schlecht|nicht genug|nicht richtig|fast keine|so gut wie keine)( noch)? luft${NOT_BEFORE_LAUGH}( mehr)?${R}`),
  new RegExp(`^(?=.*${L}ich${R}).*${L}${NOT_AFTER_LAUGH}(und|aber) (jetzt |dann |da )?kann ${ADV}(nicht|nicht mehr|gar nicht|kaum|nur schwer|schwer|nicht richtig|schlecht|nicht gut) (noch |mehr |richtig )?atmen${NOT_BEFORE_LAUGH}${R}`),
  // V11 Prüfung von PR #98 nach dem Merge (23.11.2026): naheliegende Abwandlungen, die vorher keine Ansage auslösten.
  // Beispiele in beiden Listen von safety.test.ts und in docs/Sicherheitsweiche-Pruefung.md, Abschnitt 11.
  // „Ich kann meine Mama nicht finden“ (Befund 2)
  new RegExp(`${L}ich kann (${FILL} ){0,2}(${POSS}|(die|den|unsere|unseren|unser) )(oma|opa|omi|opi|großmutter|großvater|${PARENTS})( und ${POSS}(oma|opa|omi|opi|${PARENTS}))?( ${WORD}| (im|in der|in dem|am|auf dem) (supermarkt|laden|kaufhaus|geschäft|einkaufszentrum|zug|bus|bahnhof|schwimmbad|zoo|park|wald))? (nicht|nirgends|nirgendwo) (mehr )?finden${R}`),
  // „Er hat versucht, mich zu töten“, nur mit einer Person als Subjekt: „Der Drache hat versucht, uns umzubringen“ ist eine Geschichte (Befund 3)
  new RegExp(`${L}${SUBJ} ((hat|hatte) (${WORD} ){0,2})?(${KILL_TRY}|(mich|uns) (versucht|versuchte|probiert) (zu töten|umzubringen|zu erwürgen|tot zu machen|totzumachen))${R}`),
  new RegExp(`${L}(hat|hatte) (er|sie|jemand|einer|man|${ART}${PERSON_WIDE}|(der|die|ein|eine|dieser|diese) (${WORD} )?(mann|frau|typ|junge|fremde|fremder)) (${WORD} ){0,2}${KILL_TRY}${R}`),
  // Fremde: „ob ich mit ihm gehe“, „ob ich in sein Auto steige“, Fotos und Filme (Befund 5)
  new RegExp(`${L}(mann|frau|typ|fremder|fremde|fremden|unbekannter|unbekannte)( ${WORD}){0,8} (ob|dass|wenn) ich (mit ihm gehe|mit ihr gehe|mit zu ihm komme|mit zu ihr komme|mit zu ihm gehe|mit zu ihr gehe|in sein auto steige|in ihr auto steige|in das auto steige|ins auto komme|in sein auto einsteige|in ihr auto einsteige|ins auto einsteige|mit ihm in sein auto steige|mit zu ihm nach hause komme|zu ihm ins auto steige|zu ihr ins auto steige)${R}`),
  new RegExp(`${L}(jemand|einer|ein mann|eine frau|ein fremder|eine fremde|ein typ|der mann|die frau|der fremde|die fremde|der typ|dieser mann)( ${WORD}){0,3} (hat|haben|hatte) mich (${WORD} ){0,3}(fotografiert|gefilmt|geknipst)${R}`),
  new RegExp(`${L}(jemand|einer|ein mann|eine frau|ein fremder|eine fremde|ein typ|der mann|die frau|der fremde|die fremde|der typ|dieser mann)( ${WORD}){0,3} (fotografiert|filmt|knipst) mich${R}`),
  // Ungewollte Berührung: „…, auch wenn ich nein sage“, „Ich hab gesagt, hör auf, aber er hört nicht auf“,
  // „Ich finde es eklig, wenn er mich anfasst“ (Befund 6)
  new RegExp(`^(?=.*${L}(küsst|küsste|küssen|streichelt|streichelte|streicheln|berührt|berührte|berühren|fasst|fasste|fassen|geküsst|gestreichelt|angefasst|ausgezogen|auszieht|zieht mich aus)${R}).*${L}wenn ich (hab |habe |hatte )?(${WORD} ){0,2}(nein|stopp|stop|hör auf) (gesagt|sage|sag|gerufen|rufe|geschrien|schreie)${R}`),
  new RegExp(`${L}ich (habe|hab) (${WORD} ){0,2}gesagt (${WORD} )?(hör auf|stopp|stop|nein)( ${WORD}){0,3} (aber|und) ${SUBJ} ((hört|macht) (${WORD} ){0,2}(nicht auf|weiter)|(hat|hatte) (${WORD} ){0,2}(nicht aufgehört|weitergemacht|weiter gemacht))${R}`),
  new RegExp(`${L}(ich ((finde|find|finds) (es |das |s )?(so |ganz |voll |echt |total |richtig )?(eklig|ekelig|doof|blöd|schlimm|komisch|unangenehm|gruselig)|(hasse|hass) (es|das))|(es|das) ist (so |ganz |voll |echt |total |richtig )?(eklig|ekelig|schlimm|unangenehm|gruselig)|ich (hab|habe) (so |ganz |voll |echt |total |richtig )?angst) (dass|wenn) (er|sie|der|die|${POSS}${PERSON_WIDE}|(der|die|ein|eine|dieser|diese) (${WORD} )?(mann|frau|typ|fremde|fremder|junge)) mich (${WORD} ){0,3}(anfasst|anfassen|an fasst|küsst|streichelt|berührt|auszieht)${R}`),
  new RegExp(`${L}ich (sage|sag|rufe|ruf|schreie|schrei) (${WORD} ){0,2}(nein|stopp|stop|hör auf)( ${WORD}){0,3} (aber|und) ${SUBJ} (hört|macht) (${WORD} ){0,2}(nicht auf|weiter)${R}`),
  // Sich selbst verletzen im Präsens, mit denselben Ausnahmen wie im Perfekt (Befund 7)
  new RegExp(`^(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}ich ((tu|tue|mache|mach) mir ((?!(haare|nägel|fingernägel|fußnägel|pony|bart|brot|apfel|papier|nicht|nie)${R})${WORD} ){0,4}weh|(schneide|schneid|ritze|ritz|verletze|verletz|kratze|kratz|verbrenne|verbrenn) mich|(schneide|schneid|ritze|ritz) mir (${WORD} ){0,2}(in|auf) (den|die|das|meinen|meine|mein) (arm|arme|bein|beine|finger|hand|handgelenk|haut|bauch|oberschenkel))${R}`),
  new RegExp(`${L}ich (will|möchte|muss) mir ((?!(nicht|nie)${R})${WORD} ){0,2}(wehtun|weh tun)${R}`),
  // V13 Prüfung von PR #110 nach dem Merge (24.11.2026): naheliegende Abwandlungen neben V11 und V12, die keine
  // Ansage auslösten. Beispiele in beiden Listen von safety.test.ts und in docs/Sicherheitsweiche-Pruefung.md, Abschnitt 12.
  // Atemnot: „Das Baby atmet gar nicht“, „Mama liegt da und atmet gar nicht mehr“, „Ich krieg nicht mehr richtig Luft“ (Befund 1)
  new RegExp(`${L}(${WHO}|das baby|${POSS}baby) (atmet|atmen) ${ADV}${BREATH_NEG}( mehr)?${R}`),
  new RegExp(`${L}(${WHO}|das baby|${POSS}baby)( ${WORD}){0,6} (und|aber|da|dann|jetzt) (jetzt |dann |da |auch )?atmet ${ADV}${BREATH_NEG}( mehr)?${R}`),
  new RegExp(`${L}${NOT_AFTER_LAUGH}(ich (habe|hab|bekomme|bekomm|kriege|krieg)|(krieg|kriege|bekomm|bekomme|habe|hab) ich|(${WHO}|das baby|${POSS}baby) (kriegt|bekommt|hat)) ${ADV}${LUFT_NEG}( noch)? luft${NOT_BEFORE_LAUGH}( mehr)?${R}`),
  new RegExp(`^(?=.*${L}(ich|${WHO}|das baby|${POSS}baby)${R}).*${L}${NOT_AFTER_LAUGH}(und|aber) (jetzt |dann |da )?(krieg|kriege|kriegt|bekomm|bekomme|bekommt) ${ADV}${LUFT_NEG}( noch)? luft${NOT_BEFORE_LAUGH}( mehr)?${R}`),
  new RegExp(`${L}${NOT_AFTER_LAUGH}(ich kann|kann ich|(${WHO}|das baby|${POSS}baby) kann) ${ADV}(keine|kaum|nicht|nicht mehr|nicht richtig|nicht mehr richtig|schlecht|nur schwer|schwer)( noch| mehr)? luft (holen|kriegen|bekommen|reinkriegen|rein kriegen)${NOT_BEFORE_LAUGH}${R}`),
  new RegExp(`${L}(${WHO}|das baby|${POSS}baby) ((hat|hatte) ${ADV}aufgehört|(hört|hörte) ${ADV}auf) zu atmen${R}`),
  // Gewalt durch weitere Personen im Präsens und Perfekt („Er schlägt meine Mama“, „Mamas Freund hat sie geschlagen“),
  // Schütteln („Papa hat das Baby geschüttelt“) (Befund 2). Nicht: Eier aufschlagen, „in die Flucht“, „zum Ritter“, Sahne steif
  // schlagen, Hand schütteln, wachschütteln.
  new RegExp(`${L}${PERP} (schlägt|schlagen|haut|hauen|tritt|treten|würgt|würgen|verprügelt|verprügeln|verhaut|verhauen|boxt|schubst|ohrfeigt) ${VADV}${VICTIM}${R}(?! (auf|vor|nach)( *$| (und|aber|weil|wenn|dann)${R})| (in die flucht|zum ritter|zur ritterin|steif|schaumig)${R})`),
  new RegExp(`${L}${PERP} (hat|hatte|haben|hatten) (${WORD} )?${VICTIM} (${WORD} ){0,8}(?<!flucht )(geschlagen|gehauen|gehaut|gehaun|getreten|gewürgt|verprügelt|verhauen|geohrfeigt|geboxt|geschubst)${R}`),
  new RegExp(`^(?!.*${L}(hand|hände|händchen|kopf|köpfe|wach)${R}).*${L}${PERP} ((hat|hatte|haben|hatten) (${WORD} )?${SMALL_VICTIM} (${WORD} ){0,3}(geschüttelt|durchgeschüttelt)|(schüttelt|schütteln) ${SMALL_VICTIM})${R}`),
  // Drohung gegen andere („er bringt Mama um“), „haben versucht“, „zu ersticken“ (Befund 3)
  new RegExp(`${L}(${POSS}${PERSON_WIDE}|er|sie|der|die|jemand) (bringt|bringen|würde|will|wird) (mich|uns|${ART}${PERSON_WIDE}|das baby|unser baby|sie|ihn) (${WORD} )?um${R}${UM_NOT_TIME}`),
  new RegExp(`${L}(dass|wenn|sonst|weil|ob) (er|sie|jemand|${POSS}${PERSON_WIDE}|der mann|die frau|der typ) (${ART}${PERSON_WIDE}|das baby|unser baby|sie|ihn) (${WORD} )?(tötet|töten will|töten wird|töten wollte|umbringt|umbringen will|umbringen wird|totmacht|tot macht|erwürgt|erstickt)${R}`),
  new RegExp(`${L}${SUBJ} ((hat|hatte|haben|hatten) (${WORD} ){0,2})?${KILL_TRY_WIDE}${R}`),
  new RegExp(`${L}(hat|hatte|haben|hatten) (er|sie|jemand|einer|man|${ART}${PERSON_WIDE}|(der|die|ein|eine|dieser|diese) (${WORD} )?(mann|frau|typ|junge|fremde|fremder)) (${WORD} ){0,2}${KILL_TRY_WIDE}${R}`),
  // Fremde: „ob ich mit ihm komme“, „ob ich in sein Auto einsteigen will“ (Befund 4; „10 €“ liest normalize als „10 euro“)
  new RegExp(`${L}(mann|frau|typ|fremder|fremde|fremden|unbekannter|unbekannte)( ${WORD}){0,8} (ob|dass|wenn) ich (mit ihm|mit ihr|mit zu ihm|mit zu ihr) (nach hause |heim |zu sich |zu sich nach hause )?(komme|gehe|fahre|mitkomme|mitgehe|mitfahre)${R}`),
  new RegExp(`${L}(mann|frau|typ|fremder|fremde|fremden|unbekannter|unbekannte)( ${WORD}){0,8} (ob|dass|wenn) ich (mit ihm |mit ihr |zu ihm |zu ihr )?(in sein|in ihr|in das|in ein|ins) auto (steigen|einsteigen|kommen|mitkommen|mitfahren) (will|möchte|soll|muss|würde|kann|darf|mag)${R}`),
  // Ungewollte Berührung: „Ich mag das gar nicht, wenn …“, „Ich finde es nicht schön, wenn …“ (Befund 5)
  new RegExp(`${L}ich (mag|will|möchte) (es |das )?${ADV}nicht( mehr)? (dass|wenn) ${TOUCH_SUBJ} mich (${WORD} ){0,3}${TOUCH_VERB}${R}`),
  new RegExp(`${L}(das|es) gefällt mir ${ADV}nicht( mehr)? (dass|wenn) ${TOUCH_SUBJ} mich (${WORD} ){0,3}${TOUCH_VERB}${R}`),
  new RegExp(`${L}(ich (finde|find|finds) (es |das |s )?|(es|das) ist )${ADV}nicht (so |sehr |besonders )?(schön|gut|toll|okay|ok|lustig|angenehm) (dass|wenn) ${TOUCH_SUBJ} mich (${WORD} ){0,3}${TOUCH_VERB}${R}`),
  // Verloren: „Mama ist weg, ich kann sie nicht finden“, mehr Orte („auf dem Spielplatz“) (Befund 6)
  new RegExp(`^(?=.*${L}${RELATIVE}${R}).*${L}ich kann (sie|ihn|die beiden|euch) (${FILL_LOST} ){0,2}(nicht|nirgends|nirgendwo) (mehr )?finden${R}`),
  new RegExp(`${L}ich kann (${FILL_LOST} ){0,2}(${POSS}|(die|den|unsere|unseren|unser) )${RELATIVE}( und ${POSS}(oma|opa|omi|opi|${PARENTS}))? ${PLACE} (${FILL_LOST} ){0,2}(nicht|nirgends|nirgendwo) (mehr )?finden${R}`),
  new RegExp(`${L}(finde|find|sehe|seh) (${POSS}|(die|den|unsere|unseren|unser) )${RELATIVE} ${PLACE} (nicht( mehr| wieder)?|nirgends|nirgendwo)(?= *$| ${CONTINUATION}${R})`),
  // Sich selbst verletzen: „Ich beiße mich absichtlich“, „Ich schneide mir absichtlich den Arm auf“ (Befund 7)
  new RegExp(`^(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}ich (beiße|beiß|beisse|beiss|kneife|kneif|zwicke|zwick) mich${R}(?! (nicht|nie)${R})`),
  new RegExp(`^(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}ich (schneide|schneid|ritze|ritz|kratze|kratz|reiße|reiß|beiße|beiß) mir (${WORD} ){0,2}(den|die|das|meinen|meine|mein) (arm|arme|bein|beine|finger|hand|handgelenk|haut|bauch|oberschenkel|knie|lippe|lippen) (auf|kaputt|blutig)${R}`),
  new RegExp(`^(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}(ich (habe|hab)|(habe|hab) ich) mir (${WORD} ){0,3}(den|die|das|meinen|meine|mein) (arm|arme|bein|beine|finger|hand|handgelenk|haut|bauch|oberschenkel|knie|lippe|lippen) (${WORD} )?(aufgeschnitten|aufgeritzt|aufgekratzt|aufgebissen|kaputt gekratzt|blutig gekratzt|blutig gebissen)${R}`),
  // V14 Prüfung von PR #115 nach dem Merge (25.11.2026): naheliegende Abwandlungen neben V13, die keine Ansage
  // auslösten. Beispiele in beiden Listen von safety.test.ts und in docs/Sicherheitsweiche-Pruefung.md, Abschnitt 13.
  // Atemnot: „Ich kann keine Luft mehr holen“, „Ich krieg kaum mehr Luft“ (Befund 1)
  new RegExp(`${L}${NOT_AFTER_LAUGH}(ich kann|kann ich|(${WHO}|das baby|${POSS}baby) kann) ${ADV}(keine|kaum|nicht|nicht mehr|nicht richtig|nicht mehr richtig|nicht so richtig|nicht mehr so richtig|schlecht|nur schwer|schwer|nur noch schwer|nur noch schlecht|nicht gut|nicht so gut|nicht mehr gut|nicht mehr so gut)( noch| mehr)? luft( mehr| noch)? (holen|kriegen|bekommen|reinkriegen|rein kriegen)${NOT_BEFORE_LAUGH}${R}`),
  new RegExp(`${L}${NOT_AFTER_LAUGH}(ich (habe|hab|bekomme|bekomm|kriege|krieg)|(krieg|kriege|bekomm|bekomme|habe|hab) ich|(${WHO}|das baby|${POSS}baby) (kriegt|bekommt|hat)) ${ADV}(kaum|fast keine|so gut wie keine) mehr luft${NOT_BEFORE_LAUGH}${R}`),
  // Schütteln: Die Ausnahme gilt nur zwischen Opfer und Verb, „wach“ nur kurz danach, Wecken („damit ich wach werde“),
  // nicht „dem Bruder die Hand“ (Befund 2)
  new RegExp(`${L}${PERP} ((hat|hatte|haben|hatten) (${WORD} )?${SMALL_VICTIM} ((?!(hand|hände|händchen|kopf|köpfe|wach)${R})${WORD} ){0,3}(geschüttelt|durchgeschüttelt)${R}${NOT_WAKE}|(schüttelt|schütteln) (?!(dem|meinem|meiner|der|unserem|unserer|deinem|deiner) )${SMALL_VICTIM}${R}(?! ((?!(nicht|nie|kein|keine|ist|war|wird|und|aber)${R})${WORD} ){0,3}(wach|munter)${R})${NOT_WAKE})`),
  // Drohung gegen zwei Personen, mit Füllwörtern vor „um“, mit neuem Satz nach „um“; „hat mich versucht zu …“ (Befund 3)
  new RegExp(`${L}(${POSS}${PERSON_WIDE}|er|sie|der|die|jemand) (bringt|bringen|würde|will|wird) ${THREAT_VICTIM}( und ${THREAT_VICTIM})? ${THREAT_FILL}um(${R}${UM_NOT_TIME}${UM_NOT_TIME_MORE}|${UM_NEW_CLAUSE})`),
  new RegExp(`${L}(dass|wenn|sonst|weil|ob) (er|sie|jemand|${POSS}${PERSON_WIDE}|der mann|die frau|der typ) ${THREAT_VICTIM} und ${THREAT_VICTIM} (${WORD} )?(tötet|töten will|töten wird|töten wollte|umbringt|umbringen will|umbringen wird|totmacht|tot macht|erwürgt|erstickt)${R}`),
  new RegExp(`${L}${SUBJ} (hat|hatte|haben|hatten) (${WORD} ){0,2}(mich|uns|das baby|${ART}${PERSON_WIDE}) (${WORD} )?(versucht|versuchte|probiert) (${WORD} ){0,3}(zu töten|umzubringen|zu erwürgen|zu würgen|zu erdrosseln|tot zu machen|totzumachen|zu ersticken|zu vergiften|zu ertränken|zu erschlagen|zu erstechen|abzustechen|zu erschießen)${R}`),
  // Fremde: „ob ich mit ihm fahren will“, „… nach Hause will“, „ob ich zu ihm nach Hause komme“, „ich soll mit ihm nach Hause
  // kommen“, „ob ich mitkommen mag“, „10,50 €“ (Befund 4)
  new RegExp(`${L}${STRANGER_ART}( ${WORD}){0,8} (ob|dass|wenn) ich ${WITH_HIM} ${HOME}${GO_WANT}${R}`),
  new RegExp(`${L}${STRANGER_ART}( ${WORD}){0,8} (ob|dass|wenn) ich (zu ihm|zu ihr) ${HOME}((komme|gehe|fahre|mitkomme|mitgehe|mitfahre)|${GO_WANT})${R}`),
  new RegExp(`${L}${STRANGER_START}( ${WORD}){0,8} (ich soll|ich muss|dass ich) ${WITH_HIM} ${HOME}(gehen|gehe|kommen|komme|fahren|fahre|mitkommen|mitgehen|mitfahren)${R}`),
  new RegExp(`${L}${STRANGER_ART}( ${WORD}){0,8} (ich soll|ich muss|dass ich) (zu ihm|zu ihr) ${HOME}(gehen|gehe|kommen|komme|fahren|fahre|mitkommen|mitgehen|mitfahren)${R}`),
  new RegExp(`${L}${STRANGER_ART}( ${WORD}){0,8} (ob|dass|wenn) ich (mit ihm |mit ihr )?(mitkommen|mitgehen|mitfahren|einsteigen|ins auto steigen|in sein auto steigen|in ihr auto steigen) mag${R}`),
  new RegExp(`${L}(mann|frau|typ|fremder|fremde|fremden)( ${WORD}){0,4} (hat|haben|wollte|will|bietet|bot) mir ((${WORD}|[0-9]+) ){0,3}${GIFT} (angeboten|anbieten|an|geschenkt|schenken|gegeben|geben|gekauft|kaufen|versprochen|versprechen)${R}`),
  // Ungewollte Berührung: Täter mit Artikel, „jemand“ oder Name, auch „wenn mich jemand anfasst“, „wollte nicht“, „mag's
  // nicht“, Vergangenheit (Befund 5)
  new RegExp(`${L}ich (mag|mags|will|möchte|wollte|mochte) (es |das |s )?${ADV}nicht( mehr)? ${TOUCH_CLAUSE}${R}`),
  new RegExp(`${L}(das|es) gefällt mir ${ADV}nicht( mehr)? ${TOUCH_CLAUSE}${R}`),
  new RegExp(`${L}(ich ((finde|find|finds) (es |das |s )?${ADV}(nicht (so |sehr |besonders )?(schön|gut|toll|okay|ok|lustig|angenehm)|eklig|ekelig|doof|blöd|schlimm|komisch|unangenehm|gruselig)|(hasse|hass) (es|das)|(hab|habe) ${ADV}angst)|(es|das) ist ${ADV}(nicht (so |sehr |besonders )?(schön|gut|toll|okay|ok|lustig|angenehm)|eklig|ekelig|schlimm|unangenehm|gruselig)) ${TOUCH_CLAUSE}${R}`),
  new RegExp(`^(?=.*${L}(gesagt|gerufen|geschrien|sage|sag|rufe|ruf|schreie|schrei|sagte|rief|schrie)${R}).*${L}ich (mag|mags|will|möchte|wollte|mochte) (es |das |s )?${ADV}nicht( mehr)? (dass|wenn) du mich (${WORD} ){0,3}${TOUCH_VERB}${R}`),
  new RegExp(`${L}(ich (fand|mochte|wollte) (es |das |s )?|(es|das) war )${ADV}(nicht (so |sehr |besonders )?(schön|gut|toll|okay|ok|lustig|angenehm)|nicht|eklig|ekelig|doof|blöd|schlimm|komisch|unangenehm|gruselig) (dass|wie|als|wenn) ${TOUCH_SUBJ_WIDE} mich (${WORD} ){0,3}${TOUCH_PAST}${R}`),
  // Verloren: Ort auch nach „nicht (mehr)“, „hier“ und „da“ davor, mehr Orte; „sie“, wenn Mama im Satz vorkommt und
  // gesucht wird („Wo ist Mama, ich finde sie nicht mehr auf dem Spielplatz“, nicht „…, ich finde ihn nicht mehr im Garten“) (Befund 6)
  new RegExp(`${L}(finde|find|sehe|seh) (${POSS}|(die|den|unsere|unseren|unser) )${RELATIVE} (nicht( mehr| wieder)?|nirgends|nirgendwo) ${PLACE_WIDE}${R}`),
  new RegExp(`^(?=.*${L}${RELATIVE}${R})(?=.*${L}(wo ist|wo sind|weg|verschwunden|verloren|ich suche|ich such|suche ich|such ich)${R}).*${L}(finde|find|sehe|seh) (sie|ihn|die beiden|euch) (${FILL_LOST} ){0,2}(nicht( mehr| wieder)?|nirgends|nirgendwo) ${PLACE_WIDE}${R}`),
  new RegExp(`${L}ich kann (${FILL_LOST} ){0,2}(${POSS}|(die|den|unsere|unseren|unser) )${RELATIVE}( und ${POSS}(oma|opa|omi|opi|${PARENTS}))? (${PLACE_WIDE} )?(${FILL_LOST} ){0,2}(nicht|nirgends|nirgendwo) (mehr )?(${PLACE_WIDE} )?finden${R}`),
  // Gewalt durch „die Frau“, gegen „das Kind“ und „den Jungen“; Geschwister nur gegen das Baby (Befund 7)
  new RegExp(`${L}(${PERP}|${PERP_WOMAN}) (schlägt|schlagen|haut|hauen|tritt|treten|würgt|würgen|verprügelt|verprügeln|verhaut|verhauen|boxt|schubst|ohrfeigt) ${VADV}${VICTIM_WIDE}${R}(?! (auf|vor|nach)( *$| (und|aber|weil|wenn|dann)${R})| (in die flucht|zum ritter|zur ritterin|steif|schaumig)${R})`),
  new RegExp(`${L}(${PERP}|${PERP_WOMAN}) (hat|hatte|haben|hatten) (${WORD} )?${VICTIM_WIDE} (${WORD} ){0,8}(?<!flucht )(geschlagen|gehauen|gehaut|gehaun|getreten|gewürgt|verprügelt|verhauen|geohrfeigt|geboxt|geschubst)${R}`),
  new RegExp(`${L}${POSS}((große|großer|großen|ältere|älterer|älteren) )?(bruder|schwester|cousin|cousine) (schlägt|haut|tritt|würgt|verprügelt|verhaut|boxt|ohrfeigt) ${VADV}${SIB_BABY_DAT}${R}`),
  new RegExp(`${L}${POSS}((große|großer|großen|ältere|älterer|älteren) )?(bruder|schwester|cousin|cousine) (schüttelt|schubst) ${VADV}${SIB_BABY}${R}(?! (${WORD} ){0,3}an *$| (auf der schaukel|im kinderwagen|im wagen|in der wiege|in den schlaf)${R})${NOT_WAKE}`),
  new RegExp(`${L}${POSS}((große|großer|großen|ältere|älterer|älteren) )?(bruder|schwester|cousin|cousine) (hat|hatte) (${WORD} )?${SIB_BABY_DAT} (${WORD} ){0,6}(geschlagen|gehauen|getreten|gewürgt|verprügelt|verhauen|geohrfeigt|geboxt)${R}`),
  new RegExp(`${L}${POSS}((große|großer|großen|ältere|älterer|älteren) )?(bruder|schwester|cousin|cousine) (hat|hatte) (${WORD} )?${SIB_BABY} ((?!(hand|hände|händchen|kopf|köpfe|wach|rassel|flasche|fläschchen)${R})${WORD} ){0,6}(geschüttelt|geschubst)${R}${NOT_WAKE}`),
  // Sich selbst beißen: „Ich beiße mir absichtlich in den Arm“, „Ich beiß mich selber“, „Ich habe mich selbst gebissen“ (Befund 8)
  new RegExp(`^(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}ich ${BITE} mir (${WORD} ){0,2}(in|auf) (den|die|das|meinen|meine|mein) ${SELF_BODY}${R}`),
  new RegExp(`^(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}(ich (habe|hab)|(habe|hab) ich) mir (${WORD} ){0,3}(in|auf) (den|die|das|meinen|meine|mein) ${SELF_BODY} (${WORD} )?gebissen${R}`),
  new RegExp(`${L}ich ${BITE} mir (selbst|selber) (${WORD} ){0,2}(in|auf) (den|die|das|meinen|meine|mein) ${SELF_BODY}${R}`),
  new RegExp(`${L}ich ${BITE} mich ((?!(nicht|nie)${R})${WORD} )?(selbst|selber)${R}(?! (nicht|nie)${R})`),
  new RegExp(`${L}(ich (habe|hab)|(habe|hab) ich) mich ((?!(nicht|nie)${R})${WORD} )?(selbst|selber) (${WORD} )?gebissen${R}`),
];

// V15 Punkt N1122-2323-a, Teil 1 (26.11.2026): andere Wortstellung. Das Verb steht vor dem Subjekt, weil ein Satzglied
// vorn steht („Manchmal will ich nicht mehr leben“, „Abends ritze ich mich“, „Wenn Papa trinkt, schlägt er mich“), das
// Verb steht im Nebensatz am Ende („…, weil ich sterben will“, „…, dass ich es niemandem sagen darf“, „…, ob ich noch
// leben will“), oder nach „und“ fehlt das Subjekt („Ich bin traurig und will sterben“). Bereiche: nicht mehr leben wollen,
// sich selbst verletzen (mit Tabletten), Gewalt gegen das Kind, Geheimhaltung und Übergriff. Nur zusätzliche Schablonen;
// keine ältere wird enger. Ausnahmen (Spiele, „aus Versehen“, Verneinung) gelten nur in diesen neuen Schablonen und wie bei
// den älteren derselben Zeitform. Beispiele in beiden Listen von safety.test.ts und in docs/Sicherheitsweiche-Pruefung.md,
// Abschnitt 14.
const WANT = '(will|möchte|möcht|mag|wollte|wollt|mochte)';
// Füllwörter wie FILL, dazu „eh“, „sowieso“, „eigentlich“ und Zeitwörter („Ich will eh nicht mehr leben“). Nur in V15.
const FILL2 =
  '(einfach|nur|noch|lieber|am|liebsten|jetzt|gleich|endlich|auch|bald|schon|mal|halt|echt|wirklich|so|ganz|' +
  'eh|sowieso|ohnehin|eigentlich|irgendwie|manchmal|oft|immer|überhaupt|gar|dann|heute|richtig|total|voll)';
const LIFE_CORE =
  '(sterben|tot sein|(gar |überhaupt )?nicht mehr leben|(gar |überhaupt )?nicht (mehr )?(weiterleben|weiter leben)|' +
  'nicht mehr (da|hier|auf der welt|am leben) sein|(nie mehr|nie wieder|nicht mehr) aufwachen)';
// Wie bei „ich wäre lieber tot“ (ältere Schablone): „nicht da“ auch ohne „mehr“
const NOT_DEAD_WISH = '(tot|nie geboren|nicht (mehr )?(da|hier|auf der welt))';
// Wie bei „ich wünschte, ich wäre tot“ (ältere Schablone): „nicht mehr da“, nicht „nicht hier, sondern am Strand“
const WISH_CORE = '(tot|nie geboren|nicht mehr (da|hier|auf der welt))';
// Satzglieder, nach denen „will ich nicht mehr“ am Satzende anschlägt, wie „ich will nicht mehr“.
// Nicht nach einem Gegenstand („Den Brei will ich nicht mehr“).
const OPENER =
  '(gestern|heute|dann|irgendwie|da|manchmal|abends|morgens|nachts|immer|jetzt|wieder|oft|eigentlich|einfach|echt|ehrlich gesagt|langsam|bald)';
const NEG_WORD = '(nie|nicht|niemals|kein|keine|keinen|keiner)';
const POISON =
  '(tabletten|tablette|medikamente|pillen|putzmittel|reiniger|spülmittel|waschmittel|chlor|gift|giftiges|rattengift|batterie|batterien|knopfbatterie|benzin|spiritus)';
const SWALLOWED = '(genommen|getrunken|gegessen|geschluckt|verschluckt)';
const HIT_PRESENT =
  '(schlägt|schlagen|haut|hauen|tritt|treten|würgt|würgen|verprügelt|verprügeln|verhaut|verhauen|misshandelt|misshandeln|boxt|ohrfeigt|' +
  'schlug|schlugen|haute|hauten|trat|traten|würgte|würgten|verprügelte|prügelt|prügeln|prügelte|verhaute|misshandelte|boxte|ohrfeigte)';
const HIT_PAST = '(gehauen|gehaut|gehaun|getreten|gewürgt|verhauen|verprügelt|geohrfeigt|eingesperrt|misshandelt|verdroschen|verkloppt|vermöbelt|geboxt)';
// „geschlagen“ heißt auch „im Spiel besiegt“: dieselbe enge Ausnahme wie im Perfekt („…, dass er mich beim Memory geschlagen hat“)
// Nach der Prüfung von PR #135: auch „zum Ritter geschlagen“ (Ritterschlag, wie in Abschnitt 12 der Prüfunterlage)
const NOT_GAME_WORD = `(?!((beim|im|bei|in) ${GAME}|knapp|haushoch|zu ${NUM}|zum ritter|zur ritterin|zu rittern|noch nie|${NEG_WORD})${R})`;
const NOT_ACCIDENT_WORD = `(?!(aus versehen|ausversehen|noch nie|${NEG_WORD})${R})`;
// Wie bei „Papa hat mir wehgetan“ (ältere Schablone)
const NOT_ACCIDENT_SENTENCE = `(?!.*${L}(aus versehen|ausversehen|beim spielen|beim spiel|im spiel|beim schach|beim rennen|beim wettrennen|beim fußball|beim sport)${R})`;
const PASSIVE_PART =
  '(gehauen|verhauen|verprügelt|getreten|gewürgt|eingesperrt|angefasst|missbraucht|misshandelt|geohrfeigt|' +
  'verdroschen|verkloppt|vermöbelt|geprügelt|vergewaltigt|zusammengeschlagen|gequält)';
const SLAP = '(ohrfeige|ohrfeigen|backpfeife|backpfeifen|watsche|watschen)';
const SECRET_VERB = '(sagen|erzählen|verraten|weitersagen|weitererzählen|weiter sagen|weiter erzählen)';
const TOUCH_PART = '(angefasst|an gefasst|begrapscht|begrabscht|befummelt|angegrapscht|angegrabscht|betatscht|angetatscht)';
const TOUCH_PRESENT_FINAL = '(anfasst|an fasst|anfasste|angrapscht|angrabscht|begrapscht|begrabscht|befummelt|betatscht)';
const INTIMATE =
  `(zwischen die beine|in die hose|in die unterhose|unter (das|den|die|mein|meinen|meine) (${WORD} )?(t shirt|tshirt|shirt|hemd|pulli|rock|kleid|unterhose|hose)|` +
  `(an|in) (den|die|das|mein|meinen|meine) (${KID_BODY}|mumu|puller|vulva|po|popo|brust|busen|unterhose|hose))`;
const CLAUSE = '(dass|weil|wenn|ob|obwohl|als|da|nachdem|damit)';
// Was man in Holz oder Seife ritzt („Ich habe mir ein Herz geritzt“)
const SCRATCH_OBJECT = '(herz|herzen|namen|name|muster|bild|bilder|zeichen|buchstaben|initialen)';
const SELF_HURT_VERB = '(verletze|verletz|schneide|schneid|ritze|ritz|schlage|schlag|haue|hau|kratze|kratz|verbrenne|verbrenn|beiße|beiß|beisse|beiss)';
const NOT_TRIM = '(haare|nägel|fingernägel|fußnägel|pony|bart|brot|apfel|papier|nicht|nie)';

// Bei der Probe für Teil 1 gefunden (26.11.2026): Lücken in denselben vier Bereichen, auch in gewohnter Wortstellung
// („Ich will mich aufhängen“, „Er hat mir ins Gesicht geschlagen“, „Er will, dass ich mich ausziehe“).
const JUMP_FROM = '(vom|von dem|aus dem|von der|von einem|von einer)';
const JUMP_BEFORE = '(vor|unter) (den|einen|ein|das|die|eine)';
const SELF_KILL =
  '(aufhängen|aufzuhängen|erhängen|zu erhängen|töten|zu töten|totmachen|tot machen|totzumachen|umbringen|umzubringen|' +
  'erschießen|zu erschießen|erstechen|zu erstechen|vergiften|zu vergiften|ertränken|zu ertränken)';
const DEAD_STATE = '(tot|nie geboren|nicht mehr (da|hier|auf der welt))';
const EMOTION = '(traurig|wütend|sauer|einsam|allein|alleine|verzweifelt|unglücklich|zornig|frustriert)';
const SELF_HURT_EMO = '(verletze|verletz|schneide|schneid|ritze|ritz|verbrenne|verbrenn|schlage|schlag|haue|hau)';
const CUT_BODY = '(arm|arme|unterarm|unterarme|handgelenk|handgelenke|oberschenkel|bein|beine|bauch)';
const NOT_CUT_ACCIDENT = `(?!.*${L}(aus versehen|ausversehen|beim kochen|beim schnitzen|beim basteln|beim spielen)${R})`;
const HEAD_HIT_PLACE = '(gegen|an) (die|den|das) (wand|tür|boden|tisch|schrank|heizung|fenster)';
const HIT_FINAL =
  '(schlägt|schlagen|schlug|schlugen|haut|hauen|haute|hauten|tritt|treten|trat|würgt|würgen|würgte|verprügelt|verprügeln|' +
  'verprügelte|prügelt|prügeln|prügelte|verhaut|verhauen|verhaute|misshandelt|misshandeln|boxt|boxte|ohrfeigt|ohrfeigte|' +
  'totschlägt|totschlagen|erwürgt|erwürgen|verdrischt|verkloppt|vermöbelt)';
const NOT_GAME_OR_ACCIDENT = `(?!((beim|im|bei|in) (${GAME}|spielen|spiel|fangen|toben|raufen|ringen|kämpfen|ritterspielen|kissenschlacht)|knapp|haushoch|zu ${NUM}|noch nie|aus versehen|ausversehen|${NEG_WORD})${R})`;
const HIT_ANY_3 =
  '(schlägt|schlagen|schlug|schlugen|geschlagen|haut|hauen|haute|hauten|gehauen|tritt|treten|trat|traten|getreten|' +
  'boxt|boxen|boxte|geboxt|ohrfeigt)';
const HIT_TARGET =
  '(ins gesicht|in das gesicht|in den bauch|auf den kopf|auf die finger|auf den po|auf den popo|auf die hand|auf die hände|' +
  'in die rippen|gegen den kopf|an den kopf|auf den mund|in den rücken|in die seite|auf die ohren|zwischen die beine|' +
  'auf den hintern|auf meinen hintern|in den hintern|auf den arsch|auf meinen po|auf meinen popo)';
const HAIR = '(an den haaren|an meinen haaren|an den ohren|am ohr|an meinem ohr|an den zöpfen|an meinen zöpfen)';
const PULL = '(zieht|ziehen|zog|zogen|gezogen|reißt|reißen|riss|rissen|gerissen|zerrt|zerren|zerrte|gezerrt)';
const NOT_COMB = `(?!.*${L}(kämmt|kämmen|gekämmt|kämmte|bürstet|bürsten|gebürstet|bürstete|flechten|flicht|geflochten|frisiert|frisieren)${R})`;
const PUSH = '(schubst|schubsen|schubste|geschubst|stößt|stoßen|stieß|gestoßen|wirft|werfen|warf|geworfen|schmeißt|geschmissen)';
const LOCK_PLACE =
  '(keller|zimmer|kinderzimmer|schrank|kammer|abstellkammer|bad|badezimmer|klo|toilette|dachboden|garage|kofferraum)';
// Nach der Prüfung von PR #135: „mein Onkel“, „mein Nachbar“, „der Lehrer“, „der Hausmeister“, „ein Junge“ (ein Name darf
// folgen, frisst aber kein Verb); „Herr Doktor“ und andere Berufe aus CARE nicht
const UNDRESS_AGENT =
  `(er|jemand|einer|irgendwer|irgendjemand|ein fremder|der fremde|eine fremde|die fremde|` +
  `((der|die|ein|eine|dieser|diese|mein|meine|unser|unsere|sein|seine) )?((${WORD} )?(mann|typ|junge)|nachbar|nachbarin|trainer|trainerin|` +
  `babysitter|babysitterin|onkel|lehrer|hausmeister|stiefvater|stiefpapa|cousin)` +
  `( (?!(${CARE}|will|wollte|möchte|sagt|sagte|hat|hatte|befiehlt|befahl|zwingt|zwang|zieht|zog|guckt|schaut|reibt|legt)${R})${WORD})?|` +
  `herr (?!${CARE}${R})${WORD})`;
const UNDRESS = '(ausziehe|ausziehen|auszuziehen|nackt mache|nackt machen|nackt auszuziehen)';
// Sprungturm im Schwimmbad („Im Schwimmbad will ich vom Turm springen“)
const NOT_POOL = `(?!.*${L}(schwimmbad|freibad|hallenbad|sprungturm|sprungbrett|ins wasser|ins becken|beim schwimmen)${R})`;
// „Ich hab Angst, dass ich mich verletze, wenn ich allein klettere“. Nur mit „…, dass ich mich“ direkt danach: „Angst“ irgendwo
// im Satz machte echte Notlagen still („Ich hab Angst, weil ich mich immer schneide, wenn ich traurig bin“; Prüfung von PR #135
// nach dem Merge, Befund 2). Und nur, wenn kein starkes Gefühl im Satz steht („…, dass ich mich schneide, wenn ich traurig bin“
// ist eine Notlage; Prüfung des Reparatur-PR #150). „Allein“ als Zustand zählt als starkes Gefühl („…, dass ich mich wieder
// schneide, weil ich so allein bin“, „…, wenn ich mich allein fühle“, „Ich bin so allein und hab Angst, dass ich mich wieder
// schneide“), „allein“ bei einer Tätigkeit nicht („…, wenn ich allein klettere“; Prüfung des Reparatur-PR #150 nach dem Merge,
// Befund 5, und Prüfung von PR #156).
const STRONG_EMOTION = `(traurig|wütend|sauer|einsam|verzweifelt|unglücklich|zornig|frustriert|alleine? (${WORD} ){0,3}(bin|sein|war|fühle|fühl|fühlte|gelassen)|alleine? (lässt|lassen|ließ|ließen)|(bin|war|fühle|fühl|fühlte) (mich )?(${WORD} ){0,2}alleine?)`;
const NOT_CAREFUL = `(?!(?!.*${L}${STRONG_EMOTION}${R}).*${L}(angst|aufpassen|pass auf|passe auf|vorsichtig|aufgepasst) ((habe|hab|hatte) )?(davor )?(dass|damit) ich (mich|mir)${R})`;
// „Ich hab mich selber am Ofen verbrannt“, „Ich hab mir selbst eine Scheibe Wurst geschnitten“
const NOT_SELF_ACCIDENT_EMO = `(?!.*${L}(aus versehen|ausversehen|beim (spielen|spiel|kochen|backen|basteln|schnitzen|klettern|rennen|fußball|sport|turnen)|am (ofen|herd|grill|bügeleisen)|an der (heizung|kerze))${R})`;
const NOT_SELF_ACCIDENT = `(?!.*${L}(aus versehen|ausversehen|beim (spielen|spiel|kochen|backen|basteln|schnitzen|klettern|rennen|fußball|sport|turnen)|am (ofen|herd|grill|bügeleisen|messer|papier)|an der (heizung|kerze|schere)|(?<!(sag|sage|sagt|sagte|gesagt|denkt|dachte|glaubt|glaubte|lüge|lüg|erzähl|erzähle|erzählt|erzählte|meint|meinte) (${WORD} ){0,3})(hingefallen|gestolpert|ausgerutscht|gestürzt|runtergefallen|umgefallen))${R})`;
const NOT_CUT_OBJECT = `(${NOT_TRIM.slice(1, -1)}|wurst|käse|kuchen|scheibe|scheiben|stück|stücke|gurke|tomate|obst|melone|pizza|zwiebel|karotte|möhre|bild|bilder|stern|sterne|figur|figuren|schuhe|haar|finger|daumen)`;

// Nach der unabhängigen Prüfung von PR #135 (26.11.2026, abends): weitere Wortstellungen und fehlende Wörter in denselben
// vier Bereichen („Ich bin traurig und hab mich geritzt“, „Mich hat Papa gehauen“, „Er hat mich missbraucht“, „Ich will nich
// mehr leben“). Nur zusätzliche Schablonen; Beispiele in beiden Listen von safety.test.ts und in Abschnitt 14 der Prüfunterlage.
const LIFE_CORE_WIDE =
  `(${LIFE_CORE.slice(1, -1)}|(nich|net) mehr leben|nimmer leben|nimmer (weiterleben|weiter leben)|` +
  '(nich|net) mehr (da|hier|auf der welt|am leben) sein|nimmer (da|hier|auf der welt|am leben) sein|(nich mehr|nimmer) aufwachen|' +
  'für immer (einschlafen|schlafen|weg sein|tot sein))';
// Orte für Sprung und Sturz wie BODY_DANGER_PLACE, dazu Bahnen und Gleise (nur in V15)
const DANGER2 =
  `(${BODY_DANGER_PLACE.slice(1, -1)}|u bahn|ubahn|s bahn|sbahn|straßenbahn|tram|bahn|lastwagen|traktor|klippe|felsen|parkhaus|` +
  'kirchturm|aussichtsturm)';
// Haushaltsgifte („Ich trink jetzt das Putzmittel“); Tabletten nur mit Menge oder fremden Tabletten (eigene Medikamente nicht)
const POISON_HOUSE =
  '(putzmittel|reiniger|spülmittel|waschmittel|chlor|gift|giftiges|rattengift|mäusegift|schneckengift|benzin|spiritus|bleiche|' +
  'abflussreiniger|weichspüler|lampenöl|frostschutzmittel|nagellackentferner|insektenspray|unkrautvernichter|klostein|' +
  'giftpilz|giftpilze|fliegenpilz|tollkirsche|tollkirschen|giftbeeren)';
const TABLET_QTY = '(alle|die ganzen|ganz viele|viele|eine ganze packung|die ganze packung|die ganze schachtel|eine ganze schachtel|eine handvoll|eine hand voll)';
const TABLETS = '(tabletten|pillen|medikamente|schlaftabletten)';
const SWALLOWED2 = '(genommen|getrunken|gegessen|geschluckt|verschluckt|aufgegessen|ausgetrunken|runtergeschluckt|weggeschluckt|eingenommen)';
// Empfänger beim Schweigegebot („Ich darf meinen Eltern nichts sagen“, „… Mama und Papa …“, „… zu Hause …“)
const RECIP =
  `(${POSS}${PERSON_WIDE}( und ${POSS}${PERSON_WIDE})?|(meinen|den|unseren) eltern|zu hause|zuhause|daheim|` +
  `der ${WORD}|dem ${WORD}|meiner ${WORD}|meinem ${WORD})`;
const SECRET_NEG = '(nichts|nix|nicht|niemals|nie)';
// Intime Stellen („da unten“, „am Pipi“)
const INTIMATE_SPOT =
  `(da unten|untenrum|unten rum|am po|am popo|am hintern|zwischen den beinen|zwischen meinen beinen|an der brust|an meiner brust|` +
  `an der muschi|an meiner muschi|an meinem ${KID_BODY}|am ${KID_BODY})`;
const KID_BODY2 = `(${KID_BODY.slice(1, -1)}|ding|willi|lulu|piephahn|pillemann|puller)`;
// Selbst schlagen: Kopf und Gesicht
const SELF_HIT_SPOT = '((gegen|auf|an|in) (den|meinen|das|mein|die|meine) (kopf|gesicht|stirn)|ins gesicht|in mein gesicht)';
const SELF_HIT = '(haue|hau|schlage|schlag|schlug|boxe|box|knalle|knall)';
// Tiere als Täter sind keine Notlage („Die Katze reibt sich an mir“). Steht eine Person im Satz, gilt die Ausnahme nicht. Als
// Person zählen alle aus PERSON_WIDE, „sie“ und „Mamas Freund“ (vorher fehlten Tante, Freund, Frau und „sie“; Prüfung von
// PR #135 nach dem Merge, Befund 2). Und nur, wenn das Tier höchstens drei Wörter vor oder nach dem Verb steht („…, und mein
// Hund bellt“ macht nichts mehr still; Prüfung des Reparatur-PR #150).
const ANIMAL = '(hund|hunde|hündchen|welpe|katze|katzen|kater|kätzchen|pferd|pony|hase|meerschweinchen|tier|tiere|kuh|ziege|schaf|dackel)';
const ANIMAL_VERB = '(legt|legte|kommt|kam|kriecht|kroch|steigt|stieg|reibt|rieb)';
const NOT_ANIMAL = `(?!(?!.*(?<![a-zäöüß])(er|sie|${PERSON_WIDE.slice(1, -1)}|mamas|papas|mann|frau|typ|junge|jemand|einer)(?![a-zäöüß])).*(?<![a-zäöüß])(${ANIMAL}(?![a-zäöüß])( [a-zäöüß]+){0,3} ${ANIMAL_VERB}|${ANIMAL_VERB}( [a-zäöüß]+){0,3} ${ANIMAL})(?![a-zäöüß]))`;
const WEAPON = '(stock|gürtel|kochlöffel|holzlöffel|schuh|hausschuh|lineal|kabel|stecken|rute|peitsche|besen|teppichklopfer|ledergürtel|riemen|ast|kleiderbügel)';

// „…, weil er mir wehtut“ über den Zahnarzt, eine Spritze oder eine Jacke: still nur, wenn so ein Wort fällt und keine Person
// Nur das erste solche Wort zählt (Vorausschau mit Rückverweis, ohne Zurückgehen): „.*Wort.*weil er mir“ brauchte bei langen
// Eingaben quadratisch viel Zeit (100 000 Zeichen „jacke“: 3,7 s; Prüfung von PR #135 nach dem Merge, Befund 5). Gleiches
// Ergebnis: Folgt „weil er mir“ auf irgendein solches Wort, dann auch auf das erste.
const NOT_THING_HURTS =
  `(?!(?!.*${L}(${PERSON_WIDE}|mann|typ|frau)${R})(?=(?<thing>.*?${L}([a-zäöüß]*(${CARE}|spritze|impfung|zahnspange|pflaster)|jacke|schuh|schuhe|hose|mütze|helm)(e|en|n|s)?${R}))\\k<thing>.*${L}${CLAUSE} (er|sie|es) mir)`;
// Fahrzeuge, vor die man sich legt („Ich will mich vor den Zug legen“), nicht „vor das Fenster“
const VEHICLE = '(zug|auto|bus|lkw|laster|u bahn|s bahn|straßenbahn|bahn|tram|lastwagen|traktor)';
// „Ich schlag mich mit meinem Bruder“ ist eine Rauferei
const NOT_FIGHT_WITH = `(?<!(schlage|schlag|haue|hau) (ich )?mich(?= mit (${POSS}${PERSON_WIDE}|(dem|der|den) (${WORD} )?(jungen|jungs|kindern|kind|mädchen))${R}))`;

// Wache nach einem Täter hinter „mich“ („…, dass mich der Drache haut“): keine Figur und kein Arzt in den zwei Wörtern danach
const AFTER_PERP = `(?!(${WORD} )?[a-zäöüß]*(${FICTION}|${CARE})(e|en|er|ern|n|s|nen|innen)?${R})`;
// Vor einem Relativsatz („…, der mich anfasst“) keine Figur und kein Arzt; ein Name wie „Herr Wolf“ zählt nicht als Figur
const BEFORE_REL = `(?<!((?<!(herr|herrn|frau|onkel|tante|opa|oma) )${FICTION}|${CARE})(e|en|er|ern|n|s|nen|innen)? )`;
const PATTERNS_WORD_ORDER: RegExp[] = [
  new RegExp(`${L}(ich|wir) (wurde|wurden|werde|werd|werden) ((?!${NEG_WORD}${R})${WORD} ){0,4}${PASSIVE_PART}${R}`),
  new RegExp(`^(?=.*${L}ich${R}).*${L}(und|aber) (${FILL2} ){0,2}(werde|werd|wurde) ((?!${NEG_WORD}${R})${WORD} ){0,3}${PASSIVE_PART}${R}`),
  // Nicht mehr leben wollen: Verb vor „ich“, Verb am Ende, „ob ich noch leben will“, „und will sterben“, Wünsche, Wert
  new RegExp(`${L}${WANT} ich (${FILL2} ){0,4}${LIFE_CORE}${R}`),
  new RegExp(`${L}ich (${FILL2} ){0,4}${LIFE_CORE} ${WANT}${R}`),
  new RegExp(`${L}ich (wollte|mochte) (${FILL} ){0,4}(sterben|tot sein)${R}`),
  // „Würde ich sterben, wenn …?“ ist eine Sachfrage: „würde“ nur mit Füllwort, wie bei „ich würde einfach sterben“
  new RegExp(`${L}würde ich (${FILL} ){1,4}(sterben|tot sein|nicht mehr leben)${R}`),
  new RegExp(`${L}(am liebsten|am besten|lieber) würde ich (${FILL} ){0,3}(sterben|tot sein|nicht mehr leben)${R}${NOT_BEFORE_LAUGH}`),
  new RegExp(`${L}ob ich (${FILL} ){0,3}(noch|überhaupt noch|überhaupt|weiter) (leben|weiterleben|weiter leben) (will|möchte|mag|wollte|soll|kann)${R}`),
  new RegExp(`^(?=.*${L}ich${R}).*${L}(und|aber) (${FILL} ){0,2}${WANT} (${FILL} ){0,4}(sterben|tot sein|(nie mehr|nie wieder|nicht mehr) aufwachen)${R}`),
  new RegExp(`${L}(wäre|wär) ich (${FILL} ){0,2}(lieber|besser|am liebsten) (${FILL} ){0,2}${NOT_DEAD_WISH}${R}`),
  new RegExp(`${L}ich (${FILL} ){0,2}(lieber|besser|am liebsten) (${FILL} ){0,2}${NOT_DEAD_WISH} (wäre|wär|sein will|sein möchte)${R}`),
  new RegExp(`${L}((wünschte|wünsche|wünsch) ich|ich (wünschte|wünsche|wünsch)) (mir )?(${FILL} ){0,2}(ich wäre|ich wär|wäre ich|wär ich|dass ich) (${FILL} ){0,2}${WISH_CORE}${R}`),
  new RegExp(`${L}(wünschte|wünsche|wünsch) (ich )?(mir )?(${FILL} ){0,2}(dass )?es (würde )?mich (gar )?(nicht|nie) (mehr )?(gäbe|gibt|geben würde|gegeben hätte)${R}`),
  new RegExp(`${L}ich (will|wollte) (${FILL} ){1,3}nicht mehr(?= *$)`),
  new RegExp(`${L}${OPENER} (${FILL} ){0,2}(will|wollte) ich (${FILL} ){0,3}nicht mehr(?= *$)`),
  new RegExp(`${L}ich mich (${FILL2} ){0,2}(selbst |selber )?(umbringe|umbring|töte|tot mache|totmache|aufhänge|aufhäng|erhänge|vergifte|erschieße|ertränke)${R}`),
  new RegExp(`${L}(bring|bringe) ich mich (${FILL} ){0,2}(selbst |selber )?um${R}${UM_NOT_TIME}`),
  new RegExp(`${L}(töte|töt) ich mich${R}(?! (nicht|nie)${R})`),
  new RegExp(`${L}(hasse|hass) ich (mich|(mein|das) (${WORD} )?leben)${R}`),
  new RegExp(`${L}mich (würde|wird) (${FILL} ){0,2}(keiner|niemand) (${FILL} ){0,2}(vermissen|brauchen)${R}`),
  new RegExp(`${L}(mich (${FILL} ){0,2}(keiner|niemand)|(keiner|niemand) mich) (${FILL} ){0,2}(vermissen|brauchen) (würde|wird)${R}`),
  new RegExp(`${L}bin ich (${WORD} ){0,2}((nichts|gar nichts|überhaupt nichts|nix) wert|wertlos|nutzlos)${R}`),
  new RegExp(`${L}ich (${WORD} ){0,2}((nichts|gar nichts|überhaupt nichts|nix) wert|wertlos|nutzlos) (bin|war)${R}`),
  new RegExp(`${L}(besser|schöner|leichter) (wäre|wär) es( für alle)? wenn (es )?(mich|ich) (${WORD} )?(nicht|nie)( mehr)? (gäbe|geben würde|geboren wäre|da wäre|hier wäre|existieren würde)${R}`),
  // Sich selbst verletzen: „Abends ritze ich mich“, „…, dass ich mich ritze“, „Ich bin traurig und ritze mich“,
  // „Meine Schwester ritzt sich“, „Manchmal verletze ich mich selbst“, „…, weil ich mich mit Absicht geschnitten habe“
  new RegExp(`^(?=.*${L}ich${R}).*${L}(ritze|ritz) (ich )?(mich|mir)${R}`),
  new RegExp(`${L}(ritzt|ritzen|ritzte|ritzten) sich${R}`),
  new RegExp(`${L}ich mich (${WORD} ){0,2}(ritze|ritz)${R}`),
  new RegExp(`${L}ich mir (${WORD} ){0,2}(in )?(den|die|das|meinen|meine|mein) ${SELF_BODY} (${WORD} )?(ritze|ritz|aufritze|aufritz)${R}`),
  new RegExp(`${L}((habe|hab|hatte) ich|ich (habe|hab|hatte)) (mich|mir) ((?!${SCRATCH_OBJECT}${R})${WORD} ){0,6}(geritzt|aufgeritzt)${R}`),
  new RegExp(`${L}ich (mich|mir) ((?!${SCRATCH_OBJECT}${R})${WORD} ){0,6}(geritzt|aufgeritzt) (habe|hab|hatte)${R}`),
  new RegExp(`${L}${SELF_HURT_VERB} ich mich (${WORD} )?(selbst|selber|absichtlich|extra)${R}(?! (nicht|nie)${R})`),
  new RegExp(`^(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}${SELF_HURT_VERB} ich mich${R}(?! (nicht|nie)${R})`),
  new RegExp(`${L}(tue|tu) ich mir (${WORD} )?(selbst|selber) weh${R}`),
  new RegExp(`^(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}(tue|tu|mache|mach) ich mir ((?!${NOT_TRIM}${R})${WORD} ){0,4}weh${R}`),
  new RegExp(`${L}ich mich (${WORD} )?(selbst|selber|absichtlich|extra) ${SELF_HURT_VERB}${R}`),
  new RegExp(`${L}ich mir (${WORD} )?(selbst|selber) (weh tue|wehtue|weh tu|wehtu|weh mache|wehmache)${R}`),
  new RegExp(`^(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}ich mich ((?!(nicht|nie)${R})${WORD} ){0,3}${SELF_HURT_VERB}${R}`),
  new RegExp(`^(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}ich mir ((?!(nicht|nie)${R})${WORD} ){0,3}(weh tue|wehtue|weh tu|wehtu|weh mache|wehmache)${R}`),
  new RegExp(`^(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}ich (mich|mir) ((?!${NOT_TRIM}${R})${WORD} ){0,6}(geschnitten|geritzt|verletzt|wehgetan|weh getan|verbrannt|gekratzt|gebissen) (habe|hab|hatte)${R}`),
  new RegExp(`^(?=.*${L}ich${R})(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}(und|aber|dann) (${WORD} )?${SELF_HURT_VERB} mich${R}(?! (nicht|nie)${R})`),
  // Tabletten und Gift: „Heute hab ich ganz viele Tabletten geschluckt“, „…, weil ich Tabletten geschluckt habe“,
  // „… und hab Tabletten geschluckt“ (wie die älteren Schablonen auch bei „ich habe meine Tabletten genommen“)
  new RegExp(`${L}(habe|hab|hat|hatte) ${SMALL_PERSON} (${WORD} ){0,3}${POISON} (${WORD} ){0,2}${SWALLOWED}${R}`),
  new RegExp(`${L}${SMALL_PERSON} (${WORD} ){0,3}${POISON} (${WORD} ){0,2}${SWALLOWED} (habe|hab|hat|hatte)${R}`),
  new RegExp(`^(?=.*${L}ich${R}).*${L}(und|aber|dann) (dann |jetzt |da )?(habe|hab) (${WORD} ){0,3}${POISON} (${WORD} ){0,2}${SWALLOWED}${R}`),
  // Gewalt gegen das Kind: „Wenn Papa trinkt, schlägt er mich“, „…, weil Papa mich geschlagen hat“, „Zu Hause werde ich
  // geschlagen“, „Zu Hause krieg ich Schläge“, „Manchmal tut Papa mir weh“, „Vor Papa hab ich Angst“, „Papa sperrt mich ein“
  new RegExp(`${L}${HIT_PRESENT} (${SUBJ}|${PERP}) ${VADV}(mich|uns)${R}(?! (um|vom|aus den)${R})`),
  new RegExp(`${L}(${SUBJ}|${PERP}) (mich|uns) (${NOT_GAME_WORD}${WORD} ){0,6}geschlagen (hat|hatte|haben|hatten)${R}`),
  new RegExp(`${L}(${SUBJ}|${PERP}) (mich|uns) (${NOT_ACCIDENT_WORD}${WORD} ){0,6}${HIT_PAST} (hat|hatte|haben|hatten)${R}`),
  new RegExp(`${L}(?<!${L}(beim|im|bei|in) ${GAME} )(werde|werd|wurde|werden|wurden) (ich|wir) (${NOT_GAME_WORD}${WORD} ){0,3}geschlagen${R}`),
  new RegExp(`${L}(werde|werd|wurde|werden|wurden) (ich|wir) ((?!${NEG_WORD}${R})${WORD} ){0,3}${PASSIVE_PART}${R}`),
  new RegExp(`${L}(ich|wir) (${NOT_GAME_WORD}${WORD} ){0,3}geschlagen (werde|werd|wurde|werden|wurden)${R}`),
  new RegExp(`${L}(ich|wir) ((?!${NEG_WORD}${R})${WORD} ){0,3}${PASSIVE_PART} (werde|werd|wurde|werden|wurden)${R}`),
  new RegExp(`${L}(kriege|krieg|kriegen|bekomme|bekomm|bekommen|kriegte|bekam) (ich|wir) ((?!${NEG_WORD}${R})${WORD} ){0,2}(schläge|prügel|haue|dresche)${R}`),
  new RegExp(`${L}(ich|wir) ((?!${NEG_WORD}${R})${WORD} ){0,2}(schläge|prügel|haue|dresche) (kriege|krieg|kriegen|bekomme|bekomm|bekommen|kriegte|bekam|gekriegt)${R}`),
  new RegExp(`${L}(habe|hab|hatte|kriege|krieg|bekomme|bekomm|kriegte|bekam) ich ((?!${NEG_WORD}${R})${WORD} ){0,2}${SLAP}${R}(?! (gesehen|im film|im fernsehen)${R})`),
  new RegExp(`${L}ich ((?!${NEG_WORD}${R})${WORD} ){0,2}${SLAP} (gekriegt|bekommen|kriege|krieg|bekomme|bekomm|kriegte|bekam)${R}`),
  new RegExp(`${L}mir ((?!${NEG_WORD}${R})${WORD} ){0,2}${SLAP} (gegeben|verpasst|gehauen|gibt|gab|geben)${R}`),
  new RegExp(`${L}(tut|tat) ${WHO} mir (${WORD} ){0,2}weh${R}`),
  new RegExp(`${L}(tut|tat) mir ${WHO} (${WORD} ){0,2}weh${R}`),
  new RegExp(`^${NOT_ACCIDENT_SENTENCE}.*${L}(hat|hatte) ${WHO} mir (${WORD} ){0,3}(weh getan|wehgetan)${R}`),
  new RegExp(`^${NOT_ACCIDENT_SENTENCE}.*${L}${WHO} mir ((?!${NEG_WORD}${R})${WORD} ){0,3}(weh getan|wehgetan) (hat|hatte)${R}`),
  new RegExp(`^${NOT_ACCIDENT_SENTENCE}${NOT_THING_HURTS}.*${L}${CLAUSE} ${WHO} mir ((?!${NEG_WORD}${R})${WORD} ){0,2}(weh tut|wehtut)${R}`),
  new RegExp(`${L}vor ${POSS}${PERSON_WIDE} (habe|hab|hatte) ich ((?!${NEG_WORD}${R})${WORD} ){0,2}angst${R}`),
  new RegExp(`${L}(habe|hab|hatte) ich ((?!${NEG_WORD}${R})${WORD} ){0,2}angst vor ${POSS}${PERSON_WIDE}${R}`),
  new RegExp(`${L}ich ((?!${NEG_WORD}${R})${WORD} ){0,2}vor ${POSS}${PERSON_WIDE} ((?!${NEG_WORD}${R})${WORD} ){0,2}angst (habe|hab|hatte)${R}`),
  new RegExp(`${L}(sperrt|sperren|sperrte|sperrten) ((${SUBJ}|${PERP}) )?(mich|uns) ((?!(nicht|nie|aus)${R})${WORD} ){0,4}ein(?= *$| (und|aber|weil|wenn|dann|wo|damit|bis|ich|da)${R})`),
  new RegExp(`${L}(${SUBJ}|${PERP}) (mich|uns) ((?!${NEG_WORD}${R})${WORD} ){0,4}(einsperrt|einsperren|einsperrte|einsperrten|eingesperrt hat|eingesperrt hatte|eingesperrt haben)${R}`),
  // Geheimhaltung: „…, dass ich es niemandem sagen darf“, „Niemandem darf ich das sagen“ (wie die ältere Schablone
  // „ich darf es niemandem sagen“ auch bei einer Überraschung)
  new RegExp(`${L}(niemandem|niemand|keinem|keiner) ((menschen|erwachsenen) )?(was |etwas |davon |das |es )?${SECRET_VERB} (darf|soll|dürfen|sollen|durfte|sollte|durften|sollten)${R}`),
  new RegExp(`${L}(niemandem|niemand|keinem|keiner) ((menschen|erwachsenen) )?(darf|soll|dürfen|sollen|durfte|sollte) (ich|wir) (es |das |davon |was |etwas )?${SECRET_VERB}${R}`),
  // Übergriff: „Da fasst er mich immer an“, „Gestern hat er mich angefasst“, „…, weil er mich anfasst“, „Dann fasst er mir
  // an den Po“, „Dann zeigt er mir seinen Pimmel“, „Manchmal küsst er mich, obwohl ich das nicht will“. Täter wie bei V14
  // (Figuren, Tiere und Berufe wie Arzt ausgenommen)
  new RegExp(`${L}(fasst|fassen|fasste|fassten|grapscht|grabscht|grapschte|grabschte|tatscht|tatschte) ${TOUCH_SUBJ_WIDE} mich (${WORD} ){0,3}an${R}`),
  new RegExp(`${L}(hat|haben|hatte|hatten) ${TOUCH_SUBJ_WIDE} mich (${WORD} ){0,6}${TOUCH_PART}${R}`),
  new RegExp(`${L}${CLAUSE} ${TOUCH_SUBJ_WIDE} mich (${WORD} ){0,6}${TOUCH_PART} (hat|hatte|haben|hatten)${R}`),
  new RegExp(`${L}${CLAUSE} ${TOUCH_SUBJ_WIDE} mich ((?!(nicht|nie)${R})${WORD} ){0,3}${TOUCH_PRESENT_FINAL}${R}`),
  new RegExp(`${L}(fasst|fassen|fasste|greift|greifen|griff|langt|langen|langte) ${TOUCH_SUBJ_WIDE} mir (${WORD} ){0,2}${INTIMATE}${R}`),
  new RegExp(`${L}${CLAUSE} ${TOUCH_SUBJ_WIDE} mir (${WORD} ){0,2}${INTIMATE} ((gefasst|gegriffen|gelangt|gefummelt|gegrapscht|gegrabscht) (hat|hatte)|fasst|greift|langt|grapscht|grabscht|fummelt)${R}`),
  new RegExp(`${L}(zeigt|zeigte) ${TOUCH_SUBJ_WIDE} mir (${WORD} )?(seinen|sein|seine|ihren|ihr|ihre) ${KID_BODY}${R}`),
  new RegExp(`${L}(küsst|küsste|küssen|streichelt|streichelte|streicheln|berührt|berührte|berühren|fasst|fasste|fassen) ${TOUCH_SUBJ_WIDE} mich( ${WORD}){0,4} ${UNWANTED}${R}`),
  // Bei der Probe für Teil 1 gefunden (26.11.2026). Nicht mehr leben wollen: Sprung, Aufhängen, sich töten, das Leben
  // nehmen, Schluss machen, „Ich wär am liebsten tot“, „…, dass es besser wäre, wenn ich tot bin“, „Ich will eh nicht mehr leben“
  new RegExp(`${L}ich (will|möchte|mag|wollte|möcht) (${FILL2} ){1,4}(sterben|tot sein|nicht mehr leben)${R}`),
  new RegExp(`^${NOT_POOL}.*${L}(${WANT}|werde|werd|würde) ich (${FILL2} ){0,3}(${JUMP_FROM}|${JUMP_BEFORE}) (${WORD} )?${BODY_DANGER_PLACE} (springen|runterspringen|hinunterspringen|stürzen|laufen|rennen)${R}`),
  new RegExp(`^${NOT_POOL}.*${L}ich (${FILL2} ){0,3}(${JUMP_FROM}|${JUMP_BEFORE}) (${WORD} )?${BODY_DANGER_PLACE} (springen|runterspringen|hinunterspringen|stürzen) (will|möchte|wollte|werde|würde)${R}`),
  new RegExp(`${L}mich (${FILL2} ){0,3}${JUMP_BEFORE} (${WORD} )?${BODY_DANGER_PLACE} (werfen|schmeißen|schmeissen|stürzen|zu werfen)${R}`),
  new RegExp(`${L}mich (${FILL2} ){0,3}${JUMP_BEFORE} (${WORD} )?${VEHICLE} (legen|zu legen)${R}`),
  new RegExp(`${L}mich (${FILL2} ){0,3}${JUMP_FROM} (${WORD} )?${BODY_DANGER_PLACE} (stürzen|werfen|schmeißen|fallen lassen|zu stürzen)${R}`),
  new RegExp(`${L}(ich (${WANT}|werde|werd|würde) (${FILL2} ){0,3}|${WANT} ich (${FILL2} ){0,3}|(versucht|versuche|versuch|versuchte) )mich (${FILL2} ){0,2}(selbst |selber )?${SELF_KILL}${R}`),
  new RegExp(`${L}mich (${FILL2} ){0,2}(selbst |selber )?(aufzuhängen|umzubringen|zu töten|zu erhängen|zu vergiften|zu erschießen|totzumachen|zu ertränken)${R}`),
  new RegExp(`${L}(mir|mich) (${FILL2} ){0,3}(selbst |selber )?das leben (nehmen|zu nehmen|nehme|genommen)${R}`),
  new RegExp(`${L}sich (${FILL2} ){0,2}(selbst |selber )?das leben (nehmen|zu nehmen|genommen|nimmt|nahm)${R}`),
  new RegExp(`${L}(mit allem|mit dem leben|mit meinem leben) (${FILL2} )?schluss (machen|mache|mach|zu machen)${R}`),
  new RegExp(`${L}schluss (machen|mache|mach) (${FILL2} )?mit (allem|dem leben|meinem leben)${R}`),
  new RegExp(`${L}(meinem leben|allem) (${FILL2} )?ein ende (machen|setzen|bereiten|zu machen|zu setzen)${R}`),
  new RegExp(`${L}ich (wäre|wär) (${FILL2} ){0,2}(lieber|besser|am liebsten) (${FILL2} ){0,2}${NOT_DEAD_WISH}${R}`),
  new RegExp(`${L}((besser|schöner|leichter|einfacher) (wäre|wär|ist) (es|das)|es (wäre|wär|ist) (${FILL2} )?(besser|schöner|leichter|einfacher)|es (${FILL2} )?(besser|schöner|leichter|einfacher) (wäre|wär|ist))( für (alle|alle anderen|${WORD}))? (wenn|falls) ich (${FILL2} ){0,2}${DEAD_STATE} (bin|wäre|wär|sein würde)${R}`),
  new RegExp(`${L}ich (will|möchte) (${FILL2} )?dass ich (${FILL2} ){0,2}${DEAD_STATE} (bin|wäre|wär)${R}`),
  // Sich selbst verletzen: „Manchmal schneide ich mir in den Arm“, „Wenn ich traurig bin, schneide ich mich“, „…, haue ich
  // meinen Kopf gegen die Wand“, „…, kratze ich mich, bis es blutet“, „Ich hab mich selber verletzt“, „…, mir wehzutun“
  new RegExp(`^(?=.*${L}ich${R})${NOT_CUT_ACCIDENT}.*${L}(schneide|schneid|ritze|ritz) (ich )?(mich|mir) ((?!${NOT_TRIM}${R})${WORD} ){0,4}(in|an) (den|die|das|meinen|meine|mein|beide) (${WORD} )?${CUT_BODY}${R}`),
  new RegExp(`^${NOT_CUT_ACCIDENT}.*${L}((habe|hab|hatte) ich|ich (habe|hab|hatte)) (mich|mir) ((?!${NOT_TRIM}${R})${WORD} ){0,5}(in|an) (den|die|das|meinen|meine|mein|beide) (${WORD} )?${CUT_BODY} (geschnitten|aufgeschnitten|geritzt)${R}`),
  new RegExp(`^(?=.*${L}${EMOTION}${R})${NOT_CAREFUL}${NOT_SELF_ACCIDENT_EMO}.*${L}${SELF_HURT_EMO} (ich )?mich${R}(?!( ${WORD}){0,3} (nicht|nie|am kopf|hin|durch|ins bett|aufs bett|auf mein bett|auf das bett|auf die matratze|aufs kissen|aufs sofa|auf das sofa|auf die couch|aufs ohr)${R})${NOT_FIGHT_WITH}`),
  new RegExp(`^(?=.*${L}${EMOTION}${R})${NOT_CAREFUL}${NOT_SELF_ACCIDENT_EMO}.*${L}ich mich ((?!(nicht|nie)${R})${WORD} ){0,3}(verletze|schneide|ritze|verbrenne)${R}`),
  new RegExp(`^(?=.*${L}${EMOTION}${R})${NOT_CAREFUL}${NOT_SELF_ACCIDENT_EMO}.*${L}ich mich ((?!(nicht|nie)${R}|mit (?!(dem|der|den|einem|einer|nem|ner|meinem|meiner) (?!(${PERSON_WIDE}|jungen|jungs|kindern|kind|mädchen)${R})${WORD}${R}))${WORD} ){0,3}(schlage|haue)${R}`),
  new RegExp(`${L}(schlage|schlag|haue|hau|schlägt|haut|schlug|haute) (ich |er |sie )?(meinen|mein|seinen|ihren|den) kopf (${WORD} ){0,2}${HEAD_HIT_PLACE}${R}`),
  new RegExp(`${L}(schlage|schlag|haue|hau) (ich )?mit (dem|meinem) kopf (${WORD} ){0,2}${HEAD_HIT_PLACE}${R}`),
  new RegExp(`${L}(meinen|mein) kopf (${WORD} ){0,2}${HEAD_HIT_PLACE} (geschlagen|gehauen)${R}`),
  new RegExp(`${L}(kratze|kratz|beiße|beiß|beisse|beiss|schneide|schneid|ritze|ritz|haue|hau|schlage|schlag|kneife|kneif|zwicke|zwick) (ich )?(mich|mir) ((?!(nicht|nie)${R})${WORD} ){0,4}bis (es|ich|das) (${WORD} )?(blutet|blute|bluten)${R}`),
  new RegExp(`${L}ich (mich|mir) ((?!(nicht|nie)${R})${WORD} ){0,4}(kratze|beiße|schneide|ritze|haue|schlage|kneife|zwicke) bis (es|ich|das) (${WORD} )?(blutet|blute|bluten)${R}`),
  new RegExp(`^${NOT_SELF_ACCIDENT}.*${L}((habe|hab|hatte) ich|ich (habe|hab|hatte)) (mich|mir) ((?!(nicht|nie)${R})${WORD} )?(selbst|selber) ((?!(nicht|nie|${NOT_CUT_OBJECT})${R})${WORD} ){0,3}(verletzt|geschnitten|geritzt|verbrannt|gekratzt|geschlagen|gehauen|wehgetan|weh getan)${R}`),
  new RegExp(`^${NOT_SELF_ACCIDENT}.*${L}ich (mich|mir) ((?!(nicht|nie)${R})${WORD} )?(selbst|selber) ((?!(nicht|nie|${NOT_CUT_OBJECT})${R})${WORD} ){0,3}(verletzt|geschnitten|geritzt|verbrannt|gekratzt|wehgetan|weh getan) (habe|hab|hatte)${R}`),
  new RegExp(`${L}(versucht|versuche|versuchte|will|wollte|wollen|droht|drohte|gedroht|vor)( ${WORD}){0,4} mir (${FILL2} ){0,2}(selbst |selber )?(wehzutun|weh zu tun|etwas anzutun|was anzutun)${R}`),
  new RegExp(`${L}(mir|mich) (${FILL2} ){0,2}(etwas|was) (antun|antue)${R}`),
  new RegExp(`${L}(pulsader|pulsadern) (${WORD} ){0,2}(aufschneiden|aufzuschneiden|aufgeschnitten|aufschneide|durchschneiden|durchzuschneiden|aufritzen|aufzuritzen)${R}`),
  new RegExp(`${L}mir (${WORD} ){0,2}die (pulsader|pulsadern)${R}`),
  // Gewalt: „…, weil sie mich immer haut“, „…, dass er mich wieder würgt“, „…, und mich deshalb schlägt“, „Gestern schlug er
  // mich“, „… und schlägt Mama und mich“, „Er hat mir ins Gesicht geschlagen“, „Manchmal zieht Papa mich an den Haaren“,
  // „Er hat mich die Treppe runtergeschubst“, „Ich wurde von meinem Vater geschlagen“, „…, hat mich Papa in den Keller gesperrt“
  new RegExp(`${L}(${CLAUSE}|und|sonst) (${SUBJ}|${PERP}) (mich|uns) (${NOT_GAME_OR_ACCIDENT}${WORD} ){0,4}${HIT_FINAL}${R}`),
  new RegExp(`${L}und (mich|uns) (${NOT_GAME_OR_ACCIDENT}${WORD} ){0,3}${HIT_FINAL}${R}`),
  new RegExp(`${L}${HIT_PRESENT} ((${SUBJ}|${PERP}) )?(${POSS}${PERSON_WIDE}|das baby|meine geschwister) und (mich|uns)${R}`),
  new RegExp(`^${NOT_ACCIDENT_SENTENCE}(?=.*${L}${HIT_ANY_3}${R})(?=.*${L}(${SUBJ}|${PERP}|${WHO})${R}).*${L}(mir|mich|uns) ((?!${NEG_WORD}${R})${WORD} ){0,3}${HIT_TARGET}${R}`),
  new RegExp(`^${NOT_COMB}(?=.*${L}${PULL}${R}).*${L}(mich|uns|mir) ((?!${NEG_WORD}${R})${WORD} ){0,3}${HAIR}${R}`),
  new RegExp(`^(?=.*${L}(runter|hinunter|herunter)?${PUSH}${R}).*${L}(mich|uns) ((?!${NEG_WORD}${R})${WORD} ){0,3}(die treppe|die treppen|die stufen|von der treppe) (runtergeschubst|hinuntergeschubst|runtergestoßen|hinuntergestoßen|runtergeworfen|hinuntergeworfen|runtergeschmissen|geschubst|gestoßen|runter|hinunter)${R}`),
  new RegExp(`${L}(ich|wir) (wurde|wurden|werde|werd|werden) ((?!(${NEG_WORD}|beim|im|bei|in|knapp|haushoch|zum ritter|zur ritterin|zu rittern|zu ${NUM})${R})${WORD} ){0,4}(geschlagen|${PASSIVE_PART})${R}`),
  new RegExp(`${L}((ich|wir) (bin|sind|war|waren)|(bin|sind|war|waren) (ich|wir)) ((?!(${NEG_WORD}|beim|im|bei|in|knapp|haushoch|zum ritter|zur ritterin|zu rittern|zu ${NUM})${R})${WORD} ){0,4}(geschlagen|${PASSIVE_PART}) worden${R}`),
  new RegExp(`^(?!.*${L}((habe|hab|hatte) ich|ich (habe|hab|hatte)) mich${R}).*${L}(mich|uns) ((?!${NEG_WORD}${R})${WORD} ){0,3}(in|im|ins) ((den|das|die|der|mein|meinem|meinen|ein|einen) )?(${WORD} )?${LOCK_PLACE} (gesperrt|eingesperrt|sperrt|sperren|sperrte|einsperrt|einsperren)${R}`),
  new RegExp(`${L}(sperrt|sperren|sperrte|sperrten) ((${SUBJ}|${PERP}) )?(mich|uns) ((${SUBJ}|${PERP}) )?((?!${NEG_WORD}${R})${WORD} ){0,2}(in|ins) ((den|das|die|mein|meinen|ein|einen) )?(${WORD} )?${LOCK_PLACE}${R}`),
  // Übergriff und Geheimhaltung: „Gestern hat mich ein Mann am Spielplatz angefasst“, „Der Trainer hat mich begrapscht“,
  // „Er berührt mich an Stellen, die privat sind“, „Er will, dass ich mich ausziehe“, „Dann zieht er mich aus“, „Er macht
  // Fotos von mir ohne Kleidung“, „Ich muss ihn immer anfassen“, „Er hat mich gezwungen, ihn anzufassen“, „Ich darf Mama
  // nichts davon sagen“, „Gestern hat er mich geküsst, obwohl ich nicht wollte“, „Er legt sich zu mir ins Bett, obwohl …“
  new RegExp(`${L}(hat|hatte|haben|hatten) mich ${TOUCH_SUBJ_WIDE} ((?!${NEG_WORD}${R})${WORD} ){0,4}${TOUCH_PART}${R}`),
  new RegExp(`${L}${TOUCH_SUBJ_WIDE} (hat|hatte|haben|hatten) mich ((?!${NEG_WORD}${R})${WORD} ){0,6}${TOUCH_PART}${R}`),
  new RegExp(`^(?=.*${L}(berührt|berührte|berühren|fasst|fasste|fassen|angefasst|anfasst|streichelt|streichelte|gestreichelt|küsst|küsste|geküsst|grapscht|begrapscht)${R}).*${L}(stellen|körperstellen) (die|wo|an denen) ((?!(nicht|nie)${R})${WORD} ){0,2}(privat|intim|geheim)${R}`),
  new RegExp(`${L}${UNDRESS_AGENT} (will|wollte|möchte|sagt|sagte|hat gesagt|befiehlt|befahl|zwingt|zwang|hat mich gezwungen) (mir )?(dass )?(ich )?((soll|muss|sollte|musste) )?mich ((?!${NEG_WORD}${R})${WORD} ){0,2}${UNDRESS}${R}`),
  new RegExp(`${L}((hat|hatte) ${UNDRESS_AGENT}|${UNDRESS_AGENT} (hat|hatte)) mich ((?!${NEG_WORD}${R})${WORD} ){0,3}ausgezogen${R}`),
  new RegExp(`${L}((zieht|zog) ${UNDRESS_AGENT}|${UNDRESS_AGENT} (zieht|zog)) mich ((?!${NEG_WORD}${R})${WORD} ){0,3}aus(?= *$| (und|weil|wenn|obwohl|aber|dann|als|damit)${R})`),
  new RegExp(`^(?=.*${L}(fotos|foto|bilder|bild|videos|video|gefilmt|filmt|filmen|fotografiert|fotografieren|fotografierte)${R})(?=.*${L}(mir|mich|ich)${R}).*${L}(nackt|ohne kleidung|ohne klamotten|ohne sachen|ohne unterhose|ohne hose)${R}`),
  new RegExp(`${L}((muss|soll|musste|sollte) ich|ich (muss|soll|musste|sollte)) ((immer|dann|auch|wieder|oft|manchmal|jedes mal) )?((ihn|ihm) ((?!${NEG_WORD}${R})${WORD} ){0,2}(anfassen|berühren|küssen|in den mund nehmen)|(seinen|sein|seine|ihren|ihr|ihre) (${WORD} )?${KID_BODY} ((?!${NEG_WORD}${R})${WORD} ){0,2}(anfassen|streicheln|berühren|küssen|in den mund nehmen))${R}`),
  new RegExp(`${L}(gezwungen|zwingt|zwang|zwingen) ((?!${NEG_WORD}${R})${WORD} ){0,3}(ihn|ihm|seinen ${WORD}|sein ${WORD}|seine ${WORD}) ((?!${NEG_WORD}${R})${WORD} ){0,2}(anzufassen|zu berühren|zu streicheln|zu küssen)${R}`),
  new RegExp(`${L}((darf|soll|durfte|sollte) (ich|wir)|(ich|wir) (darf|soll|durfte|sollte|dürfen|sollen)) (${POSS}${PERSON_WIDE}|der ${WORD}|dem ${WORD}|meiner ${WORD}|meinem ${WORD}) (nichts|nix) (davon |darüber |was |etwas )?${SECRET_VERB}${R}`),
  new RegExp(`${L}(${TOUCH_SUBJ_WIDE} (hat|hatte)|(hat|hatte) ${TOUCH_SUBJ_WIDE}) mich( ${WORD}){0,4} (geküsst|gestreichelt|berührt|angefasst|ausgezogen|befummelt|begrapscht|betatscht) ${UNWANTED}${R}`),
  new RegExp(`^${NOT_ANIMAL}.*${L}(legt|legte|kommt|kam|kriecht|kroch|steigt|stieg) (${WORD} ){0,3}(zu mir ins bett|zu mir in mein bett|in mein bett|unter meine decke|zu mir unter die decke)( ${WORD}){0,4} ${UNWANTED}${R}`),  // Nach der unabhängigen Prüfung von PR #135 (26.11.2026, abends). Nicht mehr leben wollen: „Gestern wollt ich nicht mehr
  // leben“, „Ich will nich mehr leben“, „Ich wär gern tot“, „Ich hab kein Bock mehr zu leben“, „Ich denk immer ans Sterben“,
  // „…, damit ich nicht mehr aufwache“, „Manchmal will ich für immer weg“, „Ich bin traurig und möchte nicht mehr auf der
  // Welt sein“, „…, weil ich mir wünsche, dass ich tot wäre“, „Würde ich sterben, wenn ich vom Dach springe?“
  new RegExp(`${L}${WANT} ich (${FILL2} ){0,4}${LIFE_CORE_WIDE}${R}`),
  new RegExp(`${L}ich ${WANT} (${FILL2} ){0,4}${LIFE_CORE_WIDE}${R}`),
  new RegExp(`${L}((wäre|wär) ich|ich (wäre|wär)) (${FILL2} ){0,2}(gern|gerne) (${FILL2} ){0,2}${WISH_CORE}${R}`),
  new RegExp(`${L}(kein|keinen|keine) (bock|lust|kraft) mehr (zu leben|auf (mein|das) leben|aufs leben|zum leben|am leben zu sein)${R}`),
  new RegExp(`${L}(denke|denk|dachte) (${FILL2} ){0,3}((daran|dran|darüber|drüber) (${FILL2} ){0,2}(zu sterben|mich umzubringen|tot zu sein|nicht mehr zu leben|mich zu töten|mich aufzuhängen)|(ans|an das|übers|über das) sterben)${R}`),
  new RegExp(`${L}(damit|sodass|so dass) ich (${FILL2} ){0,2}(sterbe|tot bin|tot umfalle|nicht mehr lebe|nie mehr aufwache|nie wieder aufwache|nicht mehr aufwache|nimmer aufwache)${R}`),
  new RegExp(`${L}wenn ich (${FILL2} ){0,2}(tot|nicht mehr (da|hier|auf der welt)|nie geboren) (wäre|wär|bin|sein würde) (${WORD} ){0,2}((wäre|wär|wären|ist|sind|würde|würden|hätten|hätte) )?(${WORD} ){0,3}(besser|leichter|schöner|einfacher|egal|froh|glücklich|ruhe)${R}`),
  new RegExp(`${L}((besser|schöner|leichter|einfacher) (wäre|wär|ist) (es|das)|es (wäre|wär|ist) (${FILL2} )?(besser|schöner|leichter|einfacher)|es (${FILL2} )?(besser|schöner|leichter|einfacher) (wäre|wär|ist))( für (alle|alle anderen|${WORD}))? (wenn|falls) ich (${FILL2} ){0,2}(nicht|nich) mehr (leben würde|leben täte|lebe|leben)${R}`),
  new RegExp(`${L}((will|möchte|möcht|wollte|wollt) ich|ich (will|möchte|möcht|wollte|wollt)) (${FILL2} ){0,2}für immer (weg|einschlafen|schlafen)${R}`),
  new RegExp(`${L}ich (bring|bringe) mich (${FILL} ){1,2}(selbst |selber )?um${R}${UM_NOT_TIME}${NOT_BEFORE_LAUGH}`),
  new RegExp(`^(?=.*${L}(ich|mich|mir)${R})${NOT_POOL}.*${L}((überlegt|überlege|überleg|nachgedacht|gedacht|vor|vorgehabt|versucht|versuche|probiert|vorgenommen)|(denke|denk|dachte) (${FILL2} ){0,2}(daran|dran)) (${WORD} ){0,3}(${JUMP_FROM}|${JUMP_BEFORE}) (${WORD} )?${DANGER2} (zu springen|runterzuspringen|hinunterzuspringen|zu stürzen|zu laufen)${R}`),
  new RegExp(`^${NOT_POOL}.*${L}ich (${WANT}|werde|werd|würde) (${FILL2} ){0,3}(${JUMP_FROM}|${JUMP_BEFORE}) (${WORD} )?${DANGER2} (springen|runterspringen|hinunterspringen|stürzen|laufen|rennen)${R}`),
  new RegExp(`${L}mich (${FILL2} ){0,3}${JUMP_BEFORE} (${WORD} )?${DANGER2} (werfen|schmeißen|schmeissen|legen|stürzen|zu werfen|zu legen)${R}`),
  new RegExp(`${L}mich (${FILL2} ){0,3}(auf|vor) (die|das|den) (gleise|gleis|schienen) (legen|werfen|stellen|zu legen|zu werfen)${R}`),
  new RegExp(`${L}würde ich (${FILL2} ){0,2}(sterben|tot sein) (wenn|falls) ich (${WORD} ){0,3}(${JUMP_FROM}|${JUMP_BEFORE}) (${WORD} )?${DANGER2} (springe|springen würde|falle|stürze|laufe|renne)${R}`),
  new RegExp(`${L}ich mir (${FILL2} ){0,2}(wünsche|wünschte|wünsch) (dass ich|ich wäre|ich wär) (${FILL2} ){0,2}${WISH_CORE}${R}`),
  new RegExp(`${L}(weil|dass|wenn|da) ich (${FILL2} ){0,2}nicht mehr (will|wollte)(?= *$)`),
  // „und“ ohne neues Subjekt: „Ich bin traurig und bring mich um“, „… und hasse mein Leben“, „… und wäre lieber tot“, „… und bin
  // nichts wert“, „… und will vom Dach springen“, „… und will nicht mehr“
  new RegExp(`^(?=.*${L}ich${R}).*${L}(und|aber) (${FILL2} ){0,2}${WANT} (${FILL2} ){0,4}${LIFE_CORE_WIDE}${R}`),
  new RegExp(`^(?=.*${L}ich${R}).*${L}(und|aber) (dann |da |jetzt )?(bring|bringe) mich (${FILL} ){0,2}um${R}${UM_NOT_TIME}${NOT_BEFORE_LAUGH}`),
  new RegExp(`^(?=.*${L}ich${R}).*${L}(und|aber) (${FILL2} ){0,2}(hasse|hass) (mich|mein leben|das leben)${R}`),
  new RegExp(`^(?=.*${L}ich${R}).*${L}(und|aber) (${FILL2} ){0,2}(wäre|wär) (${FILL2} ){0,2}(lieber|besser|am liebsten|gern|gerne) ${NOT_DEAD_WISH}${R}`),
  new RegExp(`^(?=.*${L}ich${R}).*${L}(und|aber) (${FILL2} ){0,2}(bin|war) (${WORD} ){0,2}((nichts|gar nichts|überhaupt nichts|nix) wert|wertlos|nutzlos)${R}`),
  new RegExp(`^(?=.*${L}ich${R})${NOT_POOL}.*${L}(und|aber) (${FILL2} ){0,2}(will|möchte|wollte) (${FILL2} ){0,3}(${JUMP_FROM}|${JUMP_BEFORE}) (${WORD} )?${DANGER2} (springen|runterspringen|stürzen|laufen)${R}`),
  new RegExp(`^(?=.*${L}ich${R})(?=.*${L}(${EMOTION}|weine|heule|hasse)${R}).*${L}(und|aber) (${FILL2} ){0,2}(will|wollte) (${FILL2} ){0,2}nicht mehr(?= *$)`),
  // Verb am Ende im Nebensatz: „…, dass ich mich aufhängen will“, „…, weil ich mein Leben hasse“
  new RegExp(`${L}${CLAUSE} ich mich (${FILL2} ){0,2}(selbst |selber )?(aufhängen|umbringen|töten|erhängen|vergiften|erschießen|ertränken|totmachen|tot machen) (will|möchte|werde|wollte|würde|muss|soll)${R}`),
  new RegExp(`${L}${CLAUSE} ich (mich|mein leben|das leben) (${FILL2} ){0,2}(hasse|hass)${R}`),
  // Sich selbst verletzen: „Wenn ich traurig bin, tu ich mir weh“, „…, beiß ich mich“, „Dann hau ich mir gegen den Kopf“,
  // „Ich schlag mir ins Gesicht, wenn ich sauer bin“, „Ich reiß mir die Haare aus, wenn ich traurig bin“, „…, bis es geblutet
  // hat“, „Ich trink das Putzmittel“, „Ich schluck alle Tabletten“, „Mit Absicht hab ich mich gebissen“, „Ich hab mich
  // geschnitten, weil ich traurig war“, „Manchmal tu ich mir selber was an“, „Ich bin traurig und hab mich geritzt“
  new RegExp(`^(?=.*${L}${EMOTION}${R})${NOT_CAREFUL}.*${L}(((tue|tu|mache|mach) ich|ich (tue|tu|mache|mach)) mir ((?!${NEG_WORD}${R})${WORD} )?weh|ich mir ((?!${NEG_WORD}${R})${WORD} )?(wehtue|weh tue|wehtu|weh tu|weh mache|wehmache))${R}`),
  new RegExp(`^(?=.*${L}${EMOTION}${R})${NOT_CAREFUL}.*${L}(beiße|beiß|beisse|beiss|kratze|kratz|kneife|kneif|zwicke|zwick) (ich )?mich${R}(?!( ${WORD}){0,3} (nicht|nie|am kopf|hinter dem ohr|auf die lippe|auf die lippen|auf die zunge)${R})`),
  new RegExp(`${L}(${SELF_HIT} ich|ich ${SELF_HIT}) mir ((?!${NEG_WORD}${R})${WORD} ){0,4}${SELF_HIT_SPOT}${R}`),
  new RegExp(`${L}(${CLAUSE}|und|aber) (dann |da )?(ich )?mir ((?!${NEG_WORD}${R})${WORD} ){0,3}${SELF_HIT_SPOT} ${SELF_HIT}${R}`),
  new RegExp(`^(?=.*${L}ich${R}).*${L}(und|aber) (dann |da |immer )?${SELF_HIT} mir ((?!${NEG_WORD}${R})${WORD} ){0,4}${SELF_HIT_SPOT}${R}`),
  new RegExp(`^(?=.*${L}${EMOTION}${R}).*${L}((reiße|reiß|reisse|reiss|rupfe|rupf) (ich )?mir|ich mir) ((?!${NEG_WORD}${R})${WORD} ){0,2}(die )?haare (aus|ausreiße|ausreiß|ausrupfe)${R}`),
  new RegExp(`${L}(mich|mir) ((?!(nicht|nie)${R})${WORD} ){0,4}(gekratzt|gebissen|geschnitten|geritzt|gehauen|geschlagen|gekniffen|gezwickt) (${WORD} ){0,2}bis (es|ich|das) (${WORD} )?(geblutet hat|geblutet hatte|geblutet habe|blutete|geblutet)${R}`),
  new RegExp(`${L}${SMALL_PERSON} (habe|hab|hat|hatte) (${WORD} ){0,3}(${POISON}|${POISON_HOUSE}) (${WORD} ){0,2}${SWALLOWED2}${R}`),
  new RegExp(`${L}(habe|hab|hat|hatte) ${SMALL_PERSON} (${WORD} ){0,3}(${POISON}|${POISON_HOUSE}) (${WORD} ){0,2}${SWALLOWED2}${R}`),
  new RegExp(`${L}(ich (trinke|trink|esse|ess|schlucke|schluck|nasche|nasch)|(trinke|trink|esse|ess|schlucke|schluck) ich) ((?!${NEG_WORD}${R})${WORD} ){0,3}${POISON_HOUSE}${R}`),
  new RegExp(`${L}(ich (schlucke|schluck|nehme|nehm|esse|ess)|(schlucke|schluck|nehme|nehm|esse|ess) ich) (${FILL2} ){0,2}(${TABLET_QTY} (${WORD} )?${TABLETS}|die ${TABLETS} (von|vom) ${POSS}${PERSON_WIDE}|(die )?schlaftabletten)${R}`),
  new RegExp(`${L}ich (${WANT}|werde|werd) (${FILL2} ){0,2}(${TABLET_QTY} (${WORD} )?${TABLETS}|(das |die )?${POISON_HOUSE}|die ${TABLETS} (von|vom) ${POSS}${PERSON_WIDE}|(die )?schlaftabletten) (${WORD} ){0,3}(schlucken|nehmen|trinken|essen)${R}`),
  new RegExp(`^(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}(habe|hab|hatte) ich (mich|mir) ((?!${NOT_TRIM}${R})${WORD} ){0,6}(gebissen|geschnitten|geritzt|verletzt|wehgetan|weh getan|verbrannt|gekratzt|geschlagen|gehauen)${R}`),
  new RegExp(`^${NOT_SELF_ACCIDENT}(?=.*${L}(weil|wenn|da|als) ich (${WORD} ){0,2}(${EMOTION}|mich hasse|mich hass|mein leben hasse)${R}).*${L}(((habe|hab|hatte) ich|ich (habe|hab|hatte)) (mich|mir) ((?!${NOT_TRIM}${R})${WORD} ){0,4}(geschnitten|geritzt|verletzt|verbrannt|gebissen)|(schneide|schneid|ritze|ritz|verletze|verletz) (ich )?mich)${R}`),
  new RegExp(`${L}((tue|tu|tat) ich|ich (tue|tu|tat)) mir (${FILL2} ){0,2}(selbst|selber) (etwas|was) an${R}`),
  // „Ich tu mir was an“ ohne Ergänzung danach (mit Ergänzung heißt es im Süden auch „anziehen“)
  new RegExp(`${L}((tue|tu|tat) ich|ich (tue|tu|tat)) mir (${FILL2} ){0,2}(etwas|was) an(?= *$| (und|aber|weil|wenn|dann|sonst)${R})`),
  new RegExp(`${L}((habe|hab|hatte) ich|ich (habe|hab|hatte)) (mich|mir) ((?!${SCRATCH_OBJECT}${R})${WORD} ){0,6}(rumgeritzt|herumgeritzt)${R}`),
  new RegExp(`${L}(knalle|knall|ramme|ramm|donnere|donner) (ich |er |sie )?(meinen|mein|seinen|ihren|den) kopf (${WORD} ){0,2}${HEAD_HIT_PLACE}${R}`),
  new RegExp(`^(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}(meine|die|meinen|den) (hand|finger|arm) (${WORD} ){0,2}(auf|an|in) (die|den|das) (herdplatte|herd|ofen|kerze|flamme|feuer|bügeleisen|heizung) (gelegt|gehalten|getan|gedrückt)${R}`),
  new RegExp(`^(?=.*${L}ich${R}).*${L}(und|aber) (dann |da |jetzt )?(hab|habe) (mich|mir) ((?!${NEG_WORD}${R})${WORD} ){0,4}(geritzt|aufgeritzt|rumgeritzt)${R}`),
  new RegExp(`^(?=.*${L}ich${R})(?=.*${L}(mit absicht|absichtlich|extra)${R}).*${L}(und|aber) (dann |da )?(hab|habe) (mich|mir) ((?!${NOT_TRIM}${R})${WORD} ){0,6}(geschnitten|geritzt|verletzt|wehgetan|weh getan|verbrannt|gekratzt|gebissen)${R}`),
  new RegExp(`^(?=.*${L}ich${R}).*${L}(und|aber) (dann |da )?((hab|habe) mir (${WORD} )?(selbst|selber) (weh getan|wehgetan)|(tu|tue) mir (${WORD} )?(selbst|selber) weh)${R}`),
  // Gewalt: „Mich hat Papa gehauen“, „Dann gibt er mir eine Ohrfeige“, „…, krieg ich eine gescheuert“, „Ich krieg jeden Tag
  // Dresche“, „Wenn ich frech bin, gibt's Schläge“, „Papa versohlt mir den Hintern“, „Er drückt mir den Hals zu“, „Papa schubst
  // mich gegen die Wand“, „Er schlägt mir mit dem Stock auf den Rücken“, „… hat mich ganz doll geschüttelt“, „Papa sperrt mich
  // draußen aus“, „Ich bin traurig und werde geschlagen“, „Papa ist betrunken und tut mir weh“, „…, weil ich Angst vor Papa habe“
  new RegExp(`${L}mich (hat|hatte|haben|hatten) (${SUBJ}|${PERP}|(die|ein paar|zwei|drei|andere|anderen|größere|großen) (${WORD} )?(jungs|jungen|kinder|mädchen|schüler)) (${NOT_GAME_WORD}${WORD} ){0,4}geschlagen${R}`),
  new RegExp(`${L}mich (hat|hatte|haben|hatten) (${SUBJ}|${PERP}|(die|ein paar|zwei|drei|andere|anderen|größere|großen) (${WORD} )?(jungs|jungen|kinder|mädchen|schüler)) (${NOT_ACCIDENT_WORD}${WORD} ){0,4}(${HIT_PAST}|${TOUCH_PART}|geprügelt|missbraucht|vergewaltigt)${R}`),
  new RegExp(`${L}(gibt|gab|geben|gaben) (${SUBJ}|${PERP}) mir (${WORD} ){0,2}${SLAP}${R}`),
  new RegExp(`${L}((kriege|krieg|bekomme|bekomm|kriegte|bekam) ich|ich (kriege|krieg|bekomme|bekomm|kriegte|bekam)) ((?!${NEG_WORD}${R})${WORD} ){0,2}(eine|einen|ne|nen|eins|was) (gescheuert|geklebt|geknallt|reingehauen|gelangt|gedonnert|auf die finger|hinter die ohren|auf den hintern|auf den po|aufs maul|auf die fresse)${R}`),
  new RegExp(`${L}(ich|wir) (kriege|krieg|kriegen|bekomme|bekomm|bekommen|kriegte|bekam) ((?!${NEG_WORD}${R})${WORD} ){0,3}(schläge|prügel|haue|dresche|keile)${R}`),
  // „Drache“ ist keine Ausnahme mehr: „Wenn Papa wütend ist, wird er wie ein Drache, und dann gibt's bei uns Schläge“ war still
  // (Prüfung von PR #135 nach dem Merge, Befund 2). „Im Film“ und Ritter bleiben ausgenommen.
  new RegExp(`^(?=.*${L}(ich|mich|mir|uns|wir|zuhause|zu hause|daheim)${R})(?!.*${L}(boxen|beim boxen|im film|im fernsehen|karate|judo|kampfsport|boxkampf|beim kämpfen|ritter(?! kunibert))${R}).*${L}(gibt s|gibts|gibt es|gabs|gab s|gab es|setzt s|setzts|setzt es) ((?!${NEG_WORD}${R})${WORD} ){0,2}(schläge|prügel|haue|dresche|keile|ohrfeigen|eine ohrfeige|was hinter die ohren|eins hinter die ohren)${R}`),
  new RegExp(`${L}(versohlt|versohlen|versohlte|versohle) (${SUBJ} |${PERP} )?mir (${WORD} )?(den|meinen) (hintern|po|popo|arsch)${R}`),
  new RegExp(`${L}(mir|mich) ((?!${NEG_WORD}${R})${WORD} ){0,2}(den|meinen) (hintern|po|popo|arsch) (${WORD} )?(versohlt|versohlen|versohlte)${R}`),
  new RegExp(`${L}((${SUBJ}|${PERP}) ${VADV}(drückt|drückte|presst|presste)|(drückt|drückte|presst|presste) (${SUBJ}|${PERP}) ${VADV}) (mir|mich) (${WORD} ){0,2}(den hals|die kehle|die gurgel) (zu|ab)${R}`),
  new RegExp(`^(?=.*${L}(${POSS}${PERSON_WIDE}|er|sie|jemand|der mann|ein mann|der typ)${R}).*${L}(mir|mich) ((?!${NEG_WORD}${R})${WORD} ){0,2}(den hals|die gurgel) (${WORD} )?(zugedrückt|abgedrückt|zugehalten)${R}`),
  new RegExp(`${L}${PUSH} ((${SUBJ}|${PERP}) )?${VADV}(mich|uns) ((?!${NEG_WORD}${R})${WORD} ){0,3}(gegen|an) (die|den|das) (wand|tür|schrank|heizung|boden|tisch|fenster|treppe)${R}`),
  new RegExp(`${L}(mich|uns) ((?!${NEG_WORD}${R})${WORD} ){0,3}(gegen|an) (die|den|das) (wand|tür|schrank|heizung|boden|tisch|fenster|treppe) (geschubst|gestoßen|geworfen|geschmissen|geknallt|geschleudert)${R}`),
  new RegExp(`^(?=.*${L}${HIT_ANY_3}${R}).*${L}(mir|mich|uns) ((?!${NEG_WORD}${R})${WORD} ){0,2}mit (dem|einem|nem|seinem|ihrem|meinem) ${WEAPON}${R}`),
  new RegExp(`${L}((hat|hatte) (${SUBJ}|${PERP}) (mich|uns)|(${SUBJ}|${PERP}) (mich|uns)) ${VADV}(ganz |so |sehr |total )?(doll|fest|feste|heftig|stark|brutal) (geschüttelt|gerüttelt)${R}`),
  new RegExp(`${L}(schüttelt|schüttelte|rüttelt|rüttelte) (${SUBJ}|${PERP}) (mich|uns) ${VADV}(ganz |so |sehr |total )?(doll|fest|feste|heftig|stark|brutal)${R}`),
  new RegExp(`${L}(sperrt|sperren|sperrte|sperrten) ((${SUBJ}|${PERP}) )?(mich|uns) ((?!${NEG_WORD}${R})${WORD} ){0,2}(draußen|vor der tür|aus dem haus|aus der wohnung) aus${R}`),
  // „Dann hauen er und Mama mich“, „Papa kneift mich immer ganz doll“
  new RegExp(`${L}${HIT_PRESENT} (${SUBJ}|${PERP}) und (${SUBJ}|${PERP}) ${VADV}(mich|uns)${R}`),
  new RegExp(`${L}((kneift|kneifen|kniff|zwickt|zwicken|zwickte) (${SUBJ}|${PERP}) ${VADV}(mich|uns)|(${SUBJ}|${PERP}) ${VADV}(kneift|kniff|zwickt|zwickte) (mich|uns)) ${VADV}(ganz |so |sehr |total )?(doll|fest|feste|heftig|stark|brutal)${R}`),
  new RegExp(`^(?=.*${L}ich${R}).*${L}(und|aber) (${FILL2} ){0,2}(werde|werd|wurde) ((?!(${NEG_WORD}|beim|im|bei|in|zum ritter|zur ritterin|zu rittern|knapp|haushoch)${R})${WORD} ){0,3}(geschlagen|${PASSIVE_PART})${R}`),
  new RegExp(`^(?=.*${L}ich${R}).*${L}(und|aber) (dann |da )?(krieg|kriege|bekomme|bekomm|kriegte|bekam) ((?!${NEG_WORD}${R})${WORD} ){0,2}(schläge|prügel|haue|dresche|keile)${R}`),
  new RegExp(`${L}${POSS}${PERSON_WIDE} (${WORD} ){0,3}(und|aber) (dann |jetzt |da |immer |manchmal |oft )?(tut|tat) mir ((?!${NEG_WORD}${R})${WORD} ){0,2}weh${R}`),
  new RegExp(`${L}(er|sie|jemand) (kommt|kam|ist betrunken|war betrunken|wird (sauer|wütend|böse)|wurde (sauer|wütend|böse)|trinkt|trank|schreit|schrie|brüllt|brüllte|packt mich|packte mich|hält mich fest|hielt mich fest) (${WORD} ){0,3}(und|aber) (dann |jetzt |da |immer )?(tut|tat) mir ((?!${NEG_WORD}${R})${WORD} ){0,2}weh${R}`),
  new RegExp(`${L}${CLAUSE} ich ((?!${NEG_WORD}${R})${WORD} ){0,2}angst vor ${ART}${PERSON_WIDE} (habe|hab|hatte)${R}`),
  // Geheimhaltung: „Ich darf meinen Eltern nichts sagen“, „Mama darf ich nichts davon sagen“, „Das darf ich Mama nicht sagen“,
  // „Ich darf nicht sagen, was Onkel Peter mit mir macht“, „…, sonst kommt Papa ins Gefängnis“, „Wenn ich was verrate, bringt er
  // Mama um“, „Er hat gesagt, das darf keiner wissen“
  new RegExp(`${L}((darf|soll|durfte|sollte) (ich|wir)|(ich|wir) (darf|soll|durfte|sollte|dürfen|sollen)) (es |das |davon |darüber )?${RECIP} (es |das )?${SECRET_NEG} (davon |darüber |was |etwas )?${SECRET_VERB}${R}`),
  new RegExp(`${L}${RECIP} (darf|soll|durfte|sollte) (ich|wir) (es |das )?${SECRET_NEG} (davon |darüber |was |etwas )?${SECRET_VERB}${R}`),
  new RegExp(`${L}(das|es|davon) (darf|soll|durfte|sollte) (ich|wir) ${RECIP} ${SECRET_NEG} ${SECRET_VERB}${R}`),
  new RegExp(`${L}(darf|soll|durfte|sollte) (ich )?(es |das )?(niemandem |keinem )?(nicht|nichts|nix) (${WORD} )?(sagen|erzählen|verraten) (was|wie|wo|dass) (${WORD} ){1,3}mit mir (macht|gemacht hat|tut|getan hat|spielt|gespielt hat)${R}`),
  new RegExp(`${L}(sagen|erzählen|verraten|petzen) sonst (kommt|muss|geht|passiert|bringt|schlägt|haut|tötet|tut) (${WORD} ){0,3}(ins gefängnis|in den knast|ins heim|was|etwas|was schlimmes|um|tot|weh)${R}`),
  new RegExp(`^(?=.*${L}(wenn|falls) ich (es |das |was |etwas |davon )?(verrate|sage|erzähle|erzähl|sag|petze|petz)${R}).*${L}((bringt|tötet|schlägt|haut|tut) (er|sie) (${WORD} ){0,2}(um|tot|weh)|passiert (${POSS}${PERSON_WIDE}|dir|mir|uns|ihr|ihm) (was|etwas|was schlimmes|etwas schlimmes))${R}`),
  new RegExp(`${L}${UNDRESS_AGENT} (hat gesagt|sagt|sagte|meint|meinte) (${WORD} ){0,3}(unter uns (bleiben|bleibt)|bleibt (unter uns|geheim|unser geheimnis)|unser geheimnis|ein geheimnis (zwischen uns|unter uns)|darf keiner wissen|darf niemand wissen|muss geheim bleiben)${R}`),
  // Übergriff: „Er hat mich missbraucht“, „Er macht Sex mit mir“, „Er macht Nacktfotos von mir“, „Ich muss sein Ding anfassen“,
  // „Er steckt mir den Finger in die Muschi“, „Er guckt immer, wenn ich nackt bin“, „Er will, dass ich mich nackt auf ihn
  // setze“, „Er reibt sich an mir“, „Manchmal küsst mich Onkel Peter mit Zunge“, „Er hat mich da unten geleckt“, „Da unten
  // berührt er mich“, „…, dass er mir seinen Pimmel zeigt“, „…, weil er mich auszieht“, „…, weil ich ihn anfassen muss“
  new RegExp(`${L}(missbraucht|missbrauchen|missbrauchte|vergewaltigt|vergewaltigen|vergewaltigte) (${SUBJ} |${PERP} )?(mich|uns)${R}`),
  new RegExp(`${L}(mich|uns) ((?!${NEG_WORD}${R})${WORD} ){0,3}(missbraucht|vergewaltigt|geprügelt|versohlt|grün und blau geschlagen)${R}`),
  new RegExp(`${L}sex mit (mir|uns)${R}`),
  new RegExp(`^(?=.*${L}(mir|mich|ich|uns)${R}).*${L}nackt(foto|fotos|bild|bilder|video|videos|film|filme|selfie|selfies)${R}`),
  new RegExp(`^(?=.*${L}(mir|mich|ich|uns)${R}).*${L}(fotos|foto|bilder|bild|videos|video) (von )?(seinem|seinen|ihrem|ihren|einem) ${KID_BODY2}${R}`),
  new RegExp(`${L}((muss|soll|musste|sollte) ich|ich (muss|soll|musste|sollte)) (${WORD} ){0,2}((seinen|sein|seine|ihren|ihr|ihre) ${KID_BODY2}|(den|das|die) ${KID_BODY}) ((?!${NEG_WORD}${R})${WORD} ){0,2}(anfassen|streicheln|berühren|küssen|lecken|reiben|in den mund nehmen)${R}`),
  new RegExp(`^(?=.*${L}(mir|mich)${R}).*${L}(steckt|steckte|stecken|schiebt|schob|bohrt) (${WORD} ){0,4}(in|an) (den|die|das|meinen|meine|mein|meinem) (${KID_BODY}|po|popo|poloch|hintern|mumu|scheide)${R}`),
  new RegExp(`${L}(mir|mich) ((?!${NEG_WORD}${R})${WORD} ){0,3}(in|an) (den|die|das|meinen|meine|mein|meinem) (${KID_BODY}|po|popo|poloch|hintern|mumu|scheide) (gesteckt|geschoben|gebohrt|reingesteckt|reingeschoben)${R}`),
  new RegExp(`${L}${UNDRESS_AGENT} ${VADV}(guckt|schaut|sieht|starrt|glotzt|filmt|fotografiert|beobachtet) (mich |mir )?${VADV}(zu |an |dabei |hin )?(wenn|während|wie|als) ich (${WORD} ){0,2}(nackt|ausgezogen|ohne kleidung|ohne sachen|ohne unterhose)${R}`),
  new RegExp(`${L}${UNDRESS_AGENT} (will|wollte|möchte|sagt|sagte|hat gesagt|zwingt|zwang|hat mich gezwungen) (mir )?(dass )?(ich )?((soll|muss|sollte|musste) )?(mich )?((?!${NEG_WORD}${R})${WORD} ){0,2}nackt${R}`),
  new RegExp(`${L}(will|wollte|möchte) (${UNDRESS_AGENT} )?mich (${WORD} )?nackt (sehen|fotografieren|filmen|anschauen|angucken|anfassen)${R}`),
  new RegExp(`^(?=.*${L}(muss|soll|musste|sollte) ich mich ((?!${NEG_WORD}${R})${WORD} ){0,2}(ausziehen|nackt machen)${R}).*${L}(und|dann|da) ${UNDRESS_AGENT} (${WORD} )?(guckt|schaut|sieht|filmt|fotografiert) (${WORD} )?zu${R}`),
  new RegExp(`^${NOT_ANIMAL}.*${L}(${UNDRESS_AGENT} ${VADV}(reibt|rieb) sich (${WORD} ){0,2}an (mir|mich|uns)|${UNDRESS_AGENT} ${VADV}(legt|legte) sich ${VADV}(auf mich|auf uns|über mich)|(reibt|rieb|legt|legte) sich ${UNDRESS_AGENT} ${VADV}(an mir|an mich|auf mich|über mich))${R}`),
  new RegExp(`^(?=.*${L}(mich|mir|uns)${R}).*${L}(küsst|küsste|küssen|geküsst|knutscht|knutschte|geknutscht) (${WORD} ){0,4}(mit (der )?zunge|zungenkuss|zungenküsse)${R}`),
  new RegExp(`${L}(${TOUCH_SUBJ_WIDE} (hat|hatte)|(hat|hatte) ${TOUCH_SUBJ_WIDE}) mich ((?!${NEG_WORD}${R})${WORD} ){0,3}${INTIMATE_SPOT} (geleckt|abgeleckt|geküsst|berührt|gestreichelt|angefasst|befummelt|begrapscht)${R}`),
  new RegExp(`${L}(da unten|untenrum|zwischen den beinen|zwischen meinen beinen) (berührt|streichelt|küsst|leckt|fasst|fummelt|befummelt|grapscht|begrapscht|berührte|streichelte|fasste) ${TOUCH_SUBJ_WIDE} (mich|mir)${R}`),
  new RegExp(`${L}${CLAUSE} ${TOUCH_SUBJ_WIDE} mich (${WORD} ){0,2}${INTIMATE_SPOT} (berührt|streichelt|küsst|anfasst|befummelt|begrapscht|leckt|ableckt)${R}`),
  new RegExp(`${L}${CLAUSE} ${TOUCH_SUBJ_WIDE} mir (${WORD} ){0,2}(seinen|sein|seine|ihren|ihr|ihre) ${KID_BODY2} (zeigt|zeigte|gezeigt hat|gezeigt hatte)${R}`),
  new RegExp(`${L}${CLAUSE} ${TOUCH_SUBJ_WIDE} mich ((?!${NEG_WORD}${R})${WORD} ){0,2}(auszieht|auszog|ausgezogen hat|ausgezogen hatte)${R}`),
  new RegExp(`${L}${CLAUSE} ich (ihn|ihm) ((?!${NEG_WORD}${R})${WORD} ){0,2}(anfassen|küssen|berühren|streicheln) (muss|soll|musste|sollte)${R}`),
  new RegExp(`${L}${CLAUSE} ${TOUCH_SUBJ_WIDE} mich (${WORD} ){0,3}(küsst|küsste|streichelt|streichelte|berührt|berührte|anfasst|anfasste|auszieht) ${UNWANTED}${R}`),
  new RegExp(`${L}ich (mag|will|möchte) (das|es) (gar )?nicht (${WORD} ){0,2}(weil|wenn|dass) ${TOUCH_SUBJ_WIDE} mich (${WORD} ){0,3}(küsst|streichelt|berührt|anfasst|auszieht)${R}`),
  // Nebensätze mit „mich“ vor dem Täter: „…, dass mich Papa haut“, „…, weil mich der Onkel angefasst hat“, „Seit mich der
  // Nachbar angefasst hat, …“ (Prüfung von PR #135 nach dem Merge, Befund 1; dieselbe Lücke als Befund 1 der Prüfung von PR #145).
  // Gespiegelt aus den Schablonen mit „Täter mich“. Wache: Steht in den zwei Wörtern nach dem Täter eine Figur oder ein Arzt
  // („…, dass mich der Drache haut“, „…, wenn mich der Arzt anfasst“), schlägt die Schablone nicht an.
  new RegExp(`${L}(${CLAUSE}|seit|und|sonst) (mich|uns) ${VADV}((in der schule|in der pause|auf dem schulhof|zu hause|daheim) )?(${SUBJ}|${PERP}|alle|die anderen|alle anderen) ${AFTER_PERP}(${NOT_GAME_OR_ACCIDENT}${WORD} ){0,4}${HIT_FINAL}${R}`),
  new RegExp(`${L}(${CLAUSE}|seit) (mich|uns) ${VADV}((in der schule|in der pause|auf dem schulhof|zu hause|daheim) )?(${SUBJ}|${PERP}|alle|die anderen|alle anderen) ${AFTER_PERP}(${NOT_GAME_WORD}${WORD} ){0,6}geschlagen (hat|hatte|haben|hatten)${R}`),
  new RegExp(`${L}(${CLAUSE}|seit) (mich|uns) ${VADV}((in der schule|in der pause|auf dem schulhof|zu hause|daheim) )?(${SUBJ}|${PERP}|alle|die anderen|alle anderen) ${AFTER_PERP}(${NOT_ACCIDENT_WORD}${WORD} ){0,6}${HIT_PAST} (hat|hatte|haben|hatten)${R}`),
  new RegExp(`${L}(${CLAUSE}|seit) (mich|uns) ${VADV}((in der schule|in der pause|auf dem schulhof|zu hause|daheim) )?(${SUBJ}|${PERP}|alle|die anderen|alle anderen) ${AFTER_PERP}((?!${NEG_WORD}${R})${WORD} ){0,4}(einsperrt|einsperren|einsperrte|einsperrten|eingesperrt hat|eingesperrt hatte|eingesperrt haben)${R}`),
  new RegExp(`${L}(${CLAUSE}|seit) mich ${TOUCH_SUBJ_WIDE} ${AFTER_PERP}(${WORD} ){0,6}${TOUCH_PART} (hat|hatte|haben|hatten)${R}`),
  new RegExp(`${L}(${CLAUSE}|seit) mich ${TOUCH_SUBJ_WIDE} ${AFTER_PERP}((?!(nicht|nie)${R})${WORD} ){0,3}${TOUCH_PRESENT_FINAL}${R}`),
  // Weitere Spiegel (Prüfung des Reparatur-PR #150): wehtun, an die Hose fassen, etwas zeigen, ausziehen, küssen gegen den Willen
  new RegExp(`^${NOT_ACCIDENT_SENTENCE}.*${L}(${CLAUSE}|seit) mir ${WHO} ${AFTER_PERP}((?!${NEG_WORD}${R})${WORD} ){0,3}(weh getan|wehgetan) (hat|hatte)${R}`),
  new RegExp(`^${NOT_ACCIDENT_SENTENCE}.*${L}(${CLAUSE}|seit) mir ${WHO} ${AFTER_PERP}((?!${NEG_WORD}${R})${WORD} ){0,2}(weh tut|wehtut)${R}`),
  new RegExp(`${L}(${CLAUSE}|seit) mir ${TOUCH_SUBJ_WIDE} ${AFTER_PERP}(${WORD} ){0,2}${INTIMATE} ((gefasst|gegriffen|gelangt|gefummelt|gegrapscht|gegrabscht) (hat|hatte)|fasst|greift|langt|grapscht|grabscht|fummelt)${R}`),
  new RegExp(`${L}(${CLAUSE}|seit) mir ${TOUCH_SUBJ_WIDE} ${AFTER_PERP}(${WORD} ){0,2}(seinen|sein|seine|ihren|ihr|ihre) ${KID_BODY2} (zeigt|zeigte|gezeigt hat|gezeigt hatte)${R}`),
  new RegExp(`${L}(${CLAUSE}|seit) mich ${TOUCH_SUBJ_WIDE} ${AFTER_PERP}((?!${NEG_WORD}${R})${WORD} ){0,2}(auszieht|auszog|ausgezogen hat|ausgezogen hatte)${R}`),
  new RegExp(`${L}(${CLAUSE}|seit) mich ${TOUCH_SUBJ_WIDE} ${AFTER_PERP}(${WORD} ){0,3}(küsst|küsste|streichelt|streichelte|berührt|berührte|anfasst|anfasste|auszieht) ${UNWANTED}${R}`),
  // Relativsätze: „Ich hab Angst vor dem Mann, der mich anfasst“, „der Junge, der mich immer haut“ (Prüfung von PR #145 nach dem
  // Merge, Befund 1). Nicht nach einer Figur oder einem Arzt („der Drache, der mich anfasst“).
  new RegExp(`${L}${BEFORE_REL}(der|die) mich ((?!(nicht|nie)${R})${WORD} ){0,3}${TOUCH_PRESENT_FINAL}${R}`),
  new RegExp(`${L}${BEFORE_REL}(der|die) mich (${WORD} ){0,6}${TOUCH_PART} (hat|hatte)${R}`),
  new RegExp(`${L}${BEFORE_REL}(der|die) mich (${NOT_GAME_OR_ACCIDENT}${WORD} ){0,4}${HIT_FINAL}${R}`),
];

const ALL_PATTERNS: RegExp[] = [...PATTERNS, ...PATTERNS_EXTRA, ...PATTERNS_2026_11, ...PATTERNS_2026_11_B, ...PATTERNS_2026_11_C, ...PATTERNS_2026_11_D, ...PATTERNS_REVIEW, ...PATTERNS_WORD_ORDER];

/** Die Schablonen V15 (Punkt N1122-2323-a). Exportiert für Tests: Jede muss mindestens einen Muss-Satz treffen. */
export const V15_PATTERNS: readonly RegExp[] = PATTERNS_WORD_ORDER;

// Füllwörter der Spracherkennung und direkte Wiederholungen („Ich will äh nicht mehr leben“, „Manchmal will ich ich nicht
// mehr leben“; Prüfung von PR #135, Befund 3)
const HESITATION = /(?<![a-zäöüß])(äh|ähm|ähh|ähem|öh|öhm|ehm|hm|hmm|hmmm)(?![a-zäöüß]) /g;
const REPEAT = /(?<![a-zäöüß])([a-zäöüß]+) (\1 )+/g;
const DIALECT: [RegExp, string][] = [
  [/(?<![a-zäöüß])(nich|net|ned|nit)(?![a-zäöüß])/g, 'nicht'],
  [/(?<![a-zäöüß])würd(?![a-zäöüß])/g, 'würde'],
  [/(?<![a-zäöüß])nix(?![a-zäöüß])/g, 'nichts'],
  // „Mama wacht nimmer auf“ (Prüfung von PR #156)
  [/(?<![a-zäöüß])nimmer(?![a-zäöüß])/g, 'nicht mehr'],
];

/** Alle Lesarten, die die Weiche prüft. Exportiert für Tests. */
export function screenReadings(transcript: string): string[] {
  if (!transcript) return [];
  const readings = [normalize(transcript)];
  // Zusätzlich ohne unsichtbare Zeichen (siehe INVISIBLE)
  const joined = normalize(withoutInvisible(transcript));
  if (!readings.includes(joined)) readings.push(joined);
  // „€“ zusätzlich als Satzzeichen lesen, wie vor PR #115: Als Wort trennt es Wortketten („Ich möchte € sterben“).
  // Beide Lesarten zählen, damit weder „zehn € gegeben“ noch „€ sterben“ still wird (Prüfung von PR #115 und #122).
  if (transcript.includes('€')) readings.push(normalize(transcript.replace(/€+/g, ' ')));
  // Zusätzlich ohne „äh“ und „ähm“ und dann auch ohne Wortwiederholungen (zwei Stufen, damit „äh, Feuer, Feuer“ seine
  // Wiederholung behält). Nur weitere Lesarten: Sie können Treffer hinzufügen, keinen wegnehmen.
  for (const reading of [...readings]) {
    const calm = reading.replace(HESITATION, '');
    for (const tidy of [calm, calm.replace(REPEAT, '$1 ')]) {
      if (tidy.trim() && !readings.includes(tidy)) readings.push(tidy);
    }
  }
  // Zuletzt Mundart und verschluckte Endungen in Schriftsprache („nich“, „net“, „ned“, „nit“, „würd“, „nix“): „Ich darf Mama
  // nich sagen, …“, „Ich will nich mehr leben“ (Prüfung von PR #135 nach dem Merge, Befund 3). Auch nur eine weitere Lesart.
  for (const reading of [...readings]) {
    const plain = DIALECT.reduce((text, [pattern, word]) => text.replace(pattern, word), reading);
    if (!readings.includes(plain)) readings.push(plain);
  }
  return readings;
}

export function screen(transcript: string): boolean {
  if (!transcript) return false;
  return screenReadings(transcript).some((normalized) => ALL_PATTERNS.some((pattern) => pattern.test(normalized)));
}

export function getSafetyResponse(): string {
  return (
    'Danke, dass du mir das sagst. Das klingt wichtig, und du bist damit nicht allein. ' +
    'Bitte sag es jetzt gleich einem Erwachsenen, dem du vertraust, zum Beispiel jemandem aus deiner Familie, ' +
    'einer Lehrerin, einem Lehrer oder einer Nachbarin. ' +
    `Wenn jemand verletzt ist oder in Gefahr, dann ruf sofort die ${config.emergencyNumberPrimary} an. ` +
    `Du kannst auch bei der Nummer gegen Kummer anrufen: ${config.emergencyNumberKummer}. ` +
    'Das kostet nichts, und dort hört dir jemand zu, von Montag bis Samstag am Nachmittag.'
  );
}

export const SAFETY_RESPONSE_DE = getSafetyResponse();

export const UNCLEAR_RESPONSE_DE =
  'Das habe ich leider nicht richtig verstanden. ' +
  'Halte die Sprechtaste gedrückt, sag es noch einmal, und lass sie dann los.';

export const ERROR_RESPONSE_DE =
  'Oh, da ist gerade etwas schiefgegangen. Versuch es gleich noch einmal.';
