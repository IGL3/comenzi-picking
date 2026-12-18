/**
 * Intermediar bocp pentru aplicația Comenzi și picking / EcomFlow (Quasar Comex).
 * DOAR CITIRE: comenzile din marketplace-uri importate în bocp, cu AWB-urile lor (GET /marketplace/orders/list/), lista de AWB-uri (GET /awb/list/;
 * numărul comenzii se ia din „order_source”, ex. „Online:Emag (emag.ro) 586517582 14/12/2026”) și PDF-ul unui AWB de pe secure.bocp.eu.
 * Nu face nicio cerere POST / PATCH / PUT / DELETE către bocp, deci nu poate modifica nimic acolo.
 * Aplicația îl folosește doar ca să completeze AWB-ul la comenzile la care easySales nu dă AWB.
 *
 * Datele de acces NU stau în acest fișier (repo-ul e public), ci în Project Settings → Script Properties:
 *   BOCP_USER = „API user name” generat în bocp (Integrări → BOCP REST API)
 *   BOCP_PASS = „API pass” generat în bocp
 *   BOCP_BASE = adresa de bază din aceeași pagină bocp, ex. https://secure.bocp.eu/app/rest/v1/12345 (fără „/” la final)
 *   APP_KEY   = o cheie aleasă de tine (min. 20 de caractere); aplicația o trimite la fiecare cerere
 *
 * IP-uri permise în bocp: Google Apps Script iese pe internet de pe multe adrese, deci la utilizatorul API trebuie „*”
 * (bocp îl permite pentru teste). Când aplicația se mută pe server propriu cu IP fix, se pune acel IP în loc de „*”.
 *
 * Instalare: script.google.com → Proiect nou („Intermediar bocp”, separat de cel de easySales) → lipește tot fișierul →
 * Script Properties (cele 4 de mai sus) → rulează o dată funcția „verifica” (cere permisiunea de a accesa internetul) →
 * Deploy → New deployment → tip „Web app”, Execute as: Me, Who has access: Anyone → Deploy → adresa care se termină în /exec.
 * La o versiune nouă a fișierului: Deploy → Manage deployments → Edit → Version: New version (adresa rămâne aceeași).
 */
var BOCP_PDF = /^https:\/\/secure\.bocp\.eu\//i;

function doGet(e) {
  var p = (e && e.parameter) || {};
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('APP_KEY') || '';
  if (!key || key.length < 20) return out_({ ok: false, error: 'APP_KEY lipsește sau e prea scurtă (min. 20 de caractere) în Script Properties.' });
  if (String(p.key || '') !== key) return out_({ ok: false, error: 'Cheie greșită.' });
  var cfg = cfg_(props);
  if (cfg.err) return out_({ ok: false, error: cfg.err });
  var action = String(p.action || 'orders');
  try {
    if (action === 'ping') return out_(ping_(cfg));
    if (action === 'orders') return out_(orders_(cfg, p));
    if (action === 'awbs') return out_(awbs_(cfg, p));
    if (action === 'pdf') return out_(pdf_(cfg, p.url));
    return out_({ ok: false, error: 'Acțiune necunoscută (doar citire: ping, orders, awbs, pdf).' });
  } catch (err) {
    return out_({ ok: false, error: 'Nu am putut contacta bocp: ' + String(err) });
  }
}

/** Filtrele permise (segmente de adresă „cheie:valoare”, cum cere bocp), verificate strict. */
function segs_(p) {
  var s = [];
  var d = /^\d{4}-\d{2}-\d{2}$/, ts = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
  if (p.datefrom && d.test(p.datefrom)) s.push('datefrom:' + p.datefrom);
  if (p.datethrough && d.test(p.datethrough)) s.push('datethrough:' + p.datethrough);
  if (p.modifiedafter && ts.test(p.modifiedafter)) s.push('modifiedafter:' + p.modifiedafter.replace(' ', '%20')); // ca în exemplul bocp: doar spațiul codat
  if (p.connector_id && /^\d{1,9}$/.test(p.connector_id)) s.push('connector_id:' + p.connector_id);
  if (p.order_external_id && /^[A-Za-z0-9._-]{1,60}$/.test(p.order_external_id)) s.push('order_external_id:' + p.order_external_id);
  var pg = parseInt(p.page, 10);
  if (pg > 1 && pg < 1000) s.push('page:' + pg);
  return s;
}

