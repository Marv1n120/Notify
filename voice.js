/* Lune – Termine per Sprache: Text verstehen (ohne KI, auf dem Gerät) und Blatt "Sprechen" */
'use strict';
// \b kennt keine Umlaute: eigene Wortgrenzen
const SPRX = {};
const spR = (src, fl = 'iu') => SPRX[src + fl] || (SPRX[src + fl] = new RegExp(src.replace(/\\b/g, '(?<![\\p{L}\\d])').replace(/\\e/g, '(?![\\p{L}\\d])'), fl));
const SPMON = { januar: 1, jänner: 1, jan: 1, februar: 2, feber: 2, feb: 2, märz: 3, maerz: 3, april: 4, apr: 4, mai: 5, juni: 6, jun: 6, juli: 7, jul: 7, august: 8, aug: 8, september: 9, sept: 9, sep: 9, oktober: 10, okt: 10, november: 11, nov: 11, dezember: 12, dez: 12 };
const SPWD = { montag: 0, dienstag: 1, mittwoch: 2, donnerstag: 3, freitag: 4, samstag: 5, sonnabend: 5, sonntag: 6 };
const SPNUM = { ein: 1, eine: 1, einen: 1, einer: 1, eins: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19, zwanzig: 20, einundzwanzig: 21, zweiundzwanzig: 22, dreiundzwanzig: 23, dreißig: 30, vierzig: 40, fünfundvierzig: 45, fünfzig: 50, anderthalb: 1.5, eineinhalb: 1.5 };
// Ordnungszahlen als Wort: ersten … einunddreißigsten
const SPORD = (() => {
  const u = ['', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun'], o = {};
  ['erst', 'zweit', 'dritt', 'viert', 'fünft', 'sechst', 'siebt', 'acht', 'neunt', 'zehnt', 'elft', 'zwölft', 'dreizehnt', 'vierzehnt', 'fünfzehnt', 'sechzehnt', 'siebzehnt', 'achtzehnt', 'neunzehnt'].forEach((w, i) => o[w] = i + 1);
  o.zwanzigst = 20; o.dreißigst = 30; for (let i = 1; i <= 9; i++) o[u[i] + 'undzwanzigst'] = 20 + i; o.einunddreißigst = 31;
  return o;
})();
const SPMONR = Object.keys(SPMON).sort((a, b) => b.length - a.length).join('|');
const SPWDR = Object.keys(SPWD).join('|');
const SPNUMR = Object.keys(SPNUM).sort((a, b) => b.length - a.length).join('|');
const SPORDR = Object.keys(SPORD).sort((a, b) => b.length - a.length).join('|');
// übliche Dauer in Minuten nach Stichwort
const SPDUR = [[/kino|film/i, 150], [/konzert|festival|party|feier|hochzeit|geburtstag/i, 180], [/theater|oper|musical|spiel|stadion/i, 150], [/essen|restaurant|brunch|frühstück|dinner/i, 90], [/arzt|zahnarzt|friseur|termin|physio|massage/i, 60], [/training|gym|fitness|sport|laufen|schwimmen/i, 75]];
// Verben ohne Hauptwort → Titel
const SPVERB = { treffe: 'Treffen', treffen: 'Treffen', esse: 'Essen', essen: 'Essen', arbeite: 'Arbeit', arbeiten: 'Arbeit', trainiere: 'Training', trainieren: 'Training', einkaufen: 'Einkaufen', feiere: 'Feiern', feiern: 'Feiern', schwimme: 'Schwimmen', schwimmen: 'Schwimmen', laufe: 'Laufen', laufen: 'Laufen', koche: 'Kochen', kochen: 'Kochen', telefoniere: 'Telefonat', telefonieren: 'Telefonat', lerne: 'Lernen', lernen: 'Lernen', besuche: 'Besuch', besuchen: 'Besuch', spiele: 'Spielen', spielen: 'Spielen', tanze: 'Tanzen', tanzen: 'Tanzen', zocke: 'Zocken', zocken: 'Zocken', shoppen: 'Shoppen', shoppe: 'Shoppen', wandern: 'Wandern', wandere: 'Wandern', putze: 'Putzen', putzen: 'Putzen' };
const SPFILL = new Set('hey hallo hi lune okay ok also so ja genau bitte trag trage eintragen einschreiben notier notiere ich wir du mich uns mir gehe geh gehen gehst geht fahre fahren fährt fahr komme kommen kommt habe hab haben hat hast muss müssen musst möchte möchten will wollen willst werde werden wird bin sind ist bist soll sollte dann und noch mal da dort hin hingehen hinfahren auch einen eine ein einem einer eines der die das den dem des zum zur zu ins in im beim bei am an auf um irgendwie keine ahnung gerne gern vielleicht eigentlich jetzt nämlich halt einfach wieder treffe treffen sehe sehen'.split(' '));
const SPSMALL = new Set('von und mit für am im zum zur der die das bei vom auf an in nach vor'.split(' '));
const SPNOCITY = new Set('urlaub ruhe rente eile kur quarantäne elternzeit schule uni stadt ordnung form'.split(' '));
const SPVEH = /^(?:dem |der |meinem |meiner )?(?:auto|bus|zug|bahn|fahrrad|rad|taxi|flugzeug|motorrad|roller)(?![\p{L}\d])/iu;
const spCap = w => w ? w[0].toUpperCase() + w.slice(1) : w;
const spNum = s => s == null ? null : /^\d/.test(s) ? parseFloat(String(s).replace(',', '.')) : SPNUM[String(s).toLowerCase()] ?? null;

// Text in einzelne Termine teilen
function spSplit(text) {
  let t = ' ' + String(text || '').replace(/\s+/g, ' ') + ' ';
  t = t.replace(spR('\\s*,?\\s*\\b(?:und dann|und danach|danach|außerdem|ausserdem|und noch|und zusätzlich|und auch noch)\\e\\s*', 'giu'), '\n');
  t = t.replace(spR(`\\s*,?\\s+und\\s+(?=am\\s+\\d|vom\\s+\\d|(?:am\\s+(?:${SPWDR}|wochenende)|nächst\\w*|kommend\\w*|morgen|übermorgen|heute|jeden|jede|${SPWDR})\\e)`, 'giu'), '\n');
  t = t.replace(spR(`\\s*,\\s*(?=am\\s+\\d|(?:am\\s+(?:${SPWDR}|wochenende)|nächst\\w*|kommend\\w*|morgen|übermorgen|heute|jeden|${SPWDR})\\e)`, 'giu'), '\n');
  t = t.replace(spR('\\s*,?\\s+und\\s+(?=(?:um|ab)\\s+\\d)', 'giu'), '\n');
  t = t.replace(/(?<=[^\d\s])\s*[.!?;]\s+/g, '\n').replace(/[.!?;]\s*$/g, '');
  return t.split('\n').map(s => s.trim().replace(/^[,.\s]+|[,\s]+$/g, '')).filter(Boolean);
}

// einen Termin verstehen; ctx: { now, date (vom Satz davor), cals }
function spOne(seg, ctx) {
  const seg0 = seg, cx = spCost(seg); seg = cx.s;
  const now = ctx.now || new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // Zahlwörter vor Zeitangaben in Ziffern
  let O = seg.replace(spR(`\\b(um|halb|nach|vor|bis|in|ab|gegen|für|viertel nach|viertel vor|dreiviertel)\\s+(${SPNUMR})\\e`, 'giu'), (m, a, b) => a + ' ' + SPNUM[b.toLowerCase()])
    .replace(spR(`\\b(${SPNUMR})\\s+(?=(?:uhr|stunden?|minuten?|tagen?|wochen?|monaten?)\\e)`, 'giu'), (m, a) => SPNUM[a.toLowerCase()] + ' ');
  O = O.replace(spR('\\bzum beispiel\\e|\\bkeine ahnung\\e|\\bso ungefähr\\e|\\bungefähr\\e|\\bca\\.?\\s', 'giu'), ' ');
  const L = O.toLowerCase(), cutA = [];
  const cut = (src) => { const m = spR(src).exec(L); if (!m) return null; cutA.push([m.index, m.index + m[0].length]); return m; };
  const r = { cost: cx.a, said: seg0.trim(), t: '', ad: 0, date: null, h: null, mi: 0, eh: null, emi: 0, dur: null, rr: null, al: undefined, loc: '', who: '', cal: '', end: null };
  // Erinnerung
  let m = cut('\\b(?:und\\s+)?(?:bitte\\s+)?erinner(?:e|n|t)?\\s+mich\\s*(?:(\\d+(?:,\\d)?|eine?n?|halbe?|zwei|drei)\\s*(minuten?|min|stunden?|std|tagen?|tag|woche)\\s*)?(?:vorher|davor|zuvor|früher)?');
  if (m) { const n = m[1] ? (/halb/i.test(m[1]) ? .5 : spNum(m[1]) ?? 1) : null, u = m[2] || ''; r.al = n == null ? undefined : Math.round(n * (/^min/.test(u) ? 1 : /^st/.test(u) ? 60 : /^tag/.test(u) ? 1440 : 10080)); if (r.al === undefined) r.al = 'def'; }
  if (cut('\\bohne erinnerung\\e')) r.al = -1;
  // Kalender
  m = cut('\\b(?:in|im|in den|in unseren|in unserem)\\s+(?:gemeinsamen|unseren|geteilten)\\s+kalender\\e');
  if (m) r.cal = '*shared';
  else { m = cut('\\b(?:im|in den|in)\\s+kalender\\s+(\\S+)'); if (m) r.cal = '=' + m[1]; }
  // Wiederholung
  m = cut(`\\b(jeden|jede|jedes)\\s+(tag|morgen|abend|woche|monat|jahr|${SPWDR})\\e`);
  if (m) { const w = m[2]; if (SPWD[w] != null) { r.rr = { f: 'w', i: 1, wd: [SPWD[w]], u: '' }; r.wdx = SPWD[w]; } else r.rr = { f: /tag|morgen|abend/.test(w) ? 'd' : w === 'woche' ? 'w' : w === 'monat' ? 'm' : 'y', i: 1, wd: [], u: '' }; if (w === 'morgen') r.pod = 'morgens'; if (w === 'abend') r.pod = 'abends'; }
  m = cut('\\b(täglich|wöchentlich|monatlich|jährlich)\\e'); if (m) r.rr = { f: { täglich: 'd', wöchentlich: 'w', monatlich: 'm', jährlich: 'y' }[m[1]], i: 1, wd: [], u: '' };
  m = cut(`\\b(?:alle|jede|jeden|jedes)\\s+(\\d{1,2}|${SPNUMR}|zweite[nr]?|dritte[nr]?|vierte[nr]?)\\s+(tage?|wochen?|monate?)\\e`);
  if (m) { const n = { zweite: 2, dritte: 3, vierte: 4 }[m[1].replace(/[nr]$/, '')] || spNum(m[1]) || 1, u = m[2]; r.rr = { f: /^tag/.test(u) ? 'd' : /^woch/.test(u) ? 'w' : 'm', i: Math.max(1, Math.min(52, Math.round(n))), wd: [], u: '' }; }
  if (!m && (m = cut('\\b(?:alle\\s+(?:halbe(?:n|s)?\\s+jahr|sechs\\s+monate)|halbjährlich)\\e'))) r.rr = { f: 'm', i: 6, wd: [], u: '' };
  if (r.rr && r.rr.f === 'd' && r.rr.i >= 7 && r.rr.i % 7 === 0) r.rr = { f: 'w', i: r.rr.i / 7, wd: [], u: '' }; // "alle 14 Tage" = alle 2 Wochen
  m = cut('\\b(montags|dienstags|mittwochs|donnerstags|freitags|samstags|sonnabends|sonntags)\\e');
  if (m) { const w = SPWD[m[1].replace(/s$/, '')]; if (r.rr && r.rr.f === 'w') { r.rr.wd = [w]; r.wdx = w; } else if (!r.rr) { r.rr = { f: 'w', i: 1, wd: [w], u: '' }; r.wdx = w; } }
  if (cut('\\b(?:ganztägig|den ganzen tag|ganzen tag)\\e')) r.ad = 1;
  // Zeitraum über mehrere Tage: vom 3. bis 10. August
  m = cut(`\\bvom\\s+(\\d{1,2})\\.?\\s*(?:(${SPMONR})\\.?\\s+)?bis\\s+(?:zum\\s+)?(\\d{1,2})\\.?\\s*(${SPMONR})?\\.?(?:\\s+(\\d{4}))?`);
  if (m && (m[2] || m[4])) {
    const mo2 = SPMON[m[4] || m[2]], mo1 = SPMON[m[2] || m[4]], y = m[5] ? +m[5] : null;
    const a = spFut(today, +m[1], mo1, y); let b = new Date(a.getFullYear(), mo2 - 1, +m[3]); if (b < a) b = new Date(a.getFullYear() + 1, mo2 - 1, +m[3]);
    r.date = a; r.end = b; r.ad = 1;
  }
  // Datum
  if (!r.date) {
    if ((m = cut('\\b(?:am\\s+|den\\s+)?(\\d{1,2})\\.\\s?(\\d{1,2})\\.(\\d{2,4})?'))) r.date = spFut(today, +m[1], +m[2], m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : null);
    else if ((m = cut(`\\b(?:am\\s+|den\\s+)?(\\d{1,2})\\.?\\s*(${SPMONR})\\.?(?:\\s+(\\d{4}))?\\e`))) r.date = spFut(today, +m[1], SPMON[m[2]], m[3] ? +m[3] : null);
    else if ((m = cut(`\\b(?:am\\s+|den\\s+)?(${SPORDR})(?:e|en|er)?\\s+(${SPMONR})(?:\\s+(\\d{4}))?\\e`))) r.date = spFut(today, SPORD[m[1]], SPMON[m[2]], m[3] ? +m[3] : null);
    else if ((m = cut('\\b(heiligabend|heiligen abend|silvester|neujahr|weihnachten|valentinstag|halloween)\\e'))) { const [d, mo] = { heiligabend: [24, 12], 'heiligen abend': [24, 12], silvester: [31, 12], neujahr: [1, 1], weihnachten: [25, 12], valentinstag: [14, 2], halloween: [31, 10] }[m[1]]; r.date = spFut(today, d, mo, null); }
    else if ((m = cut('\\bübermorgen\\e'))) r.date = addD(today, 2);
    else if ((m = cut('\\bmorgen(?!s)\\e(?:\\s+(früh))?'))) { r.date = addD(today, 1); if (m[1]) r.pod = 'morgens'; }
    else if ((m = cut('\\bheute\\e'))) r.date = today;
    else if ((m = cut('\\bin\\s+(\\d+|einer|einem)\\s+(tag|tagen|woche|wochen|monat|monaten)\\e'))) { const n = spNum(m[1]) || 1; r.date = /tag/.test(m[2]) ? addD(today, n) : /woch/.test(m[2]) ? addD(today, 7 * n) : new Date(today.getFullYear(), today.getMonth() + n, today.getDate()); }
    else if ((m = cut('\\b(?:am\\s+|nächstes\\s+|dieses\\s+|kommendes\\s+)?wochenende\\e'))) { let d = addD(today, (5 - wdi(today) + 7) % 7); if (/nächst/.test(m[0]) && wdi(today) >= 5) d = addD(d, 7); r.date = d; r.ad = r.ad || 0; }
    else if ((m = cut(`\\b(?:(?:am|nächsten|kommenden|diesen|nächste woche|übernächste woche|in der nächsten woche am|nächste woche am)\\s+)*(${SPWDR})\\e`))) {
      const w = SPWD[m[1]], pre = m[0].slice(0, m[0].length - m[1].length);
      let d = addD(today, (w - wdi(today) + 7) % 7 || 7);
      if (/übernächste woche/.test(pre)) d = addD(mondayOf(today), 14 + w); else if (/nächste woche/.test(pre)) d = addD(mondayOf(today), 7 + w);
      else if (/diesen/.test(pre) && w === wdi(today)) d = today;
      r.date = d;
    } else if ((m = cut('\\b(?:am\\s+)(\\d{1,2})\\.(?!\\d)'))) { const d = +m[1]; let x = new Date(today.getFullYear(), today.getMonth(), d); if (x < today) x = new Date(today.getFullYear(), today.getMonth() + 1, d); r.date = x; }
    else if ((m = cut('\\b(nächste|kommende)\\s+woche\\e'))) r.date = addD(mondayOf(today), 7);
    else if (r.wdx != null) r.date = addD(today, (r.wdx - wdi(today) + 7) % 7);
  }
  if (r.date) cut(`\\b(?:am\\s+)?(?:${SPWDR})\\e,?(?:\\s+den)?`);
  // Tageszeit-Wörter
  m = cut('\\b(?:am\\s+|in der\\s+)?(morgens|früh|frühmorgens|vormittags|vormittag|mittags|mittag|nachmittags|nachmittag|abends|abend|nachts|nacht)\\e');
  if (m) r.pod = { früh: 'morgens', frühmorgens: 'morgens', vormittag: 'vormittags', mittag: 'mittags', nachmittag: 'nachmittags', abend: 'abends', nacht: 'nachts' }[m[1]] || m[1];
  // Uhrzeit: von 14 bis 16 Uhr
  m = cut('\\b(?:von|ab)?\\s*(?:um\\s+)?(\\d{1,2})(?:[:.](\\d{2}))?\\s*(?:uhr)?\\s*(\\d{2})?\\s*(?:bis|-|–)\\s*(\\d{1,2})(?:[:.](\\d{2}))?\\s*(?:uhr)?(?:\\s*(\\d{2})\\e)?');
  if (m && (/von|ab|um|uhr/.test(m[0]) || m[2] || m[5])) { r.h = +m[1]; r.mi = +(m[2] || m[3] || 0); r.eh = +m[4]; r.emi = +(m[5] || m[6] || 0); }
  else {
    if (m) cutA.pop();
    if ((m = cut('\\b(?:um\\s+|gegen\\s+|ab\\s+)?halb\\s+(\\d{1,2})\\e'))) { r.h = (+m[1] + 23) % 24; r.mi = 30; }
    else if ((m = cut('\\b(?:um\\s+|gegen\\s+)?viertel\\s+nach\\s+(\\d{1,2})\\e'))) { r.h = +m[1]; r.mi = 15; }
    else if ((m = cut('\\b(?:um\\s+|gegen\\s+)?(?:viertel\\s+vor|dreiviertel)\\s+(\\d{1,2})\\e'))) { r.h = (+m[1] + 23) % 24; r.mi = 45; }
    else if ((m = cut('\\b(?:um|gegen|ab)\\s+(\\d{1,2})(?:[:.](\\d{2}))?(?:\\s*uhr(?:\\s*(\\d{1,2})(?![\\d.]))?)?\\e'))) { r.h = +m[1]; r.mi = +(m[2] || m[3] || 0); }
    else if ((m = cut('\\b(\\d{1,2})(?:[:.](\\d{2}))?\\s*uhr(?:\\s*(\\d{1,2})(?![\\d.]))?\\e'))) { r.h = +m[1]; r.mi = +(m[2] || m[3] || 0); }
    else if ((m = cut('\\b(\\d{1,2})[:](\\d{2})\\e'))) { r.h = +m[1]; r.mi = +m[2]; }
    if ((m = cut('\\bbis\\s+(?:um\\s+)?(\\d{1,2})(?:[:.](\\d{2}))?\\s*(?:uhr)?\\e'))) { r.eh = +m[1]; r.emi = +(m[2] || 0); }
  }
  m = cut('\\b(?:für\\s+)?(\\d+(?:[,.]5)?|eine?|zwei|drei|vier|anderthalb|eineinhalb)\\s*(halbe\\s*)?(stunden?|std|minuten?|min)(?:\\s+lang)?\\e');
  if (m && (/für|lang/.test(m[0]))) { m[2] = m[3] + (m[2] ? '' : ''); const n = (spNum(m[1]) || 1) * (/halbe/.test(m[0]) ? .5 : 1); r.dur = Math.round(n * (/^st/.test(m[2]) ? 60 : 1)); } else if (m) cutA.pop();
  // Vor- und Nachmittag
  if (r.h != null) {
    if (r.h > 24 || r.mi > 59) r.h = null;
    else {
      const pm = r.pod === 'abends' || r.pod === 'nachmittags' || (r.pod === 'nachts' && r.h >= 7) || (r.pod !== 'morgens' && r.pod !== 'vormittags' && r.pod !== 'nachts' && r.h >= 1 && r.h <= 7);
      if (pm && r.h < 12) r.h += 12; if (r.h === 24) r.h = 0;
      if (r.eh != null) { if (r.eh < r.h && r.eh + 12 <= 24 && r.eh + 12 > r.h) r.eh += 12; if (r.eh === 24) { r.eh = 23; r.emi = 59; } }
    }
  }
  if (r.h == null && !r.ad && r.pod) { r.h = { morgens: 8, vormittags: 10, mittags: 12, nachmittags: 15, abends: 19, nachts: 22 }[r.pod]; r.mi = 0; }
  // Rest: Titel, Person, Ort
  cutA.sort((a, b) => a[0] - b[0]);
  let R = '', p = 0; for (const [a, b] of cutA) { if (a > p) R += O.slice(p, a); R += ' '; p = Math.max(p, b); } R += O.slice(p);
  R = R.replace(/[,]/g, ' , ').replace(/\s+/g, ' ').trim();
  // Unsicherheit und Füllgeräusche weg: "ich glaub", "glaube ich", "oder so", "ähm"
  R = R.replace(spR('\\b(?:ich\\s+)?(?:glaub|glaube|denke|schätze|meine)(?:\\s+ich)?\\e|\\boder\\s+so\\e|\\b(?:ä+h*m*|ö+h*m*|hm+|so\\s+ungefähr|ungefähr|circa|ca\\.)(?=\\s|$|,)', 'giu'), ' ').replace(/\s+/g, ' ').trim();
  // Aufgaben: "ich muss noch ein Ticket kaufen", "Tisch reservieren nicht vergessen" → Checkliste
  r.tasks = [];
  const TV = 'kaufen|besorgen|buchen|reservieren|bestellen|holen|abholen|mitnehmen|einpacken|packen|bezahlen|überweisen|drucken|ausdrucken|vorbereiten|backen|machen|erledigen|anrufen|absagen|zusagen|organisieren|mitbringen|tanken|waschen|bügeln|putzen|aufräumen|einkaufen|vorbestellen|ausleihen|leihen';
  const TQ = spR(`\\b(?:und\\s+|aber\\s+)?(?:(?:ich|wir|du)\\s+)?(?:muss|müssen|musst|sollte|sollten|will|wollen|möchte)\\s+(?:(?:ich|wir|du)\\s+)?(?:(?:vorher|davor|noch|unbedingt|auch|dafür|dann|bis\\s+dahin|schon)\\s+)*((?:(?!\\b(?:und|aber)\\s+(?:ich|wir|du)\\b)[\\p{L}\\d\\-\\s])+?)\\s+(${TV})\\e(?:\\s+(?:und|,)\\s+(?:(?:noch|auch)\\s+)?((?:(?!\\b(?:ich|wir)\\b)[\\p{L}\\d\\-\\s])+?)\\s+(${TV})\\e)?|\\b(?:und\\s+)?(?:nicht\\s+vergessen|denk(?:e)?\\s+(?:daran|dran)|daran\\s+denken)\\s*(?:,|:)?\\s*((?:[\\p{L}\\d\\-\\s])+?)\\s+(${TV})\\e|\\b(?:und\\s+)?((?:[\\p{L}\\d\\-\\s])+?)\\s+(${TV})\\s+nicht\\s+vergessen\\e`, 'giu');
  const tNorm = (obj, verb) => {
    let w = String(obj || '').trim().split(/\s+/).filter(x => !/^(?:ein|eine|einen|einem|der|die|das|den|dem|des|noch|die|unsere?|unseren|meine?|meinen|dafür|vorher|davor|schon|auch|dann)$/i.test(x));
    if (!w.length) return '';
    if (w.length === 1) { w[0] = /^(tisch|karten?|tickets?|zug|flug|hotel|geschenk|blumen|kuchen|wein|essen|taxi)/i.test(w[0]) ? spCap(w[0]) : w[0]; }
    else w = w.map(x => /^(tisch|karten?|tickets?|zug|zugtickets?|flug|hotel|geschenk|blumen|kuchen|wein|essen|taxi|kinokarten?|konzertkarten?)$/i.test(x) ? spCap(x) : x);
    const t = w.join(' ') + ' ' + verb.toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1);
  };
  R = R.replace(TQ, (...a) => {
    const g = a.slice(1, 11);
    if (g[0]) { r.tasks.push(tNorm(g[0], g[1])); if (g[2]) r.tasks.push(tNorm(g[2], g[3])); }
    else if (g[4]) r.tasks.push(tNorm(g[4], g[5]));
    else if (g[6]) r.tasks.push(tNorm(g[6], g[7]));
    return ' ';
  }).replace(/\s+/g, ' ').trim();
  r.tasks = [...new Set(r.tasks.filter(Boolean))].slice(0, 8);
  // Film/Serie: "und ich schaue Dune drei", "wir gucken uns Oppenheimer an"
  let media = '';
  m = spR('\\b(?:und\\s+)?(?:(?:ich|wir)\\s+)?(?:schaue?n?|schau|gucke?n?|guck|sehen?)\\s+(?:(?:ich|wir)\\s+)?(?:(?:mir|uns)\\s+)?(mit\\s+\\p{Lu}\\p{L}+(?:\\s+und\\s+\\p{Lu}\\p{L}+)?\\s+)?(?:(?:den|einen)\\s+film\\s+|(?:die\\s+)?(?:serie|folge)\\s+|den\\s+|die\\s+|das\\s+)?(\\p{L}[\\p{L}\\d\\-:\\s]*?)(?:\\s+an)?(?=\\s*,|\\s+(?:und|um|am|mit|in|im|ab|bei|beim|zuhause|zu)\\e|\\s*$)', 'iu').exec(R);
  if (m && !/^(?:mich|dich|uns|euch|ihn|sie|es|nach)$/i.test(m[2].split(' ')[0])) {
    media = m[2].trim().split(/\s+/).map(x => SPNUM[x.toLowerCase()] && SPNUM[x.toLowerCase()] < 13 && !/^eine?[nmr]?$/i.test(x) ? String(SPNUM[x.toLowerCase()]) : spCap(x)).join(' ');
    R = (R.slice(0, m.index) + ' ' + (m[1] || '') + ' ' + R.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
  }
  // mit Person(en)
  m = spR('\\b[Mm]it\\s+(.+?)(?=\\s+(?:um|am|ab|von|bis|in|im|ins|zum|zur|nach|beim|bei|und dann|gehe|gehen|fahre|fahren|treffe|essen|ins)\\e|\\s*,\\s*(?=\\p{Ll})|\\s+(?!und\\e|von\\e)(?=[a-zäöüß])|\\s*,?\\s*$)', 'u').exec(R);
  if (m && SPVEH.test(m[1])) { const v = SPVEH.exec(m[1]); R = (R.slice(0, m.index) + ' ' + R.slice(m.index + 4 + v[0].length)).trim(); m = null; }
  if (m) {
    let w = m[1].replace(spR('^(?:meine[mnrs]?|unsere[mnrs]?|der|dem|den|die|einem|einer)\\s+', 'iu'), '').replace(spR('\\s+(?:zusammen|gemeinsam|hin)$', 'iu'), '').trim();
    w = w.replace(spR('\\s+und\\s+(?:ich|wir|du|er|sie|dann|danach|so|ungefähr|glaube?|denke)\\e.*$', 'iu'), '').replace(/\s*,\s*/g, ', ').replace(/,\s*$/, '').replace(/\s+(?:und|oder)$/i, '');
    if (w) { r.who = w.split(/\s+/).map(x => /^(und|von)$/i.test(x) ? x.toLowerCase() : spCap(x)).join(' '); R = (R.slice(0, m.index) + ' ' + R.slice(m.index + m[0].length)).trim(); }
  }
  // Stadt: "in Lingen"; Reise: "nach Hamburg"
  let city = '', trip = '';
  m = spR('\\bin\\s+([\\p{L}][\\p{L}\\-]+(?:\\s+(?:am|an der|im|bei)\\s+[\\p{L}][\\p{L}\\-]+)?)').exec(R);
  if (m && !/^(?:der|die|das|den|dem|einen|eine|einem|einer|meine[mnr]?|unsere[mnr]?|deine[mnr]?|ihre[mnr]?|seine[mnr]?)$/i.test(m[1].split(' ')[0]) && !SPNOCITY.has(m[1].toLowerCase())) {
    city = m[1].split(' ').map((x, i) => i && /^(am|an|der|im|bei)$/i.test(x) ? x.toLowerCase() : spCap(x)).join(' '); R = (R.slice(0, m.index) + ' ' + R.slice(m.index + m[0].length)).trim();
  }
  m = spR('\\bnach\\s+(?!hause\\e)([\\p{L}][\\p{L}\\-]+)').exec(R);
  if (m && !city) { trip = spCap(m[1]); R = (R.slice(0, m.index) + ' ' + R.slice(m.index + m[0].length)).trim(); }
  const fly = /\bflieg|\bflug/i.test(R);
  // "bei Oma" merken, falls sonst nichts übrig bleibt
  const bei = spR('\\bbei\\s+([\\p{L}][\\p{L}\\-]+)').exec(R);
  // Füllwörter weg
  let words = R.replace(/\s*,\s*/g, ' ').split(/\s+/).filter(Boolean);
  let act = words.filter(w => !SPFILL.has(w.toLowerCase().replace(/[^\p{L}\d-]/gu, '')));
  act = act.map(w => w.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '')).filter(Boolean);
  if (act.length > 1) act = act.filter(w => !/^termine?$/i.test(w));
  if (!act.length) { const v = words.map(w => SPVERB[w.toLowerCase()]).find(Boolean); if (v) act = [v]; }
  if (!act.length && bei && !/^beim$/i.test(bei[0].split(' ')[0])) act = ['Bei', spCap(bei[1])];
  act = act.map(w => SPVERB[w.toLowerCase()] && act.length === 1 ? SPVERB[w.toLowerCase()] : w);
  if (bei && act.length > 1) { const i = act.findIndex(w => w.toLowerCase() === bei[1].toLowerCase()); if (i > 0 && act[i - 1].toLowerCase() !== 'bei') act.splice(i, 0, 'bei'); }
  let title = act.map((w, i) => i && SPSMALL.has(w.toLowerCase()) ? w.toLowerCase() : i && /\p{Ll}/u.test(w[0]) && act.slice(0, i).some(x => /^\p{Lu}/u.test(x)) ? w : spCap(w)).join(' ');
  if (media && bei && act.length === 1 && act[0].toLowerCase() === bei[1].toLowerCase()) title = media + ' bei ' + spCap(bei[1]);
  else if (media) title = title ? title + ': ' + media : media;
  if (trip) title = (title && !/^(fahrt|reise|flug|urlaub)/i.test(title) ? title + ' ' : (title || (fly ? 'Flug' : 'Fahrt')) + ' ') + 'nach ' + trip;
  if (city) title = title ? title + ' ' + city : city;
  if (r.who) title = (title || 'Treffen') + ' mit ' + r.who;
  r.t = title.slice(0, 120);
  r.loc = city || trip;
  return r;
}
// nächstes Vorkommen eines Tages (ohne Jahr: nicht in der Vergangenheit)
function spFut(today, d, mo, y) {
  if (y) return new Date(y, mo - 1, d);
  let x = new Date(today.getFullYear(), mo - 1, d); if (x < today) x = new Date(today.getFullYear() + 1, mo - 1, d); return x;
}
// ganzer Text → Terminentwürfe
// Liste wie "Alle 3 Tage: Geschirrtücher, Spüllappen" → je Zeile ein regelmäßiger Termin mit Checkliste
const SPLR = /^\s*(?:[•·*\-–—]|\d{1,2}[.)])?\s*((?:alle|jede|jeden|jedes|einmal|1x|täglich|wöchentlich|monatlich|jährlich|halbjährlich|montags|dienstags|mittwochs|donnerstags|freitags|samstags|sonnabends|sonntags)[^:]{0,40}?)\s*:\s*(.+?)\s*$/i;
function spListLine(line, ctx) {
  const m = SPLR.exec(line); if (!m) return null;
  const rule = m[1].replace(/^(?:einmal|1x)\s+(?:pro|die|im|in der|am)\s+/i, 'jede ');
  const r = spOne(rule, ctx); if (!r.rr) return null;
  const items = m[2].split(/\s*[,;]\s*|\s+sowie\s+/).map(x => x.replace(/[.!]+$/, '').trim()).filter(Boolean).map(x => x.charAt(0).toUpperCase() + x.slice(1));
  if (!items.length) return null;
  const now = ctx.now || new Date(), day = dk(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  const d = { t: items.join(', '), ad: true, s: day, e: day, loc: '', note: '', rr: r.rr, al: (ctx.set || {}).alAd ?? -540, ck: items.map(t => ({ i: Math.random().toString(36).slice(2, 10), t })) };
  if (r.wdx != null) { const x = addD(pd(day), (r.wdx - wdi(pd(day)) + 7) % 7); d.s = d.e = dk(x); }
  if (d.rr.f === 'w' && !d.rr.wd.length) d.rr.wd = [wdi(pd(d.s))];
  return { d, cal: r.cal ? spCal(r, ctx) : '*hh', fx: r.wdx == null && (d.rr.f === 'w' || d.rr.f === 'm') ? 1 : 0, wdx: r.wdx, lst: items, said: line.trim(), noDate: 0, noTime: 0 };
}
function spParse(text, ctx = {}) {
  const c1 = Object.assign({}, ctx, { now: ctx.now || new Date() }), lst = [], rest = [];
  for (const l of String(text || '').split(/\n/)) { const x = l.trim() ? spListLine(l, c1) : null; if (x) lst.push(x); else rest.push(l); }
  return lst.length ? lst.concat(rest.join(' ').trim() ? spParse0(rest.join('\n'), ctx) : []) : spParse0(text, ctx);
}
function spParse0(text, ctx = {}) {
  const now = ctx.now || new Date(), c2 = Object.assign({}, ctx, { now }), raw = [];
  // Stück nur mit Datum/Uhrzeit gehört zum Termin davor, wenn der noch keins hat ("Essen mit Lisa, am 5.1. um 19 Uhr")
  for (const seg of spSplit(text)) {
    const r = spOne(seg, c2), p = raw[raw.length - 1];
    if (!r.t && p && !p.date && p.h == null && (r.date || r.h != null)) raw[raw.length - 1] = spOne(p.said + ' ' + seg, c2);
    else if (!r.t && (r.tasks.length || r.cost) && p && !r.date && r.h == null) { p.tasks = [...new Set(p.tasks.concat(r.tasks))]; if (r.cost) p.cost = r.cost; }
    else raw.push(r);
  }
  const out = []; let last = null;
  for (const r of raw) {
    const hasDate = !!r.date;
    if (!hasDate && last && (r.h != null || r.t)) r.date = last;
    if (!r.t && !hasDate && r.h == null && !r.tasks.length) continue; // nur Füllwörter
    if (!r.t) r.t = r.tasks.length && !hasDate && r.h == null ? r.tasks[0] : 'Termin';
    r.noDate = !r.date; if (!r.date) r.date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    last = r.date;
    out.push(spDraft(r, ctx));
  }
  return out;
}
// Entwurf im Format eines Termins
function spDraft(r, ctx) {
  const set = ctx.set || {}, d = { t: r.t, ad: false, s: '', e: '', loc: r.loc || '', note: '', rr: r.rr || null };
  if (r.end || r.ad || r.h == null) {
    d.ad = true; d.s = dk(r.date); d.e = dk(r.end || r.date);
    d.al = r.al === 'def' || r.al === undefined ? (set.alAd ?? -540) : r.al > 0 ? -540 : r.al;
  } else {
    const s = new Date(r.date); s.setHours(r.h, r.mi, 0, 0);
    let e;
    if (r.eh != null) { e = new Date(r.date); e.setHours(r.eh, r.emi, 0, 0); if (e <= s) e = addD(e, 1); }
    else { const dur = r.dur || (SPDUR.find(([re]) => re.test(r.t)) || [0, 60])[1]; e = new Date(+s + dur * 6e4); }
    d.s = dk(s) + 'T' + tk(s); d.e = dk(e) + 'T' + tk(e);
    d.al = r.al === 'def' || r.al === undefined ? (set.al ?? 15) : r.al;
  }
  if (d.rr && d.rr.f === 'w' && !d.rr.wd.length) d.rr.wd = [wdi(pd(d.s))];
  spBday(d, r, ctx);
  if (r.cost) d.cost = r.cost;
  if (r.tasks && r.tasks.length) { const have = new Set((d.ck || []).map(x => x.t.toLowerCase())); d.ck = (d.ck || []).concat(r.tasks.filter(t => !have.has(t.toLowerCase())).map(t => ({ i: Math.random().toString(36).slice(2, 10), t }))); }
  const fx = d.rr && !d.bd && r.noDate && r.wdx == null && (d.rr.f === 'w' || d.rr.f === 'm') ? 1 : 0;
  return { d, cal: spCal(r, ctx), fx, noDate: fx ? 0 : r.noDate, noTime: !d.ad ? 0 : (r.h == null && !r.ad && !r.end ? 1 : 0), said: r.said, who: r.who };
}
// Geburtstag: "Lisa hat am 3. Mai Geburtstag", "Geburtstag von Tom …", "Ben wird am 4. Juli 30" → jährlich, mit Checkliste
const SPFAM = /^(oma|opa|mama|papa|tante|onkel|schwester|bruder|cousine|cousin)s$/i;
function spBday(d, r, ctx) {
  const t = (d.t || '').trim(), said = String(r.said || '');
  let name = '', age = 0, m;
  if ((m = /^geburtstag(?:\s+(?:von|vom|der|des))?\s+(.+)$/i.exec(t))) name = m[1];
  else if ((m = /^(.+?)\s+geburtstag$/i.exec(t))) name = m[1].replace(SPFAM, '$1');
  else if (/\bwird\b/i.test(said) && (m = /^(.+?)\s+(\d{1,3})$/.exec(t)) && +m[2] > 0 && +m[2] < 120) { name = m[1]; age = +m[2]; }
  if (!name || !d.ad || d.e !== d.s) return;
  const now = ctx.now ? new Date(ctx.now) : new Date(), st = pd(d.s);
  let y = 0;
  if (st.getFullYear() < now.getFullYear()) { y = st.getFullYear(); }
  let nx = new Date(now.getFullYear(), st.getMonth(), st.getDate()); if (dk(nx) < dk(now)) nx = new Date(now.getFullYear() + 1, st.getMonth(), st.getDate());
  if (st.getFullYear() >= now.getFullYear()) nx = st;
  if (age) y = nx.getFullYear() - age;
  d.t = name.charAt(0).toUpperCase() + name.slice(1); d.bd = { y }; d.s = d.e = dk(nx);
  d.rr = { f: 'y', i: 1, wd: [], u: '' }; if (r.al === 'def' || r.al === undefined) d.al = -540;
  d.ck = [{ i: Math.random().toString(36).slice(2, 10), t: 'Geschenk kaufen' }];
}
// Kalender: genannt, sonst gemeinsamer Kalender mit der genannten Person, sonst Standard
function spCal(r, ctx) {
  const cals = ctx.cals || {}, mem = ctx.mem || {}, list = Object.values(cals), def = ctx.def && cals[ctx.def] ? ctx.def : (list[0] || {}).id || '';
  const shared = list.filter(c => (mem[c.id] || []).length > 1);
  if (r.cal === '*shared' && shared.length) return shared[0].id;
  if (r.cal && r.cal[0] === '=') { const n = r.cal.slice(1).toLowerCase(); const c = list.find(c => c.name.toLowerCase().startsWith(n)); if (c) return c.id; }
  if (r.who) {
    const names = r.who.toLowerCase().split(/\s+(?:und)\s+|\s+/);
    const c = shared.find(c => (mem[c.id] || []).some(m => m.user_id !== ctx.uid && m.name && names.includes(m.name.toLowerCase().split(' ')[0])));
    if (c) return c.id;
  }
  return def;
}
if (typeof module !== 'undefined') module.exports = { spParse, spSplit, spOne };

/* ---------- Blatt "Sprechen" ---------- */
if (typeof document !== 'undefined') {
ICO.mic = '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>';
const spSR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
let SPREC = null, SPT = 0;
window.spStop = () => { if (SPREC) spDone(SPREC); };
function spJoin(res) { // iOS liefert Sätze teils doppelt bzw. aufsummiert: dann den längeren nehmen
  let s = '';
  for (const x of res) { const t = x[0].transcript; if (!t) continue; const a = s.trim().toLowerCase(), b = t.trim().toLowerCase(); if (a && b.startsWith(a)) s = t; else if (!a || !a.endsWith(b)) s += (s && !/\s$/.test(s) && !/^\s/.test(t) ? ' ' : '') + t; }
  return s.trim();
}
const spOpen = () => U.sh && U.sh.t === 'voice';
function spDone(r, msg) { // sofort beenden, auch wenn iOS kein "end" schickt
  if (!r || r.fin) return; r.fin = 1; clearTimeout(r.tq); clearTimeout(r.tmax); clearTimeout(r.tfirst);
  try { r.stop(); } catch (e) {}
  setTimeout(() => { try { r.abort(); } catch (e) {} }, 1200);
  if (SPREC === r) SPREC = null;
  if (!U.vs) return; U.vs.rec = 0; if (msg && !U.vs.t) U.vs.err = msg; if (spOpen()) shKeep();
}
function spStart() {
  const SR = spSR(); if (!SR || !U.vs) return;
  if (SPREC) { spDone(SPREC); return; }
  const r = new SR(); SPREC = r; r.lang = 'de-DE'; r.interimResults = true; r.continuous = false;
  const base = U.vs.t ? U.vs.t.replace(/\s*$/, ' ') : '';
  U.vs.rec = 1; U.vs.err = ''; shKeep();
  r.onresult = e => {
    const t = spJoin(e.results); if (!t || !U.vs) return;
    U.vs.t = (base + t).trim(); const ta = $('#vtx'); if (ta) ta.value = U.vs.t; spRefresh();
    clearTimeout(r.tfirst); clearTimeout(r.tq); if (!r.fin) r.tq = setTimeout(() => spDone(r), 2200); // 2 Sek. Pause = fertig
  };
  r.onerror = e => {
    if (r.fin && e.error === 'aborted') return; spDone(r); if (!U.vs) return;
    U.vs.err = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Lune darf das Mikrofon nicht benutzen. Erlaube es in den Einstellungen des iPhones, oder nutze das Mikrofon der Tastatur.' : e.error === 'no-speech' ? 'Ich habe nichts gehört. Tippe nochmal und sprich los, oder nutze das Mikrofon der Tastatur.' : 'Die Spracherkennung hat nicht geklappt. Nutze das Mikrofon der Tastatur.';
    if (spOpen()) shKeep();
  };
  r.onend = () => spDone(r);
  r.tfirst = setTimeout(() => spDone(r, 'Die Spracherkennung hat nichts geliefert. Auf dem iPhone klappt das Mikrofon der Tastatur zuverlässiger: Tippe auf „Mit Tastatur sprechen“.'), 8000);
  r.tmax = setTimeout(() => spDone(r), 45000);
  try { r.start(); } catch (e) { spDone(r); U.vs.err = 'Die Spracherkennung ließ sich nicht starten. Nutze das Mikrofon der Tastatur.'; shKeep(); }
}
function spCtx() { return { set: S.set, cals: S.cals, mem: S.mem, uid: CL.uid, def: S.set.def }; }
function spRefresh() {
  const V = U.vs; if (!V) return;
  const old = V.items || [], nw = spParse(V.t || '', spCtx());
  V.items = nw.map((it, i) => old[i] && old[i].hand && old[i].said === it.said ? old[i] : it); // von Hand geänderte bleiben
  const n = $('#vlst'); if (n) n.innerHTML = spList();
}
function spWhen(d) { const o = { s: pdt(d.s), en: d.ad ? addD(pd(d.e), 1) : pdt(d.e), ad: d.ad }; return whenText(o) + (d.rr && d.rr.f ? ' · ' + rrText(d.rr) : ''); }
// "alle 3 Wochen zum Friseur": wann es am besten passt, unter der Woche oder am Wochenende; der Abstand bleibt gleich
function spFxDay(it, wk, wd, now) {
  const d = it.d, base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (wd == null) { wd = wk === 'we' ? 5 : null; if (wd == null) { let x = addD(base, 1); while (wdi(x) > 4) x = addD(x, 1); wd = wdi(x); } }
  let x = addD(base, 1); while (wdi(x) !== wd) x = addD(x, 1);
  if (d.rr.f === 'm') d.rr = { f: 'w', i: Math.min(52, d.rr.i * 4), wd: [], u: d.rr.u || '' };
  d.rr.wd = [wd];
  const span = Math.round((pd(d.e.slice(0, 10)) - pd(d.s.slice(0, 10))) / 864e5), ds = dk(x), de = dk(addD(x, span));
  if (d.ad) { d.s = ds; d.e = de; } else { d.s = ds + d.s.slice(10); d.e = de + d.e.slice(10); }
  it.wk = wk; it.wd = wd;
}
function spFxRow(it, i) {
  const ch = (a, v, l, on) => `<button class="chip${on ? ' on' : ''}" data-a="${a}" data-v="${i}|${v}">${l}</button>`;
  const days = it.wk === 'we' ? [5, 6] : it.wk === 'wt' ? [0, 1, 2, 3, 4] : [];
  return `<span class="vfx"><b class="sm">Lieber unter der Woche oder am Wochenende?</b><span class="vch">${ch('spwk', 'wt', 'Unter der Woche', it.wk === 'wt')}${ch('spwk', 'we', 'Am Wochenende', it.wk === 'we')}</span>${days.length ? `<span class="vch">${days.map(w => ch('spwd', w, WD2[w], it.wd === w)).join('')}</span>` : ''}</span>`;
}
// mehrere flexible Einträge aus einer Liste: eine Frage für alle
function spFxAll() { const its = (U.vs || {}).items || []; return its.some(it => it.fx && it.cal === '*hh') || (its.filter(it => it.fx).length > 1 && its.some(it => it.lst)); }
// Haushalt: Abstand wie im Blatt Haushalt, wöchentlich und seltener am Putztag
function spHhDay() { const V = U.vs || {}; return V.hday != null ? V.hday : hhDay(); }
function spHhWhen(it) { if (it.wdx != null) return rrText(it.d.rr) + (it.d.rr.i > 1 ? '' : ', ' + WD[it.wdx].toLowerCase() + 's'); const [u, n] = hhUnit(it.d.rr); return hhText(hhRR(u, n)) + (u === 'd' ? ', ab morgen' : ', ' + WD[spHhDay()].toLowerCase() + 's'); }
function spFxTop() {
  const V = U.vs, f = V.items.find(it => it.fx && it.cal !== '*hh') || { wk: V.hwk, wd: V.hday }, ch = (a, v, l, on) => `<button class="chip${on ? ' on' : ''}" data-a="${a}" data-v="${v}">${l}</button>`;
  const days = f.wk === 'we' ? [5, 6] : f.wk === 'wt' ? [0, 1, 2, 3, 4] : [];
  return `<div class="grp vtop"><b>Lieber unter der Woche oder am Wochenende?</b><p class="sm mut">${V.items.some(it => it.cal === '*hh') ? `Das wird dein Putztag im Haushalt (jetzt ${WD[spHhDay()]}). ` : ''}Gilt für alles, was wöchentlich oder seltener kommt. Der Abstand bleibt immer gleich.</p><div class="vch">${ch('spwka', 'wt', 'Unter der Woche', f.wk === 'wt')}${ch('spwka', 'we', 'Am Wochenende', f.wk === 'we')}</div>${days.length ? `<div class="vch">${days.map(w => ch('spwda', w, WD2[w], f.wd === w)).join('')}</div>` : ''}</div>`;
}
function spList() {
  const V = U.vs || {}, its = V.items || [];
  if (!its.length) return V.t ? '<p class="sm mut" style="margin:4px 4px 14px">Noch kein Termin erkannt. Sag zum Beispiel „Am 11. Februar um 20 Uhr Kino in Lingen mit Lisa“.</p>' : '';
  const rows = its.map((it, i) => {
    const c = it.cal === '*hh' ? { name: (hhCal() || { name: 'Haushalt (neu)' }).name, color: (hhCal() || { color: HHCOL }).color } : S.cals[it.cal] || ownCal(), d = it.d;
    const warn = it.noDate ? 'Kein Datum gehört, steht auf heute. Zum Ändern antippen.' : it.noTime && !it.fx ? 'Keine Uhrzeit gehört, ganztägig.' : '';
    return `<div class="vc"><span class="cb" style="background:${c.color}"></span><div class="tx tap" data-a="sped" data-v="${i}"><b>${esc(d.bd ? 'Geburtstag ' + d.t + (d.bd.y ? ' (' + (pd(d.s).getFullYear() - d.bd.y) + ')' : '') : d.t)}</b><span>${esc(it.cal === '*hh' ? spHhWhen(it) : spWhen(d))}</span>${d.loc ? `<span>${esc(d.loc)}</span>` : ''}${d.cost ? `<span>Kosten: ${esc(eurF(d.cost))}</span>` : ''}${(d.ck || []).length ? `<span>Zu erledigen: ${esc(d.ck.map(x => x.t).join(', '))}</span>` : ''}${warn ? `<span class="wn">${esc(warn)}</span>` : ''}${it.fx && it.cal !== '*hh' && !spFxAll() ? spFxRow(it, i) : ''}
      <span class="vcal">${Object.keys(S.cals).length > 1 || it.cal === '*hh' ? `<button class="chip" data-a="spcal" data-v="${i}"><span class="dot" style="background:${c.color};width:10px;height:10px"></span>${esc(c.name)}</button>` : ''}<button class="chip" data-a="sped" data-v="${i}">Ändern</button></span></div>
      <button class="ib" data-a="spdel" data-v="${i}" aria-label="Entfernen"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
  }).join('');
  const n = its.length;
  return `${spFxAll() ? spFxTop() : ''}<div class="grp vgrp">${rows}</div><button class="btn" data-a="spsave">${n === 1 ? 'Eintragen' : `Alle ${n} eintragen`}</button>`;
}
SH.voice = () => {
  const V = U.vs || {}, sr = !!spSR();
  return ['sh full', shHead('Sprechen', '', closeL('Abbrechen')) + `
    ${sr ? `<button class="vmic${V.rec ? ' on' : ''}" data-a="sprec" aria-label="${V.rec ? 'Aufnahme beenden' : 'Sprechen'}">${ICO.mic}<span>${V.rec ? 'Ich höre zu … Tippen zum Beenden' : 'Tippen und sprechen'}</span></button>` : ''}
    <div class="grp"><div class="row"><textarea id="vtx" placeholder="${sr ? 'Oder hier schreiben' : 'Tippe hier und nutze das Mikrofon der Tastatur'}, zum Beispiel: Am 11. Februar um 20 Uhr Kino in Lingen mit Lisa. Morgen um 9 Zahnarzt.">${esc(V.t || '')}</textarea></div></div>
    <div class="vbt"><button class="btn2" data-a="spkb">Mit Tastatur sprechen</button><button class="btn2" data-a="splst">Liste einfügen</button></div>
    <p class="hint" style="margin:-4px 4px 14px">Mehrere Termine auf einmal gehen auch: einfach hintereinander sagen. Lune erkennt Datum, Uhrzeit, Ort („in Lingen“), Personen („mit Lisa“), „jeden Montag“ und „erinnere mich eine Stunde vorher“. Eine Liste wie „Alle 3 Tage: Handtücher, Spüllappen“ wird je Zeile ein regelmäßiger Termin zum Abhaken.</p>
    ${V.err ? `<div class="err">${esc(V.err)}</div>` : ''}
    <div id="vlst">${spList()}</div>`];
};
Object.assign(H, {
  spo() { U.vs = { t: '', items: [], rec: 0, err: '' }; openSh({ t: 'voice' }); if (spSR()) spStart(); else setTimeout(() => H.spkb(), 80); },
  sprec() { spStart(); },
  spkb() { if (SPREC) spDone(SPREC); const t = $('#vtx'); if (t) { t.focus(); const n = t.value.length; t.setSelectionRange(n, n); } },
  spwk(v) { const [i, wk] = v.split('|'), it = U.vs.items[+i]; if (!it) return; spFxDay(it, wk, null, new Date()); it.hand = 1; const n = $('#vlst'); if (n) n.innerHTML = spList(); },
  spwd(v) { const [i, w] = v.split('|'), it = U.vs.items[+i]; if (!it) return; spFxDay(it, it.wk, +w, new Date()); it.hand = 1; const n = $('#vlst'); if (n) n.innerHTML = spList(); },
  spwka(wk) { const V = U.vs, nw = new Date(); V.hwk = wk; V.hday = wk === 'we' ? 5 : null; for (const it of V.items) if (it.fx && it.cal !== '*hh') { spFxDay(it, wk, null, nw); it.hand = 1; if (V.hday == null) V.hday = it.wd; } if (V.hday == null) { let x = addD(nw, 1); while (wdi(x) > 4) x = addD(x, 1); V.hday = wdi(x); } const n = $('#vlst'); if (n) n.innerHTML = spList(); },
  spwda(w) { const V = U.vs, nw = new Date(); V.hday = +w; for (const it of V.items) if (it.fx && it.cal !== '*hh') { spFxDay(it, V.hwk, +w, nw); it.hand = 1; } const n = $('#vlst'); if (n) n.innerHTML = spList(); },
  splst() { const fo = () => { const x = $('#vtx'); if (x) x.focus(); }; if (!navigator.clipboard || !navigator.clipboard.readText) return fo(); navigator.clipboard.readText().then(t => { if (!t || !U.vs) return fo(); U.vs.t = (U.vs.t ? U.vs.t + '\n' : '') + t.trim(); const x = $('#vtx'); if (x) x.value = U.vs.t; spRefresh(); }).catch(fo); },
  spdel(i) { U.vs.items.splice(+i, 1); const n = $('#vlst'); if (n) n.innerHTML = spList(); },
  spcal(i) { const it = U.vs.items[+i], hc = (hhCal() || {}).id, ids = it.lst ? ['*hh'].concat(Object.keys(S.cals).filter(k => k !== hc)) : Object.keys(S.cals); it.cal = ids[(ids.indexOf(it.cal) + 1) % ids.length]; it.hand = 1; const n = $('#vlst'); if (n) n.innerHTML = spList(); },
  sped(i) { if (SPREC) spDone(SPREC); const it = U.vs.items[+i]; if (!it) return; if (it.cal === '*hh') it.cal = hhCalMake().id; U.ed = { id: null, cal: it.cal, d: clone(it.d), vi: +i }; openSh({ t: 'ed' }); },
  spsave() {
    if (SPREC) spDone(SPREC);
    const its = (U.vs && U.vs.items) || []; if (!its.length) return;
    const hh = its.filter(it => it.cal === '*hh'), ev = its.filter(it => it.cal !== '*hh');
    if (hh.length) { if (U.vs.hday != null) hhSetDay(U.vs.hday); for (const it of hh) hhList(it); }
    for (const it of ev) evSave({ id: rid(), cal: S.cals[it.cal] ? it.cal : ownCal().id, d: Object.assign(clone(it.d), { ex: [] }), del: 0 });
    if (!ev.length) { U.vs = null; U.sh = null; render(); toast('Haushalt eingetragen', 'Alles steht jetzt im Kalender „' + hhCal().name + '“.', hhCal().color, 3500); return; }
    const cnt = its.length, f = ev[0].d; U.vs = null; U.sel = f.s.slice(0, 10); U.cur = pd(U.sel); U.sh = null; U.keepY = 0; render();
    toast(cnt === 1 ? `„${f.bd ? 'Geburtstag ' + f.t : f.t}“ eingetragen` : cnt + ' Termine eingetragen', spWhen(f), (S.cals[ev[0].cal] || ownCal()).color);
  }
});
document.addEventListener('input', e => { if (e.target.id === 'vtx' && U.vs) { U.vs.t = e.target.value; clearTimeout(SPT); SPT = setTimeout(spRefresh, 250); } });
}
