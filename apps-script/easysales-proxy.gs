/**
 * Intermediar easySales pentru aplicația Comenzi și picking (Quasar Comex) — secțiunea „Teste”.
 * DOAR CITIRE: lista comenzilor, o comandă anume și PDF-ul AWB (doar linkurile easySales). Nu poate modifica, anula sau finaliza nimic în easySales.
 *
 * Datele de acces NU stau în acest fișier (repo-ul e public), ci în Project Settings → Script Properties.
 *
 * Varianta 1 — client OAuth cu „Password grant” (easySales → API Settings → Create new client → Password):
 *   ES_CLIENT_ID     = Client ID
 *   ES_CLIENT_SECRET = Secret
 *   ES_USER          = emailul contului easySales (de preferat un cont separat, doar pentru API)
 *   ES_PASS          = parola acelui cont
 *   (opțional) ES_SCOPE     = drepturile cerute, implicit „read-orders”; pune „-” ca să nu ceară niciun drept anume
 *   (opțional) ES_TOKEN_URL = adresa de unde se cere token-ul, implicit https://easy-sales.com/oauth/token
 *   Scriptul cere singur token-ul, îl ține minte (max. 6 ore sau cât spune easySales) și îl cere din nou când expiră
 *   sau când easySales răspunde cu 401. Fiecare cerere de token nou îl închide pe cel vechi al aceluiași client,
 *   așa că nu folosiți același client și în alt program.
 *
 * Varianta 2 — personal access token (Create new token): ES_TOKEN = token-ul. Se folosește doar dacă ES_CLIENT_ID lipsește.
 *
 *   TEST_KEY = o cheie aleasă de tine (min. 20 de caractere); aplicația o trimite la fiecare cerere (obligatorie la ambele).
 *
 * Instalare: script.google.com → Proiect nou (sau cel existent) → lipește tot fișierul → pune Script Properties →
 * rulează o dată funcția „verifica” (cere permisiunea de a accesa internetul) → Deploy → New deployment
 * (sau Manage deployments → Edit → Version: New version) → tip „Web app”, Execute as: Me, Who has access: Anyone →
 * Deploy → adresa care se termină în /exec (rămâne aceeași la o versiune nouă a aceluiași deployment).
 */
var ES_BASE = 'https://easy-sales.com/api/v2';
// filtrele permise pentru lista comenzilor (documentația easySales V2, GET /api/v2/orders)
var ALLOWED = ['page', 'per_page', 'website', 'marketplace', 'order_display_id', 'awb_id', 'after', 'before',
  'created_after', 'created_before', 'modified_after', 'modified_before', 'status', 'payment_mode',
  'has_awb', 'product_sku', 'product_ean', 'invoice_number'];

function doGet(e) {
  var p = (e && e.parameter) || {};
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('TEST_KEY') || '';
  if (!key || key.length < 20) return out_({ ok: false, error: 'TEST_KEY lipsește sau e prea scurtă (min. 20 de caractere) în Script Properties.' });
  if (String(p.key || '') !== key) return out_({ ok: false, error: 'Cheie de test greșită.' });
  var cfg = authCfg_(props);
  if (cfg.err) return out_({ ok: false, error: cfg.err });

  var action = String(p.action || 'orders');
  if (action === 'ping') return out_({ ok: true, ping: true });
  if (action === 'awbpdf') return out_(awbPdf_(p.url));

  var url;
  if (action === 'order') {
    var id = String(p.id || '').replace(/\D/g, '').slice(0, 15);
    if (!id) return out_({ ok: false, error: 'Lipsește id-ul comenzii.' });
    url = ES_BASE + '/orders/' + id;
  } else if (action === 'orders') {
    var q = [];
    for (var i = 0; i < ALLOWED.length; i++) {
      var k = ALLOWED[i], v = p[k];
      if (v == null || v === '') continue;
      v = String(v).replace(/[\u0000-\u001f]/g, '').slice(0, 100);
      if (k === 'per_page') v = String(Math.max(1, Math.min(100, parseInt(v, 10) || 100)));
      q.push(encodeURIComponent(k) + '=' + encodeURIComponent(v));
    }
    url = ES_BASE + '/orders' + (q.length ? '?' + q.join('&') : '');
  } else {
    return out_({ ok: false, error: 'Acțiune necunoscută (doar citire: orders, order, awbpdf, ping).' });
  }

  try {
    var tk = token_(cfg, false);
    if (tk.err) return out_({ ok: false, error: tk.err });
    var r = get_(url, tk.token);
    if (r.getResponseCode() === 401 && cfg.oauth) { // token expirat sau închis — cere unul nou o singură dată
      tk = token_(cfg, true);
      if (tk.err) return out_({ ok: false, error: tk.err });
      r = get_(url, tk.token);
    }
    var code = r.getResponseCode(), txt = r.getContentText(), data;
    try { data = JSON.parse(txt); } catch (x) { data = txt.slice(0, 2000); }
    return out_({ ok: code >= 200 && code < 300, status: code, data: data });
  } catch (err) {
    return out_({ ok: false, error: 'Nu am putut contacta easySales: ' + String(err) });
  }
}

/** PDF-ul unui AWB (doar citire): linkul `awb_url` dat de easySales, numai de pe serverele easySales (și secure.bocp.eu, de unde vin AWB-urile comenzilor Pepita); întors ca base64,
 *  ca aplicația să poată pune mai multe AWB-uri într-un singur PDF (browserul nu le poate lua direct din cauza CORS). */