function get_(cfg, path) {
  return UrlFetchApp.fetch(cfg.base + path, {
    method: 'get', muteHttpExceptions: true, followRedirects: true,
    headers: { Authorization: 'Basic ' + Utilities.base64Encode(cfg.user + ':' + cfg.pass), Accept: 'application/json' }
  });
}

function parse_(r) {
  var code = r.getResponseCode(), j = null;
  try { j = JSON.parse(r.getContentText()); } catch (x) {}
  return { code: code, j: j };
}

function err_(x) {
  var m = x.j && (x.j.messages || x.j.message || x.j.error);
  if (m && typeof m !== 'string') { try { m = JSON.stringify(m); } catch (y) { m = ''; } }
  var why = m ? ': ' + String(m).slice(0, 300) : '';
  if (/not allowed to access this endpoint/i.test(String(m || ''))) return 'Utilizatorul API nu are drept pe acest modul în bocp' + why + '. În bocp (Integrări → BOCP REST API) dă-i drept de citire pe Marketplace.';
  if (x.code === 401) return 'bocp a refuzat utilizatorul/parola API (401)' + why + '. Verifică BOCP_USER și BOCP_PASS (și că IP-ul e permis). Nu reîncerca des: bocp blochează IP-ul după mai multe încercări greșite.';
  if (x.code === 403) return 'bocp nu permite accesul (403)' + why + '. Verifică IP-urile permise la utilizatorul API.';
  return 'bocp a răspuns cu codul ' + x.code + why;
}

/** Lista comenzilor dintr-un răspuns bocp (forma: { is_error, http_code, data, … }). */
function list_(j) {
  var d = j && j.data;
  if (Array.isArray(d)) return d;
  if (d && typeof d === 'object') {
    var k = ['items', 'orders', 'list', 'rows', 'data'];
    for (var i = 0; i < k.length; i++) if (Array.isArray(d[k[i]])) return d[k[i]];
  }
  return [];
}

function str_(v) { return v == null ? '' : String(v); }
function yes_(v) { return v === true || v === 1 || v === '1' || v === 'true' || v === 'yes'; }

/** Doar câmpurile de care are nevoie aplicația (fără datele clienților). */
function slim_(o) {
  var c = o.connector || {};
  var A = Array.isArray(o.awbs) ? o.awbs : [];
  return {
    e: str_(o.external_id), id: str_(o.rec_id), c: str_(c.name || c.type), ci: str_(c.connector_id),
    d: str_(o.order_date), m: str_(o.last_changed_ts), st: str_(o.status), x: yes_(o.deleted) ? 1 : 0,
    a: A.map(function (w) {
      return { n: str_(w.nr_awb || w.awb_nr || w.nr), t: str_(w.awb_type), u: str_(w.pdf_url || w.awb_url), x: yes_(w.cancelled) ? 1 : 0, r: yes_(w.is_return) ? 1 : 0 };
    })
  };
}

function ping_(cfg) {
  var x = parse_(get_(cfg, '/marketplace/connectors/list/'));
  if (x.code === 404) return { ok: true, ping: true, connectors: [] };
  if (x.code < 200 || x.code >= 300) return { ok: false, error: err_(x) };
  var L = list_(x.j).map(function (c) { return { id: str_(c.connector_id || c.id || c.rec_id), name: str_(c.name), type: str_(c.type) }; });
  return { ok: true, ping: true, connectors: L, ip: str_(x.j && x.j.your_ip) };
}

