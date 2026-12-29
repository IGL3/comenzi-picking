/**
 * Notificări EcomFlow: trimite notificări pe telefoanele și calculatoarele echipei, și cu aplicația închisă sau ecranul blocat.
 *
 * Aplicația cere, scriptul trimite prin Firebase Cloud Messaging (gratuit, merge pe planul Spark).
 * - Răspunde doar conturilor din echipă: verifică la fiecare cerere logarea Firebase și lista echipa/membri.
 * - Din Firebase citește doar echipa/membri (cine ce drepturi are); nu scrie și nu șterge nimic acolo.
 * - Lista dispozitivelor cu notificări stă în Script Properties, nu în baza de date.
 *
 * Instalare (o singură dată), cu contul Google care a creat proiectul Firebase „comenzi-picking”:
 *  1. script.google.com → Proiect nou → numele „Notificări EcomFlow”.
 *  2. Lipește acest cod în Code.gs (în locul a ce e acolo).
 *  3. Setările proiectului (rotița din stânga) → bifează „Afișează fișierul manifest appsscript.json în editor”.
 *     Înapoi la Editor → deschide appsscript.json → înlocuiește tot cu conținutul din apps-script/notificari-appsscript.json.
 *  4. Salvează, alege funcția „verifica” sus și apasă „Run”. Acceptă permisiunile
 *     (dacă apare „Google hasn't verified this app”: Advanced → Go to Notificări EcomFlow (unsafe) → Allow).
 *     În Execution log trebuie să apară „OK: …”.
 *  5. Deploy → New deployment → tip „Web app” → Execute as: Me · Who has access: Anyone → Deploy. Copiază adresa (se termină în /exec).
 *  6. În aplicație: Setări → Pe acest dispozitiv → Notificări → lipește adresa → „Salvează și verifică”.
 */
var PROIECT = 'comenzi-picking';
var CHEIE_WEB = 'AIzaSyDtH7lyohX3nJFpaY1q9El6GAu7vK98sg4'; // cheia publică a aplicației web (aceeași ca în pagină), nu e secretă
var TTL = 4 * 3600;          // o notificare neajunsă în 4 ore nu mai are rost
var MAX_DISP = 200;

/** Test din editor: citește echipa și verifică dacă Firebase primește cereri de la acest cont (nu trimite nimic nimănui). */
function verifica() {
  var e = echipa_(true);
  var r = fcm_([{ token: 'test', data: { t: 'x' } }], true)[0];
  if (r.cod === 401 || r.cod === 403) throw new Error('Firebase Cloud Messaging a refuzat contul (' + r.cod + '): ' + r.txt.slice(0, 600));
  Logger.log('OK: echipa are ' + e.emails.length + ' conturi; ' + dispozitive_().length + ' dispozitive cu notificări; Firebase răspunde.');
}

function doGet() { return json_({ ok: true, ce: 'Notificări EcomFlow' }); }

function doPost(e) {
  try {
    var x = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var u = cine_(x.idt), E = echipa_();
    if (!u || E.emails.indexOf(u) < 0) return json_({ err: 'Contul nu e în echipă sau logarea a expirat.' });
    var adm = E.admini.indexOf(u) >= 0;
    if (x.a === 'ping') return json_({ ok: true, v: 2, n: dispozitive_().length });
    if (x.a === 'reg') return json_(inscrie_(u, x));
    if (x.a === 'unreg') { if (tok_(x.tok)) P_().deleteProperty(cheie_(x.tok)); return json_({ ok: true }); }
    if (x.a === 'proba') return json_(proba_(u, x));
    if (x.a === 'lista') return adm ? json_({ ok: true, L: dispozitive_().map(function (d) { return { u: d.u, n: d.n, dev: d.dev, t: d.t }; }) }) : json_({ err: 'Doar administratorii.' });
    if (x.a === 'send') return json_(anunta_(u, x, E));
    return json_({ err: 'Acțiune necunoscută.' });
  } catch (er) { return json_({ err: String(er && er.message || er).slice(0, 400) }); }
}

/* ---------- dispozitive ---------- */
function P_() { return PropertiesService.getScriptProperties(); }
function tok_(t) { return typeof t === 'string' && t.length > 60 && t.length < 1000 && /^[\w:\-.%~+]+$/.test(t); }
function sha_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s)).slice(0, 32); }
function cheie_(t) { return 'd_' + sha_(t); }
function dispozitive_() {
  var a = P_().getProperties(), L = [];
  Object.keys(a).forEach(function (k) { if (k.indexOf('d_') === 0) try { var d = JSON.parse(a[k]); d.k = k; L.push(d); } catch (e) {} });
  return L;
}
function inscrie_(u, x) {
  if (!tok_(x.tok)) return { err: 'Dispozitivul nu a primit un cod de notificări valid.' };
  var k = cheie_(x.tok), L = dispozitive_();
  if (L.length >= MAX_DISP && !L.some(function (d) { return d.k === k; })) return { err: 'Prea multe dispozitive înscrise.' };
  var off = (Array.isArray(x.off) ? x.off : []).filter(function (s) { return typeof s === 'string' && s.length < 20; }).slice(0, 40);
  P_().setProperty(k, JSON.stringify({ tok: x.tok, u: u, n: String(x.n || '').slice(0, 60), dev: String(x.dev || '').slice(0, 80), off: off, t: Date.now() }));
  if (x.vechi && x.vechi !== x.tok && tok_(x.vechi)) P_().deleteProperty(cheie_(x.vechi));
  return { ok: true };
}

