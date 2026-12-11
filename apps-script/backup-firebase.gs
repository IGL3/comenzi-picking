/**
 * Backup zilnic EcomFlow: Firebase (Firestore) → Google Drive.
 *
 * Ce face: în fiecare noapte (ora 3, ora României) citește toată baza de date a aplicației
 * (firma/quasar/zi, firma/quasar/bife, firma/quasar/locatii și echipa/membri) și o salvează ca fișier
 * „EcomFlow_backup_AAAA-LL-ZZ_HHMM.json” în folderul „Backup EcomFlow” din Google Drive-ul tău.
 * Păstrează ultimele 90 de zile (cele mai vechi ajung în Coșul de gunoi din Drive).
 * Fișierul se poate pune înapoi din aplicație: Lista comenzi → „Verifică istoricul” → „Restaurează din backup…”.
 *
 * Doar citește din Firebase; nu scrie și nu șterge nimic acolo.
 * Merge cu contul Google care a creat proiectul Firebase „comenzi-picking” (proprietarul lui).
 *
 * Instalare (o singură dată):
 *  1. script.google.com → Proiect nou → numele „Backup EcomFlow”.
 *  2. Lipește acest cod în Code.gs (în locul a ce e acolo).
 *  3. Setările proiectului (rotița din stânga) → bifează „Afișează fișierul manifest appsscript.json în editor”.
 *     Înapoi la Editor → deschide appsscript.json → înlocuiește tot cu conținutul din apps-script/backup-appsscript.json.
 *  4. Salvează, alege funcția „instaleaza” sus și apasă „Run”. Acceptă permisiunile
 *     (dacă apare „Google hasn't verified this app”: Advanced → Go to Backup EcomFlow (unsafe) → Allow).
 *  5. În Execution log trebuie să apară „Gata: backup zilnic programat…” și primul fișier e deja în Drive.
 * Dacă un backup de noapte nu merge, Google îți trimite automat un email cu eroarea.
 */
var PROIECT = 'comenzi-picking';
var RADACINA = 'firma/quasar';
var COLECTII = ['zi', 'bife', 'locatii'];
var DOCUMENTE = ['echipa/membri'];
var FOLDER = 'Backup EcomFlow';
var ZILE_PASTRATE = 90;
var ORA = 3;
var FUS = 'Europe/Bucharest';

/** Rulează o dată: programează backup-ul de noapte și face imediat primul backup. */
function instaleaza() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'backupZilnic') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('backupZilnic').timeBased().everyDays(1).atHour(ORA).nearMinute(0).inTimezone(FUS).create();
  var r = backupZilnic();
  Logger.log('Gata: backup zilnic programat la ora ' + ORA + ' noaptea. Primul backup: ' + r);
}

/** Backup-ul propriu-zis (îl pornește programarea de noapte; se poate rula și de mână). */
function backupZilnic() {
  var out = { app: 'EcomFlow', v: 1, at: Date.now(), by: 'backup automat', src: 'auto', proiect: PROIECT, colectii: {}, echipa: {} };
  var n = 0;
  COLECTII.forEach(function (c) {
    var o = citesteColectia_(RADACINA + '/' + c);
    out.colectii[c] = o;
    n += Object.keys(o).length;
  });
  DOCUMENTE.forEach(function (p) {
    var d = citesteDoc_(p);
    if (d) { out.echipa[p.split('/').pop()] = d; n++; }
  });
  if (!Object.keys(out.colectii.zi || {}).length) throw new Error('Nu am găsit niciun document în ' + RADACINA + '/zi — backup-ul nu a fost salvat.');
  var f = folder_();
  var nume = 'EcomFlow_backup_' + Utilities.formatDate(new Date(), FUS, 'yyyy-MM-dd_HHmm') + '.json';
  var file = f.createFile(Utilities.newBlob(JSON.stringify(out), 'application/json', nume));
  var sterse = curata_(f);
  return nume + ' (' + n + ' documente, ' + Math.round(file.getSize() / 1024) + ' KB' + (sterse ? ', ' + sterse + ' backup-uri vechi mutate în Coș' : '') + ')';
}

/** Test: verifică doar că scriptul poate citi baza de date (nu salvează nimic). */
function verifica() {
  var e = citesteDoc_('echipa/membri');
  var z = citesteColectia_(RADACINA + '/zi');
  Logger.log('OK: echipa are ' + ((e && e.emails) || []).length + ' conturi; ' + Object.keys(z).length + ' documente în zi.');
}

function api_(cale, q) {
  var url = 'https://firestore.googleapis.com/v1/projects/' + PROIECT + '/databases/(default)/documents/' + cale + (q ? '?' + q : '');
  var r = UrlFetchApp.fetch(url, {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': PROIECT },
    muteHttpExceptions: true
  });
  var c = r.getResponseCode();
  if (c === 404) return null;
  if (c !== 200) throw new Error('Firestore ' + c + ' la ' + cale + ': ' + r.getContentText().slice(0, 600));
  return JSON.parse(r.getContentText());
}
function citesteColectia_(cale) {
  var o = {}, tok = '';
  do {
    var j = api_(cale, 'pageSize=100' + (tok ? '&pageToken=' + encodeURIComponent(tok) : '')) || {};
    (j.documents || []).forEach(function (d) { o[decodeURIComponent(d.name.split('/').pop())] = campuri_(d.fields); });
    tok = j.nextPageToken || '';
  } while (tok);
  return o;
}
function citesteDoc_(cale) {
  var d = api_(cale);
  return d ? campuri_(d.fields) : null;
}
function campuri_(f) {
  var o = {};
  for (var k in (f || {})) o[k] = val_(f[k]);
  return o;
}
function val_(v) {
  if (!v) return null;
  if ('nullValue' in v) return null;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('stringValue' in v) return v.stringValue;
  if ('timestampValue' in v) return new Date(v.timestampValue).getTime();
  if ('mapValue' in v) return campuri_(v.mapValue.fields);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(val_);
  if ('referenceValue' in v) return v.referenceValue;
  if ('bytesValue' in v) return v.bytesValue;
  if ('geoPointValue' in v) return v.geoPointValue;
  return null;
}
function folder_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('FOLDER_ID');
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  var it = DriveApp.getFoldersByName(FOLDER), f2 = it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER);
  p.setProperty('FOLDER_ID', f2.getId());
  return f2;
}
function curata_(f) {
  var lim = Date.now() - ZILE_PASTRATE * 86400000, n = 0, it = f.getFiles();
  while (it.hasNext()) {
    var x = it.next();
    if (x.getName().indexOf('EcomFlow_backup_') === 0 && x.getDateCreated().getTime() < lim) { x.setTrashed(true); n++; }
  }
  return n;
}