/** O pagină din comenzile marketplace (câte 250, de la cea mai nouă), cu AWB-urile lor. */
function orders_(cfg, p) {
  var s = segs_(p);
  if (!s.some(function (v) { return /^(datefrom|modifiedafter|order_external_id):/.test(v); }))
    return { ok: false, error: 'Lipsește perioada (datefrom / modifiedafter) sau numărul comenzii.' };
  var x = parse_(get_(cfg, '/marketplace/orders/list/' + s.join('/') + '/'));
  if (x.code === 404) return { ok: true, data: [], next: false }; // bocp: pagină fără rezultate = 404
  if (x.code < 200 || x.code >= 300 || !x.j || x.j.is_error) return { ok: false, error: err_(x) };
  var L = list_(x.j), first = L[0] || {};
  return {
    ok: true, data: L.map(slim_), next: yes_(x.j.data_next_page_exists), count: x.j.data_count,
    // doar numele câmpurilor primei comenzi (fără valori), ca să vedem forma răspunsului la prima folosire
    keys: Object.keys(first), awbKeys: Array.isArray(first.awbs) && first.awbs[0] ? Object.keys(first.awbs[0]) : []
  };
}

/** Sursa comenzii din AWB („Online:Emag&nbsp;(emag.ro)   586517582 14/12/2026”) → { src: „Online:Emag (emag.ro)”, e: „586517582” }. */
function src_(v) {
  var t = String(v || '').replace(/&nbsp;/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/\s*\d{2}\/\d{2}\/\d{4}(\s+\d{1,2}:\d{2}(:\d{2})?)?\s*$/, '').trim(); // data comenzii, lipită sau nu de număr
  var m = t.match(/^(.*?)\s*([A-Za-z0-9][A-Za-z0-9._-]{3,})$/);
  return m ? { src: m[1].slice(0, 80), e: m[2] } : { src: t.slice(0, 80), e: '' };
}

/** Un AWB din /awb/list/, fără datele clientului (fără nume, adresă, telefon, email). */
function slimAwb_(w) {
  var d = docs_(w), so = src_(w.order_source);
  return { n: str_(w.doc_nr), t: str_(w.awb_type), sid: str_(w.sale_id), sd: str_(w.sale_date), e: so.e, src: so.src,
    u: d[0] || '', us: d.length > 1 ? d : undefined, nd: d.length, ts: str_(w.record_ts), m: str_(w.last_modified_ts), col: str_(w.nr_colete) };
}

/** Toate PDF-urile unui AWB (decembrie 2026: la AWB-urile cu mai multe colete bocp poate ține câte o etichetă pe colet). */
function docs_(w) {
  var d = Array.isArray(w.documents) ? w.documents : (w.documents && typeof w.documents === 'object' ? Object.keys(w.documents).map(function (k) { return w.documents[k]; }) : []);
  return d.map(function (x) { return x && typeof x === 'object' ? str_(x.url || x.link || x.pdf || x.href || '') : str_(x); })
    .filter(Boolean).slice(0, 10);
}

/** O pagină din lista de AWB-uri (cele mai noi întâi), cu numărul comenzii scos din sursa comenzii. */
function awbs_(cfg, p) {
  var s = segs_(p).filter(function (v) { return !/^(connector_id|order_external_id):/.test(v); });
  if (!s.some(function (v) { return /^(datefrom|modifiedafter):/.test(v); })) return { ok: false, error: 'Lipsește perioada (datefrom / modifiedafter).' };
  var x = parse_(get_(cfg, '/awb/list/' + s.join('/') + '/'));
  if (x.code === 404) return { ok: true, data: [], next: false };
  if (x.code < 200 || x.code >= 300 || !x.j || x.j.is_error) return { ok: false, error: err_(x) };
  return { ok: true, data: list_(x.j).map(slimAwb_), next: yes_(x.j.data_next_page_exists) };
}

