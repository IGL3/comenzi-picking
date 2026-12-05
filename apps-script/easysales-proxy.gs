/**
 * Intermediar easySales pentru aplicația Comenzi și picking (Quasar Comex) — secțiunea „Teste”.
 * DOAR CITIRE: lista comenzilor și o comandă anume. Nu poate modifica, anula sau finaliza nimic în easySales.
 *
 * Token-ul easySales și cheia de test NU stau în acest fișier (repo-ul e public), ci în
 * Project Settings → Script Properties:
 *   ES_TOKEN = token-ul creat în easySales (Settings → API Settings → Personal Access Tokens)
 *   TEST_KEY = o cheie aleasă de tine (min. 20 de caractere); aplicația o trimite la fiecare cerere
 *
 * Instalare: script.google.com → Proiect nou → lipește tot fișierul → pune cele două Script Properties →
 * rulează o dată funcția „verifica” (cere permisiunea de a accesa internetul) → Deploy → New deployment →
 * tip „Web app”, Execute as: Me, Who has access: Anyone → Deploy → copiază adresa care se termină în /exec.
 */
var ES_BASE = 'https://easy-sales.com/api/v2';
// filtrele permise pentru lista comenzilor (documentația easySales V2, GET /api/v2/orders)
var ALLOWED = ['page', 'per_page', 'website', 'marketplace', 'order_display_id', 'awb_id', 'after', 'before',
  'created_after', 'created_before', 'modified_after', 'modified_before', 'status', 'payment_mode',
  'has_awb', 'product_sku', 'product_ean', 'invoice_number'];

function doGet(e) {
  var p = (e && e.parameter) || {};
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('TEST_KEY') || '', token = props.getProperty('ES_TOKEN') || '';
  if (!key || key.length < 20) return out_({ ok: false, error: 'TEST_KEY lipsește sau e prea scurtă (min. 20 de caractere) în Script Properties.' });
  if (String(p.key || '') !== key) return out_({ ok: false, error: 'Cheie de test greșită.' });
  if (!token) return out_({ ok: false, error: 'ES_TOKEN lipsește din Script Properties.' });

  var action = String(p.action || 'orders');
  if (action === 'ping') return out_({ ok: true, ping: true });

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
    return out_({ ok: false, error: 'Acțiune necunoscută (doar citire: orders, order, ping).' });
  }

  try {
    var r = UrlFetchApp.fetch(url, {
      method: 'get', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' }
    });
    var code = r.getResponseCode(), txt = r.getContentText(), data;
    try { data = JSON.parse(txt); } catch (x) { data = txt.slice(0, 2000); }
    return out_({ ok: code >= 200 && code < 300, status: code, data: data });
  } catch (err) {
    return out_({ ok: false, error: 'Nu am putut contacta easySales: ' + String(err) });
  }
}

/** Rulează-o din editor ca să verifici token-ul: scrie în jurnal doar codul de răspuns și câte comenzi a găsit (nu token-ul). */
function verifica() {
  var token = PropertiesService.getScriptProperties().getProperty('ES_TOKEN') || '';
  if (!token) { Logger.log('ES_TOKEN lipsește din Script Properties.'); return; }
  var r = UrlFetchApp.fetch(ES_BASE + '/orders?per_page=1&page=1', {
    method: 'get', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' }
  });
  var code = r.getResponseCode();
  Logger.log('Răspuns easySales: ' + code + (code === 200 ? ' — token-ul merge.' : code === 401 ? ' — token greșit sau expirat.' : code === 403 ? ' — token-ul nu are permisiunea de citire a comenzilor.' : ''));
  if (code === 200) { try { var d = JSON.parse(r.getContentText()); Logger.log('Chei în răspuns: ' + Object.keys(d).join(', ')); } catch (x) {} }
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