var AWB_HOST = /^https:\/\/([a-z0-9-]+\.)*(digitaloceanspaces\.com|easy-sales\.com|bocp\.eu)\//i;
function awbPdf_(url) {
  url = String(url || '');
  if (!AWB_HOST.test(url) || url.length > 500) return { ok: false, error: 'Link AWB nepermis (doar de pe serverele easySales sau bocp.eu).' };
  try {
    var r = UrlFetchApp.fetch(url, { method: 'get', muteHttpExceptions: true, followRedirects: true });
    var code = r.getResponseCode();
    if (code !== 200) return { ok: false, error: 'PDF-ul AWB nu s-a putut descărca (cod ' + code + ').' };
    var bytes = r.getBlob().getBytes();
    if (bytes.length > 10 * 1024 * 1024) return { ok: false, error: 'PDF-ul AWB e prea mare.' };
    return { ok: true, b64: Utilities.base64Encode(bytes) };
  } catch (err) {
    return { ok: false, error: 'PDF-ul AWB nu s-a putut descărca: ' + String(err) };
  }
}

function get_(url, token) {
  return UrlFetchApp.fetch(url, {
    method: 'get', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' }
  });
}

function clean_(v) { return String(v || '').replace(/^\s+|\s+$/g, '').replace(/^["']|["']$/g, ''); }

/** Citește din Script Properties ce fel de acces e configurat. */
function authCfg_(props) {
  props = props || PropertiesService.getScriptProperties();
  var id = clean_(props.getProperty('ES_CLIENT_ID'));
  if (id) {
    var c = {
      oauth: true, id: id,
      secret: clean_(props.getProperty('ES_CLIENT_SECRET')),
      user: clean_(props.getProperty('ES_USER')),
      pass: String(props.getProperty('ES_PASS') || ''),
      scope: clean_(props.getProperty('ES_SCOPE') || 'read-orders'),
      url: clean_(props.getProperty('ES_TOKEN_URL') || 'https://easy-sales.com/oauth/token')
    };
    var lips = [];
    if (!c.secret) lips.push('ES_CLIENT_SECRET');
    if (!c.user) lips.push('ES_USER');
    if (!c.pass) lips.push('ES_PASS');
    if (lips.length) return { err: 'Lipsesc din Script Properties: ' + lips.join(', ') + '.' };
    return c;
  }
  var t = clean_(props.getProperty('ES_TOKEN')).replace(/^Bearer\s+/i, '');
  if (!t) return { err: 'Lipsesc datele de acces easySales din Script Properties (ES_CLIENT_ID… sau ES_TOKEN).' };
  return { oauth: false, token: t };
}

/** Token-ul de acces: cel pus direct (ES_TOKEN) sau cel cerut cu password grant și ținut minte în cache. */
function token_(cfg, fresh) {
  if (!cfg.oauth) return { token: cfg.token };
  var cache = CacheService.getScriptCache(), ck = 'es_at_' + cfg.id;
  if (!fresh) { var t0 = cache.get(ck); if (t0) return { token: t0 }; }
  var lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (x) { return { err: 'easySales: aștept prea mult după token, mai încearcă.' }; }
  try {
    if (!fresh) { var t1 = cache.get(ck); if (t1) return { token: t1 }; }
    var payload = { grant_type: 'password', client_id: cfg.id, client_secret: cfg.secret, username: cfg.user, password: cfg.pass };
    if (cfg.scope && cfg.scope !== '-') payload.scope = cfg.scope;
    var r = UrlFetchApp.fetch(cfg.url, { method: 'post', muteHttpExceptions: true, payload: payload, headers: { Accept: 'application/json' } });
    var code = r.getResponseCode(), d = null;
    try { d = JSON.parse(r.getContentText()); } catch (x) {}
    if (code < 200 || code >= 300 || !d || !d.access_token) {
      var why = d && (d.error_description || d.message || d.hint || d.error) ? String(d.error_description || d.message || d.hint || d.error).slice(0, 300) : '';
      return { err: 'easySales n-a dat token-ul (cod ' + code + (why ? ': ' + why : '') + '). Verifică ES_CLIENT_ID, ES_CLIENT_SECRET, ES_USER, ES_PASS' + (code === 404 || code === 405 ? ' și adresa ES_TOKEN_URL' : '') + '.' };
    }
    var ttl = Math.max(60, Math.min(21600, (parseInt(d.expires_in, 10) || 21600) - 120));
    cache.put(ck, d.access_token, ttl);
    return { token: d.access_token };
  } finally { lock.releaseLock(); }
}

/** Rulează-o din editor ca să verifici accesul: scrie în jurnal doar coduri de răspuns (nu parole sau token-uri). */
function verifica() {
  var cfg = authCfg_();
  if (cfg.err) { Logger.log(cfg.err); return; }
  Logger.log(cfg.oauth ? 'Folosesc clientul OAuth (password grant), adresa token: ' + cfg.url + ', drepturi cerute: ' + (cfg.scope === '-' ? '(niciunul anume)' : cfg.scope) : 'Folosesc ES_TOKEN (personal access token), lungime ' + cfg.token.length + ' caractere.');
  var tk = token_(cfg, true);
  if (tk.err) { Logger.log(tk.err); return; }
  if (cfg.oauth) Logger.log('Token obținut de la easySales.');
  var r = get_(ES_BASE + '/orders?per_page=1&page=1', tk.token);
  var code = r.getResponseCode();
  Logger.log('Răspuns easySales la citirea comenzilor: ' + code + (code === 200 ? ' — accesul merge.' : code === 401 ? ' — token neacceptat (greșit sau expirat).' : code === 403 ? ' — accesul nu are dreptul de citire a comenzilor.' : ''));
  if (code === 200) { try { var d = JSON.parse(r.getContentText()); Logger.log('Chei în răspuns: ' + Object.keys(d).join(', ')); } catch (x) {} }
  else { try { var e = JSON.parse(r.getContentText()); Logger.log('Mesaj: ' + String(e.message || e.error || '').slice(0, 300)); } catch (x) {} }
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