/** PDF-ul unui AWB de pe secure.bocp.eu (cu autentificarea API, dacă linkul o cere), întors ca base64. */
function pdf_(cfg, url) {
  url = String(url || '');
  if (!BOCP_PDF.test(url) || url.length > 500) return { ok: false, error: 'Link nepermis (doar PDF-uri de pe secure.bocp.eu).' };
  var r = UrlFetchApp.fetch(url, { method: 'get', muteHttpExceptions: true, followRedirects: true });
  if (r.getResponseCode() !== 200 || !/pdf/i.test(String(r.getHeaders()['Content-Type'] || r.getHeaders()['content-type'] || ''))) {
    r = UrlFetchApp.fetch(url, { method: 'get', muteHttpExceptions: true, followRedirects: true,
      headers: { Authorization: 'Basic ' + Utilities.base64Encode(cfg.user + ':' + cfg.pass) } });
  }
  var code = r.getResponseCode();
  if (code !== 200) return { ok: false, error: 'PDF-ul AWB nu s-a putut descărca din bocp (cod ' + code + ').' };
  var bytes = r.getBlob().getBytes();
  if (bytes.length > 10 * 1024 * 1024) return { ok: false, error: 'PDF-ul AWB e prea mare.' };
  return { ok: true, b64: Utilities.base64Encode(bytes) };
}