/* ---------- trimitere ---------- */
/** Proba merge doar pe dispozitivul care o cere; „dupa” = secunde de așteptare (ca să blochezi ecranul). */
function proba_(u, x) {
  var d = tok_(x.tok) && P_().getProperty(cheie_(x.tok));
  if (!d || JSON.parse(d).u !== u) return { err: 'Dispozitivul nu e înscris. Oprește și pornește din nou notificările.' };
  var s = Math.min(60, Math.max(0, +x.dupa || 0));
  if (s) Utilities.sleep(s * 1000);
  return trimite_([JSON.parse(d)], { t: 'Notificare de probă', b: 'Merge! Trimisă la ' + Utilities.formatDate(new Date(), 'Europe/Bucharest', 'HH:mm:ss'), s: 'setari', g: 'proba' });
}
/** x: {k: [drepturi], ev: tipul, t: titlu, b: text, s: secțiunea, g: eticheta, id: cheia evenimentului (o singură trimitere)} */
function anunta_(u, x, E) {
  var K = Array.isArray(x.k) ? x.k : [x.k], id = String(x.id || '').slice(0, 200);
  if (!x.t || !K.length) return { err: 'Notificare incompletă.' };
  if (id) {
    var lk = LockService.getScriptLock(); lk.waitLock(15000);
    try { var c = CacheService.getScriptCache(), ck = 'e_' + sha_(id); if (c.get(ck)) return { ok: true, n: 0, dublu: true }; c.put(ck, '1', 21600); } finally { lk.releaseLock(); }
  }
  var L = dispozitive_().filter(function (d) {
    return d.u !== u && E.emails.indexOf(d.u) >= 0 && (d.off || []).indexOf(x.ev) < 0 && K.some(function (k) { return poate_(E, d.u, k); });
  });
  return trimite_(L, x);
}
function trimite_(L, x) {
  if (!L.length) return { ok: true, n: 0 };
  var data = { t: String(x.t).slice(0, 120), b: String(x.b || '').slice(0, 300), s: String(x.s || '').slice(0, 20), g: String(x.g || x.ev || '').slice(0, 60) };
  var R = fcm_(L.map(function (d) { return { token: d.tok, data: data, webpush: { headers: { TTL: String(TTL), Urgency: 'high' } } }; }));
  var n = 0, sterse = 0, er = '';
  R.forEach(function (r, i) {
    if (r.cod === 200) n++;
    else if (r.cod === 404 || /UNREGISTERED/.test(r.txt)) { P_().deleteProperty(L[i].k || cheie_(L[i].tok)); sterse++; } // browserul nu mai există / permisiunea a fost scoasă
    else er = 'Firebase ' + r.cod + ': ' + r.txt.replace(/\s+/g, ' ').slice(0, 250);
  });
  return n || !er && !sterse ? { ok: true, n: n } : { err: er || 'Dispozitivul nu mai primește notificări. Oprește-le și pornește-le din nou.' };
}
function fcm_(M, doarTest) {
  var h = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': PROIECT };
  return UrlFetchApp.fetchAll(M.map(function (m) {
    return { url: 'https://fcm.googleapis.com/v1/projects/' + PROIECT + '/messages:send', method: 'post', contentType: 'application/json', headers: h,
      payload: JSON.stringify(doarTest ? { validate_only: true, message: m } : { message: m }), muteHttpExceptions: true };
  })).map(function (r) { return { cod: r.getResponseCode(), txt: r.getContentText() }; });
}

/* ---------- cine cere și ce drepturi are ---------- */
function cine_(idt) {
  if (typeof idt !== 'string' || idt.length < 100) return null;
  var c = CacheService.getScriptCache(), k = 'u_' + sha_(idt), m = c.get(k);
  if (m) return m;
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + CHEIE_WEB, { method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: idt }), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return null;
  var u = (JSON.parse(r.getContentText()).users || [])[0];
  if (!u || !u.email || !u.emailVerified || u.disabled) return null;
  m = u.email.toLowerCase(); c.put(k, m, 600); return m;
}
function echipa_(proaspat) {
  var c = CacheService.getScriptCache(), s = !proaspat && c.get('echipa');
  if (s) return JSON.parse(s);
  var r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROIECT + '/databases/(default)/documents/echipa/membri', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': PROIECT }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Nu pot citi echipa (Firestore ' + r.getResponseCode() + '): ' + r.getContentText().slice(0, 300));
  var f = JSON.parse(r.getContentText()).fields || {}, sir = function (v) { return ((v && v.arrayValue && v.arrayValue.values) || []).map(function (y) { return y.stringValue; }); };
  var a = (f.acces && f.acces.mapValue && f.acces.mapValue.fields) || {}, acces = {};
  Object.keys(a).forEach(function (k) { if (a[k].arrayValue) acces[k] = sir(a[k]); });
  var E = { emails: sir(f.emails), admini: sir(f.admini), acces: acces };
  c.put('echipa', JSON.stringify(E), 120); return E;
}
/** Cine primește: doar cine are bifa pusă explicit în Echipă și permisiuni (la cererea utilizatorului) și administratorii (care aleg singuri ce primesc). */
function poate_(E, m, k) {
  if (E.admini.indexOf(m) >= 0) return true;
  if (k === 'admin') return false;
  var L = E.acces[m.replace(/\./g, ',')];
  if (!L) return false; // cont fără permisiuni setate: nu primește nimic
  return L.indexOf(k) >= 0 || (k === 'verif' && L.indexOf('fact') >= 0) || ((k === 'invp' || k === 'inva') && L.indexOf('inv') >= 0);
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