function clean_(v) { return String(v || '').replace(/^\s+|\s+$/g, '').replace(/^["']|["']$/g, ''); }

function cfg_(props) {
  props = props || PropertiesService.getScriptProperties();
  var c = { user: clean_(props.getProperty('BOCP_USER')), pass: clean_(props.getProperty('BOCP_PASS')), base: clean_(props.getProperty('BOCP_BASE')).replace(/\/+$/, '') };
  var lips = [];
  if (!c.user) lips.push('BOCP_USER');
  if (!c.pass) lips.push('BOCP_PASS');
  if (!c.base) lips.push('BOCP_BASE');
  if (lips.length) return { err: 'Lipsesc din Script Properties: ' + lips.join(', ') + '.' };
  if (!/^https:\/\/secure\.bocp\.eu\/app\/rest\/v1\/\d+$/.test(c.base)) return { err: 'BOCP_BASE trebuie să fie de forma https://secure.bocp.eu/app/rest/v1/NUMĂR (adresa din pagina bocp, fără „/” la final).' };
  return c;
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** Rulează din editor: verifică datele de acces și arată conectorii și câte comenzi din ultimele 2 zile au AWB. */
function verifica() {
  var cfg = cfg_();
  if (cfg.err) { Logger.log(cfg.err); return; }
  var p = ping_(cfg);
  Logger.log(JSON.stringify(p));
  if (!p.ok) return;
  var d = new Date(Date.now() - 2 * 864e5);
  var o = orders_(cfg, { datefrom: Utilities.formatDate(d, 'Europe/Bucharest', 'yyyy-MM-dd') });
  if (!o.ok) { Logger.log(o.error); return; }
  var cu = o.data.filter(function (x) { return x.a.some(function (w) { return w.n && !w.x && !w.r; }); }).length;
  Logger.log('Comenzi pe prima pagină: ' + o.data.length + ' · cu AWB: ' + cu + ' · încă pagini: ' + o.next);
  Logger.log('Câmpurile unei comenzi: ' + o.keys.join(', ') + ' · ale unui AWB: ' + o.awbKeys.join(', '));
}

/**
 * Verificare pentru o singură comandă (rulează din editor, nu trebuie Deploy nou): scrie numărul comenzii mai jos, apasă Save, apoi Run.
 * Arată ce are bocp la comanda aceea: cu ce număr e salvată, conectorul, bonurile, facturile și AWB-urile legate de comandă,
 * apoi caută comanda și în lista de AWB-uri (/awb/list/), ca să vedem dacă AWB-ul e legat doar de bon. Doar citire, fără date de client.
 */
function cautaComanda() {
  var NR = '587090618';   // ← numărul comenzii (cum apare în aplicație)
  var ZILE = 10;          // câte zile în urmă caută
  var cfg = cfg_();
  if (cfg.err) { Logger.log(cfg.err); return; }
  var from = Utilities.formatDate(new Date(Date.now() - ZILE * 864e5), 'Europe/Bucharest', 'yyyy-MM-dd');
  var gasit = [], citite = 0, bonuri = [];
  for (var pg = 1; pg <= 20; pg++) {
    var x = parse_(get_(cfg, '/marketplace/orders/list/datefrom:' + from + '/' + (pg > 1 ? 'page:' + pg + '/' : '')));
    if (x.code === 404) break;
    if (x.code < 200 || x.code >= 300 || !x.j) { Logger.log('Marketplace: ' + err_(x)); break; }
    var L = list_(x.j); citite += L.length;
    L.forEach(function (o) {
      var e = String(o.external_id || '');
      if (e && (e.indexOf(NR) >= 0 || NR.indexOf(e) >= 0)) gasit.push(o);
    });
    if (!yes_(x.j.data_next_page_exists)) break;
  }
  Logger.log('Comenzi marketplace citite din ' + from + ': ' + citite + ' · potriviri pentru ' + NR + ': ' + gasit.length);
  gasit.forEach(function (o) {
    var c = o.connector || {};
    Logger.log('external_id="' + o.external_id + '" · rec_id=' + o.rec_id + ' · conector=' + (c.name || '') + ' (' + (c.connector_id || '') + ') · status=' + o.status + ' · data=' + o.order_date + ' · modificată=' + o.last_changed_ts + ' · ștearsă=' + o.deleted);
    Logger.log('  bonuri: ' + JSON.stringify((o.sales || []).map(function (s) { bonuri.push(String(s.nr || '')); return { series: s.series, nr: s.nr, date: s.date, cancelled: s.cancelled, keys: Object.keys(s) }; })));
    Logger.log('  facturi: ' + JSON.stringify((o.invoices || []).map(function (s) { return { seria: s.seria, nr: s.nr, date: s.date }; })));
    Logger.log('  AWB-uri la comandă: ' + JSON.stringify(o.awbs || []));
  });
  // lista de AWB-uri din ultimele 3 zile: numele câmpurilor + AWB-urile care pomenesc comanda sau bonul ei
  var from3 = Utilities.formatDate(new Date(Date.now() - 3 * 864e5), 'Europe/Bucharest', 'yyyy-MM-dd'), tot = 0, prim = null, leg = [];
  for (var p2 = 1; p2 <= 10; p2++) {
    var y = parse_(get_(cfg, '/awb/list/datefrom:' + from3 + '/' + (p2 > 1 ? 'page:' + p2 + '/' : '')));
    if (y.code === 404) break;
    if (y.code < 200 || y.code >= 300 || !y.j) { Logger.log('AWB: ' + err_(y)); break; }
    var A = list_(y.j); tot += A.length; if (!prim && A[0]) prim = A[0];
    A.forEach(function (w) {
      var s = JSON.stringify(w);
      if (s.indexOf(NR) >= 0 || bonuri.some(function (b) { return b && s.indexOf('"' + b + '"') >= 0; })) leg.push(w);
    });
    if (!yes_(y.j.data_next_page_exists)) break;
  }
  Logger.log('AWB-uri citite din ' + from3 + ': ' + tot + (prim ? ' · câmpurile unui AWB: ' + Object.keys(prim).join(', ') : ''));
  leg.forEach(function (w) {
    var o = {}; Object.keys(w).forEach(function (k) { if (!/name|nume|adr|addr|phone|tel|email|client|contact|pers|city|oras|judet|county|street|strad|localit|postal|numar|bloc|scara|etaj|apart|tara|instructiuni|date_personale|documents/i.test(k)) o[k] = w[k]; });
    var D = Array.isArray(w.documents) ? w.documents : (w.documents ? [w.documents] : []);
    Logger.log('  AWB legat de comandă/bon: ' + JSON.stringify(o));
    Logger.log('  documente (PDF-uri) la acest AWB: ' + D.length + ' · ' + JSON.stringify(D.map(function (x, i) {
      return typeof x === 'object' ? { nr: i + 1, tip: 'obiect', campuri: Object.keys(x || {}) } : { nr: i + 1, tip: /\/pdf\//.test(String(x)) ? 'pdf' : /\/html\//.test(String(x)) ? 'html' : 'alt', lungime: String(x).length };
    })));
    var sl = slimAwb_(w); sl.u = sl.u ? '(link)' : ''; if (sl.us) sl.us = sl.us.map(function () { return '(link)'; });
    Logger.log('  cum îl vede aplicația: ' + JSON.stringify(sl));
  });
}
